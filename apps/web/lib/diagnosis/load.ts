import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import { fetchAllRows } from '@/lib/hi-naesin/progress';
import { toItem, type ResponseRow } from './items';
import { median } from './summary';
import { mapPool } from './pool';
import type { Diagnosis, Item } from './types';

type Row = Record<string, any>;

const chunk = <T,>(list: T[], n = 100) =>
  Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

const RESPONSE_COLS =
  'id, session_id, drill_id, response_text, response_choice, is_correct, score_pct, elapsed_sec, created_at';

/** 학생 목록마다 id 종류(academy_students.id / auth id)가 달라 둘 다 받는다 */
async function resolveStudent(id: string): Promise<{ authId: string; name: string }> {
  const svc = getServiceSupabase();
  const { data } = await svc
    .from('academy_students')
    .select('auth_user_id, user_id, display_name, full_name')
    .or(`id.eq.${id},auth_user_id.eq.${id},user_id.eq.${id}`)
    .limit(1)
    .maybeSingle();
  if (data) return { authId: data.auth_user_id ?? data.user_id ?? id, name: data.display_name ?? data.full_name ?? '학생' };
  const { data: p } = await svc.from('profiles').select('full_name').eq('id', id).maybeSingle();
  return { authId: id, name: p?.full_name ?? '학생' };
}

/** 저장된 시간이 없던 과거 기록은 같은 세션 안의 응답 간격으로 추정 (10분 넘으면 쉬는 시간으로 보고 버림) */
function gapSeconds(rows: ResponseRow[]): Map<string, number> {
  const out = new Map<string, number>();
  const bySession = new Map<string, ResponseRow[]>();
  for (const r of rows) bySession.set(r.session_id, [...(bySession.get(r.session_id) ?? []), r]);
  for (const list of bySession.values()) {
    list.sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (let i = 1; i < list.length; i++) {
      const sec = Math.round((Date.parse(list[i].created_at) - Date.parse(list[i - 1].created_at)) / 1000);
      if (sec > 0 && sec <= 600) out.set(list[i].id, sec);
    }
  }
  return out;
}

async function loadDrills(ids: string[]): Promise<Map<string, Row>> {
  const svc = getServiceSupabase();
  const map = new Map<string, Row>();
  const parts = await mapPool(chunk(ids), 8, async (part) => {
    const { data, error } = await svc.from('hi_naesin_drills').select('id, drill_type, payload').in('id', part);
    if (error) throw new Error(error.message);
    return data ?? [];
  });
  for (const d of parts.flat()) map.set(d.id, d);
  return map;
}

async function loadVocabTest(authId: string): Promise<Item[]> {
  const svc = getServiceSupabase();
  const tests = await fetchAllRows<Row>((from, to) =>
    svc
      .from('vocab_test_sessions')
      .select('id, created_at')
      .eq('student_id', authId)
      .in('status', ['submitted', 'graded'])
      .order('id')
      .range(from, to),
  );
  const atById = new Map(tests.map((t) => [t.id, t.created_at as string]));
  const items: Item[] = [];
  const batches = await mapPool(chunk(tests.map((t) => t.id as string)), 4, (ids) =>
    fetchAllRows<Row>((from, to) =>
      svc
        .from('vocab_test_questions')
        .select('session_id, question_number, word_text, options, correct_answer, student_answer, is_correct')
        .in('session_id', ids)
        .not('is_correct', 'is', null)
        .order('session_id')
        .order('question_number')
        .range(from, to),
    ),
  );
  for (const rows of batches) {
    for (const q of rows) {
      const text = (v: unknown) =>
        (Array.isArray(q.options) ? q.options : []).find((o: Row) => String(o.id) === String(v))?.text ??
        (v ? String(v) : null);
      items.push({
        key: `v:${q.session_id}:${q.question_number}`,
        drillId: null,
        sessionId: null,
        part: 'vocab_test',
        category: null,
        at: atById.get(q.session_id) ?? '',
        question: q.word_text ?? '',
        context: null,
        myAnswer: text(q.student_answer),
        correctAnswer: text(q.correct_answer),
        explanation: null,
        correct: q.is_correct === true,
        seconds: null,
        timeEstimated: false,
        tags: null,
      });
    }
  }
  return items;
}

/** 최근 응답 3000건 기준 파트별 풀이 시간 중앙값 (비교 기준) */
// 서버 인스턴스마다 30분 캐시 (학생을 바꿔 열 때마다 다시 계산하지 않는다)
let peerCache: { at: number; value: Record<string, number> } | null = null;

async function loadPeerSeconds(): Promise<Record<string, number>> {
  if (peerCache && Date.now() - peerCache.at < 30 * 60 * 1000) return peerCache.value;
  const svc = getServiceSupabase();
  const pages = await Promise.all(
    [0, 1000, 2000].map((from) =>
      svc
        .from('hi_naesin_drill_responses')
        .select(RESPONSE_COLS)
        .order('created_at', { ascending: false })
        .range(from, from + 999),
    ),
  );
  const rows = pages.flatMap((p) => (p.data ?? []) as ResponseRow[]);
  const drills = await loadDrills([...new Set(rows.map((r) => r.drill_id))]);
  const gaps = gapSeconds(rows);
  const byType: Record<string, number[]> = {};
  for (const r of rows) {
    const type = drills.get(r.drill_id)?.drill_type;
    const sec = r.elapsed_sec ?? gaps.get(r.id);
    if (type && sec) (byType[type] ??= []).push(sec);
  }
  const value = Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, median(v) as number]));
  peerCache = { at: Date.now(), value };
  return value;
}

export async function loadDiagnosis(anyId: string): Promise<Diagnosis> {
  const svc = getServiceSupabase();
  const { authId, name } = await resolveStudent(anyId);

  const sessions = await fetchAllRows<Row>((from, to) =>
    svc
      .from('hi_naesin_sessions')
      .select('id, analytics_snapshot')
      .eq('student_id', authId)
      .eq('session_type', 'drill')
      .order('id')
      .range(from, to),
  );
  const tagMap = new Map<string, string[]>(); // `${sessionId}:${drillId}`
  for (const s of sessions) {
    for (const [drillId, tags] of Object.entries((s.analytics_snapshot?.errorTags ?? {}) as Record<string, string[]>)) {
      tagMap.set(`${s.id}:${drillId}`, tags);
    }
  }

  // 학원 전체 비교값과 학생 기록 조회를 동시에 시작
  const peerPromise = loadPeerSeconds();
  const vocabPromise = loadVocabTest(authId);
  const responses = (
    await mapPool(chunk(sessions.map((s) => s.id as string)), 4, (ids) =>
      fetchAllRows<ResponseRow>((from, to) =>
        svc.from('hi_naesin_drill_responses').select(RESPONSE_COLS).in('session_id', ids).order('id').range(from, to),
      ),
    )
  ).flat();

  const drills = await loadDrills([...new Set(responses.map((r) => r.drill_id))]);
  const gaps = gapSeconds(responses);
  const items: Item[] = [];
  for (const r of responses) {
    const d = drills.get(r.drill_id);
    if (!d) continue;
    const item = toItem(
      r,
      d.drill_type,
      d.payload ?? {},
      tagMap.get(`${r.session_id}:${r.drill_id}`) ?? null,
      gaps.get(r.id) ?? null,
    );
    if (item) items.push(item);
  }
  items.push(...(await vocabPromise));

  return { studentId: authId, studentName: name, items, peerSeconds: await peerPromise };
}
