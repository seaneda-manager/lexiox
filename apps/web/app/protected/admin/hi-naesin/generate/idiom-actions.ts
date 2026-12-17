'use server';

// 밑줄 의미 문제: 지문에서 후보 표현을 뽑고, 선생님이 고른 표현으로 문제를 만든다 (비공개 초안).

import { getServiceSupabase } from '@/lib/supabase/service';
import { canEditPassage, getPrepActor, NOT_EDITABLE } from '@/lib/naesin/ownership';
import { requireStaff } from '@/lib/hi-naesin/mockExam/staff';
import { findIdiomCandidates, type IdiomCandidate } from '@/lib/hi-naesin/idiomCandidates';
import { generateIdiomMeaningFor } from '@/lib/hi-naesin/variant-generator';
import { saveVariant } from '@/lib/hi-naesin/mockExam/saveVariant';
import { MARK_RE } from '@/lib/hi-naesin/variantMarks';

/** 이 지문에 이미 있는 밑줄 의미 문제의 밑줄 표현들 */
async function existingTargets(passageId: string): Promise<string[]> {
  const { data } = await getServiceSupabase().from('hi_naesin_variant_questions')
    .select('payload').eq('passage_id', passageId).eq('question_type', 'idiom_meaning');
  return (data ?? []).flatMap((r) => {
    const marked = String((r.payload as { markedPassage?: unknown } | null)?.markedPassage ?? '');
    return [...marked.matchAll(MARK_RE)].map((m) => m[2]);
  });
}

export async function idiomCandidatesAction(passageId: string): Promise<{ candidates?: IdiomCandidate[]; existing?: string[]; error?: string }> {
  await requireStaff();
  const { data: p } = await getServiceSupabase().from('hi_naesin_passages').select('passage_text').eq('id', passageId).maybeSingle();
  if (!p?.passage_text) return { error: '지문을 읽지 못했습니다.' };
  try {
    const [candidates, existing] = await Promise.all([findIdiomCandidates(p.passage_text as string), existingTargets(passageId)]);
    return { candidates, existing };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '후보를 뽑지 못했습니다.' };
  }
}

export async function makeIdiomAction(passageId: string, target: string): Promise<{ id?: string; error?: string }> {
  await requireStaff();
  const actor = await getPrepActor();
  if (!actor || !(await canEditPassage(actor, passageId))) return { error: NOT_EDITABLE };
  const { data: p } = await getServiceSupabase().from('hi_naesin_passages').select('passage_text').eq('id', passageId).maybeSingle();
  if (!p?.passage_text) return { error: '지문을 읽지 못했습니다.' };
  const position = 1 + Math.floor(Math.random() * 5); // 모의고사에서는 정답 위치를 다시 맞춘다
  const g = await generateIdiomMeaningFor(p.passage_text as string, target, position);
  if (!g) return { error: '이 표현으로 문제를 만들지 못했습니다 (지문에서 표현을 찾지 못했거나 검증 실패).' };
  const id = await saveVariant(passageId, g);
  return id ? { id } : { error: '저장 실패' };
}
