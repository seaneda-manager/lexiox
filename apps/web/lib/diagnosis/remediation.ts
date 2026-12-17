import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import { fetchAllRows } from '@/lib/hi-naesin/progress';
import { GRADABLE, PRACTICE_TYPES } from './grade';
import type { Card } from './summary';
import type { Item, Remediation } from './types';

const SET_SIZE = 10;

/** 표가 아직 없으면(마이그레이션 적용 전) null */
export async function loadRemediations(studentId: string): Promise<Remediation[] | null> {
  const { data, error } = await getServiceSupabase()
    .from('student_remediations')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  return error ? null : ((data ?? []) as Remediation[]);
}

const shuffle = <T,>(a: T[]) =>
  a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

function testTypesFor(cardKey: string): string[] {
  const [kind, name] = cardKey.split(':');
  if (kind === 'grammar') return ['grammar_choice'];
  // 직접 채점할 수 없는 유형은 해석 배열·해석 확인으로 확인한다
  if (kind === 'tag' || name === 'translation' || name === 'structure_svo') return ['translation_choice', 'translation_arrange'];
  if (name === 'writing') return ['writing_arrange'];
  return GRADABLE.includes(name) ? [name] : [];
}

/** drill = 틀렸던 문항, 시험 = 같은 종류의 안 풀어본 문항 */
export async function pickSets(studentId: string, card: Card, items: Item[]) {
  const svc = getServiceSupabase();
  const testTypes = testTypesFor(card.key);
  if (!testTypes.length) return { practice: [], test: [] };

  const [kind, name] = card.key.split(':');
  const seen = new Set(items.map((i) => i.drillId));
  const assigned = await fetchAllRows<{ passage_id: string }>((from, to) =>
    svc.from('hi_naesin_assignments').select('passage_id').eq('student_id', studentId).order('id').range(from, to),
  );
  const passageIds = [...new Set(assigned.map((a) => a.passage_id))];

  const candidates = async (inAssigned: boolean) => {
    let q = svc.from('hi_naesin_drills').select('id').in('drill_type', testTypes).limit(1000);
    if (inAssigned) q = q.in('passage_id', passageIds.slice(0, 100));
    if (kind === 'grammar' && name !== '기타') q = q.eq('payload->>grammarCategory', name);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []).map((d) => d.id as string).filter((id) => !seen.has(id));
  };

  // 학생에게 배정된 지문의 문항을 먼저 쓰고, 모자라면 다른 지문에서 채운다
  let fresh = passageIds.length ? shuffle(await candidates(true)) : [];
  if (fresh.length < SET_SIZE * 2) fresh = [...new Set([...fresh, ...shuffle(await candidates(false))])];

  let practice = [
    ...new Set(card.wrongItems.filter((i) => i.drillId && PRACTICE_TYPES.includes(i.part)).map((i) => i.drillId!)),
  ].slice(0, SET_SIZE);
  // 다시 풀 문항이 없으면 새 문항 일부를 연습으로 쓴다
  if (!practice.length) practice = fresh.splice(0, Math.min(SET_SIZE, Math.floor(fresh.length / 2)));
  return { practice, test: fresh.slice(0, SET_SIZE) };
}
