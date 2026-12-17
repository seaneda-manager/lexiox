import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import { fetchAllRows } from '@/lib/hi-naesin/progress';
import { mapPool } from '@/lib/diagnosis/pool';
import { toItem, type ResponseRow } from '@/lib/diagnosis/items';
import type { Item } from '@/lib/diagnosis/types';

export const BUCKETS = ['오늘', '2~7일', '8~30일', '30일+'] as const;
export type Bucket = (typeof BUCKETS)[number];
export const CLEANUP_DAYS = 30;

const DAY = 86400000;
export const bucketOf = (iso: string, now = Date.now()): Bucket => {
  const age = (now - Date.parse(iso)) / DAY;
  return age <= 1 ? '오늘' : age <= 7 ? '2~7일' : age <= 30 ? '8~30일' : '30일+';
};

const chunk = <T,>(list: T[], n = 100) =>
  Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

export type Backlog = {
  total: number;
  byBucket: Record<Bucket, number>;
  perStudent: { studentId: string; name: string; byBucket: Record<Bucket, number>; total: number }[];
  oldWriting: number;
  oldSpeaking: number;
  openWriting: number;
  openSpeaking: number;
  lastCleanup: { created_at: string; wrong_closed: number; writing_closed: number; speaking_closed: number } | null;
  cleanupReady: boolean;
};

const emptyBuckets = (): Record<Bucket, number> => ({ '오늘': 0, '2~7일': 0, '8~30일': 0, '30일+': 0 });

/** 확인 안 한 오답 전부 (id, 세션, 시각). 확인 처리하는 기준은 reviewed_at 하나. */
async function unreviewedWrong() {
  const svc = getServiceSupabase();
  return fetchAllRows<{ id: string; session_id: string; created_at: string }>((from, to) =>
    svc
      .from('hi_naesin_drill_responses')
      .select('id, session_id, created_at')
      .eq('is_correct', false)
      .is('reviewed_at', null)
      .order('id')
      .range(from, to),
  );
}

export async function dismissedIds(kind: 'writing' | 'speaking'): Promise<Set<string> | null> {
  const svc = getServiceSupabase();
  const rows = await fetchAllRows<{ item_id: string }>((from, to) =>
    svc.from('feedback_dismissals').select('item_id').eq('kind', kind).order('id').range(from, to),
  ).catch(() => null);
  return rows ? new Set(rows.map((r) => r.item_id)) : null;
}

export async function openWritingSpeaking(cutoffIso: string) {
  const svc = getServiceSupabase();
  const [w, sp, dw, ds] = await Promise.all([
    fetchAllRows<{ id: string; created_at: string; review: any }>((from, to) =>
      svc.from('writing_2026_sessions').select('id, created_at, review:ai_review').order('id').range(from, to),
    ),
    fetchAllRows<{ id: string; created_at: string; review: any }>((from, to) =>
      svc.from('speaking_results_2026').select('id, created_at, review:meta->review_bundle').order('id').range(from, to),
    ),
    dismissedIds('writing'),
    dismissedIds('speaking'),
  ]);
  const open = (rows: typeof w, dismissed: Set<string> | null) =>
    rows.filter((r) => !(r.review && r.review.status === 'published') && !dismissed?.has(r.id));
  const ow = open(w, dw);
  const os = open(sp, ds);
  return {
    writing: ow,
    speaking: os,
    oldWriting: ow.filter((r) => r.created_at < cutoffIso),
    oldSpeaking: os.filter((r) => r.created_at < cutoffIso),
    ready: dw !== null && ds !== null,
  };
}

export async function loadBacklog(): Promise<Backlog> {
  const svc = getServiceSupabase();
  const cutoffIso = new Date(Date.now() - CLEANUP_DAYS * DAY).toISOString();
  const [wrong, ws, last] = await Promise.all([
    unreviewedWrong(),
    openWritingSpeaking(cutoffIso),
    svc.from('feedback_cleanup_log').select('created_at, wrong_closed, writing_closed, speaking_closed').order('created_at', { ascending: false }).limit(1),
  ]);

  const sessionIds = [...new Set(wrong.map((w) => w.session_id))];
  const owner = new Map<string, string>();
  const parts = await mapPool(chunk(sessionIds), 6, async (ids) => {
    const { data } = await svc.from('hi_naesin_sessions').select('id, student_id').in('id', ids);
    return data ?? [];
  });
  for (const s of parts.flat()) owner.set(s.id, s.student_id);

  const now = Date.now();
  const byBucket = emptyBuckets();
  const per = new Map<string, Record<Bucket, number>>();
  for (const w of wrong) {
    const b = bucketOf(w.created_at, now);
    byBucket[b]++;
    const sid = owner.get(w.session_id);
    if (!sid) continue;
    if (!per.has(sid)) per.set(sid, emptyBuckets());
    per.get(sid)![b]++;
  }

  const { data: stu } = await svc.from('academy_students').select('display_name, user_id, auth_user_id');
  const names = new Map((stu ?? []).map((s: any) => [(s.user_id ?? s.auth_user_id) as string, s.display_name as string]));

  const perStudent = [...per.entries()]
    .map(([studentId, b]) => ({
      studentId,
      name: names.get(studentId) ?? '(이름 없음)',
      byBucket: b,
      total: Object.values(b).reduce((a, c) => a + c, 0),
    }))
    .sort((a, b) => b.total - a.total);

  return {
    total: wrong.length,
    byBucket,
    perStudent,
    oldWriting: ws.oldWriting.length,
    oldSpeaking: ws.oldSpeaking.length,
    openWriting: ws.writing.length,
    openSpeaking: ws.speaking.length,
    lastCleanup: (last.data?.[0] as Backlog['lastCleanup']) ?? null,
    cleanupReady: !last.error && ws.ready,
  };
}

/** 한 학생의 최근 30일 안 확인 안 한 오답 (화면 표시용 문항으로 변환) */
export async function loadStudentQueue(authId: string): Promise<Item[]> {
  const svc = getServiceSupabase();
  const since = new Date(Date.now() - CLEANUP_DAYS * DAY).toISOString();
  const sessions = await fetchAllRows<{ id: string }>((from, to) =>
    svc.from('hi_naesin_sessions').select('id').eq('student_id', authId).eq('session_type', 'drill').order('id').range(from, to),
  );
  const rows = (
    await mapPool(chunk(sessions.map((s) => s.id)), 4, (ids) =>
      fetchAllRows<ResponseRow>((from, to) =>
        svc
          .from('hi_naesin_drill_responses')
          .select('id, session_id, drill_id, response_text, response_choice, is_correct, score_pct, elapsed_sec, created_at')
          .in('session_id', ids)
          .eq('is_correct', false)
          .is('reviewed_at', null)
          .gte('created_at', since)
          .order('id')
          .range(from, to),
      ),
    )
  ).flat();

  const drills = new Map<string, any>();
  const dparts = await mapPool(chunk([...new Set(rows.map((r) => r.drill_id))]), 6, async (ids) => {
    const { data } = await svc.from('hi_naesin_drills').select('id, drill_type, payload').in('id', ids);
    return data ?? [];
  });
  for (const d of dparts.flat()) drills.set(d.id, d);

  const items: Item[] = [];
  for (const r of rows) {
    const d = drills.get(r.drill_id);
    if (!d) continue;
    const it = toItem(r, d.drill_type, d.payload ?? {}, null, null);
    // 목록에는 오답으로 확인 대상이 된 것만 (자기채점 등으로 정답 처리된 건 제외)
    if (it && !it.correct) items.push(it);
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}
