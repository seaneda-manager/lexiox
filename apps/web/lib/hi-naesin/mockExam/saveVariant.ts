// lib/hi-naesin/mockExam/saveVariant.ts
import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import type { GeneratedVariant } from '../variant-generator';

/** 새로 만든 변형문제는 비공개 초안으로 풀에 남겨 다른 곳에서도 쓴다. 실패하면 null. */
export async function saveVariant(passageId: string, g: GeneratedVariant): Promise<string | null> {
  const db = getServiceSupabase();
  const { data: last } = await db.from('hi_naesin_variant_questions').select('order_index')
    .eq('passage_id', passageId).order('order_index', { ascending: false }).limit(1);
  const { data: q, error } = await db.from('hi_naesin_variant_questions').insert({
    passage_id: passageId, question_type: g.questionType, order_index: (last?.[0]?.order_index ?? -1) + 1,
    payload: g.payload, explanation: g.explanation || null, is_published: false,
  }).select('id').single();
  if (error || !q) return null;
  const { error: cErr } = await db.from('hi_naesin_variant_choices').insert(
    g.choices.map((c, i) => ({ question_id: q.id, order_index: i + 1, text: c.text, is_correct: c.isCorrect })),
  );
  if (cErr) {
    await db.from('hi_naesin_variant_questions').delete().eq('id', q.id);
    return null;
  }
  return q.id as string;
}
