// lib/hi-naesin/mockExam/reviewStore.ts
// 감수 결과를 풀 문항(payload.review)에 캐시하며 감수한다. 모의고사 화면과 일괄 공개가 같이 쓴다.

import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import { passageForQuestions } from '../variant-generator';
import { kindsForVariant, type KindKey } from './catalog';
import { blankCount, itemFromVariant, itemFromWriting, type MockItem, type VariantRow, type WritingRow } from './items';
import { reviewMockItem } from './review';
import { reviewHash, type ItemReview } from './reviewCore';

type Db = ReturnType<typeof getServiceSupabase>;

const TABLE = { variant: 'hi_naesin_variant_questions', writing: 'hi_naesin_writing_targets' } as const;

export const VARIANT_SELECT = 'id, passage_id, question_type, payload, explanation, is_published, hi_naesin_variant_choices(order_index, text, is_correct)';
export const WRITING_SELECT = 'id, passage_id, kind, sentence_en, translation_ko, reason, payload, is_published';

type VariantDbRow = Omit<VariantRow, 'choices'> & { passage_id: string; hi_naesin_variant_choices: VariantRow['choices'] | null };
type WritingDbRow = WritingRow & { passage_id: string };

const slot = (kind: KindKey, passageId: string) => ({ number: 1, label: '-', kind, points: 3, passageId });

/** 풀의 변형문제 행 → 감수용 문항 (변환할 수 없으면 null) */
export function poolVariantItem(r: VariantDbRow): MockItem | null {
  const kind = kindsForVariant(r.question_type)[0];
  if (!kind) return null;
  return itemFromVariant({ ...r, choices: r.hi_naesin_variant_choices ?? [] }, slot(kind, r.passage_id));
}

/** 풀의 시험형 서답(rewrite/cond) 행 → 감수용 문항. 연습용 문장(original/summary)은 null */
export function poolWritingItem(r: WritingDbRow): MockItem | null {
  const kind: KindKey | null = r.kind === 'rewrite' ? 'rewrite' : r.kind === 'cond' ? (blankCount(r) === 1 ? 'cond1' : 'cond2') : null;
  return kind ? itemFromWriting(r, slot(kind, r.passage_id)) : null;
}

/**
 * 문항을 감수한다. 풀 문항이고 수정하지 않은 것이면 결과를 payload.review 에 남기고,
 * 내용이 같으면(force 가 아니면) 저장된 결과를 돌려준다.
 */
export async function reviewWithCache(db: Db, item: MockItem, force = false): Promise<{ review?: ItemReview; cached?: boolean; error?: string }> {
  const hash = reviewHash(item);
  const table = !item.edited && item.source.id && item.source.table !== 'made' ? TABLE[item.source.table] : null;

  let payload: Record<string, unknown> | null = null;
  if (table) {
    const { data } = await db.from(table).select('payload').eq('id', item.source.id!).maybeSingle();
    payload = (data?.payload as Record<string, unknown> | null) ?? {};
    const cached = payload.review as ItemReview | undefined;
    if (!force && cached?.hash === hash) return { review: cached, cached: true };
  }

  const { data: passage } = await db.from('hi_naesin_passages').select('passage_text').eq('id', item.passageId).maybeSingle();
  const original = passageForQuestions((passage?.passage_text as string | undefined) ?? '') || item.body;
  const review = await reviewMockItem(item, original);
  if (!review) return { error: '감수 응답을 받지 못했습니다. 다시 시도해 보세요.' };

  if (table && payload) {
    // 감수하는 동안 다른 곳에서 바뀌었을 수 있어 payload 를 다시 읽어 review 만 더한다
    const { data } = await db.from(table).select('payload').eq('id', item.source.id!).maybeSingle();
    const latest = (data?.payload as Record<string, unknown> | null) ?? payload;
    await db.from(table).update({ payload: { ...latest, review } }).eq('id', item.source.id!);
  }
  return { review };
}

export async function loadPoolItem(db: Db, table: 'variant' | 'writing', id: string): Promise<{ item: MockItem | null; isPublished: boolean } | null> {
  if (table === 'variant') {
    const { data } = await db.from(TABLE.variant).select(VARIANT_SELECT).eq('id', id).maybeSingle();
    if (!data) return null;
    const r = data as unknown as VariantDbRow & { is_published: boolean };
    return { item: poolVariantItem(r), isPublished: r.is_published };
  }
  const { data } = await db.from(TABLE.writing).select(WRITING_SELECT).eq('id', id).maybeSingle();
  if (!data) return null;
  const r = data as unknown as WritingDbRow & { is_published: boolean };
  return { item: poolWritingItem(r), isPublished: r.is_published };
}

export { TABLE as REVIEW_TABLES };
export type { VariantDbRow, WritingDbRow };
