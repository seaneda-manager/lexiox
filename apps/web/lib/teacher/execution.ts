import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import { PLAYABLE_DRILL_TYPES, fetchAllRows } from '@/lib/hi-naesin/progress';
import { mapPool } from '@/lib/diagnosis/pool';

export type Execution = { done: number; total: number };

const chunk = <T,>(list: T[], n = 100) =>
  Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

/** 배정된 Hi-내신 드릴 중 한 번이라도 푼 비율. 학생 홈의 진도와 같은 기준 (auth id 기준). */
export async function loadExecution(authIds: string[]): Promise<Map<string, Execution>> {
  const out = new Map<string, Execution>();
  if (!authIds.length) return out;
  const svc = getServiceSupabase();

  const assigns = await fetchAllRows<{ student_id: string; passage_id: string; enabled_drill_types: string[] | null }>(
    (from, to) =>
      svc.from('hi_naesin_assignments').select('student_id, passage_id, enabled_drill_types').in('student_id', authIds).order('id').range(from, to),
  );
  if (!assigns.length) return out;

  const passageIds = [...new Set(assigns.map((a) => a.passage_id))];
  const drillsByPassage = new Map<string, { id: string; type: string }[]>();
  const drillBatches = await mapPool(chunk(passageIds, 50), 6, (ids) =>
    fetchAllRows<{ id: string; passage_id: string; drill_type: string }>((from, to) =>
      svc.from('hi_naesin_drills').select('id, passage_id, drill_type').in('passage_id', ids).in('drill_type', [...PLAYABLE_DRILL_TYPES]).order('id').range(from, to),
    ),
  );
  for (const d of drillBatches.flat()) drillsByPassage.set(d.passage_id, [...(drillsByPassage.get(d.passage_id) ?? []), { id: d.id, type: d.drill_type }]);

  const sessions = await fetchAllRows<{ id: string; student_id: string }>((from, to) =>
    svc.from('hi_naesin_sessions').select('id, student_id').in('student_id', authIds).eq('session_type', 'drill').order('id').range(from, to),
  );
  const ownerOf = new Map(sessions.map((s) => [s.id, s.student_id]));
  const answered = new Map<string, Set<string>>();
  const respBatches = await mapPool(chunk(sessions.map((s) => s.id)), 4, (ids) =>
    fetchAllRows<{ session_id: string; drill_id: string }>((from, to) =>
      svc.from('hi_naesin_drill_responses').select('session_id, drill_id').in('session_id', ids).order('id').range(from, to),
    ),
  );
  for (const r of respBatches.flat()) {
    const owner = ownerOf.get(r.session_id)!;
    if (!answered.has(owner)) answered.set(owner, new Set());
    answered.get(owner)!.add(r.drill_id);
  }

  for (const id of authIds) {
    const mine = new Set<string>();
    for (const a of assigns.filter((x) => x.student_id === id)) {
      const enabled = a.enabled_drill_types ? new Set(a.enabled_drill_types) : null;
      for (const d of drillsByPassage.get(a.passage_id) ?? []) if (!enabled || enabled.has(d.type)) mine.add(d.id);
    }
    if (!mine.size) continue;
    const got = answered.get(id);
    out.set(id, { total: mine.size, done: got ? [...mine].filter((d) => got.has(d)).length : 0 });
  }
  return out;
}
