'use server';

// 감수 후 공개: 범위의 비공개 변형문제·시험형 서답을 하나씩 감수하고, 통과한 것만 공개한다.
// 한 번에 하나씩 부르게 해서(화면이 동시에 몇 개씩) 서버 시간 제한에 걸리지 않게 한다.

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { requireStaff } from '@/lib/hi-naesin/mockExam/staff';
import {
  loadPoolItem,
  poolVariantItem,
  poolWritingItem,
  REVIEW_TABLES,
  reviewWithCache,
  VARIANT_SELECT,
  WRITING_SELECT,
  type VariantDbRow,
  type WritingDbRow,
} from '@/lib/hi-naesin/mockExam/reviewStore';
import { reviewHash, type ItemReview, type ReviewVerdict } from '@/lib/hi-naesin/mockExam/reviewCore';
import { kindSpec } from '@/lib/hi-naesin/mockExam/catalog';
import { canEditPassage, getPrepActor, NOT_EDITABLE } from '@/lib/naesin/ownership';

export type ReviewTarget = { table: 'variant' | 'writing'; id: string; passageId: string; kind: string; cachedVerdict: ReviewVerdict | null };

const CHUNK = 100;
const chunks = <T,>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));

/** 범위의 비공개 변형문제·시험형 서답 중 감수할 수 있는 것 */
export async function reviewTargetsAction(passageIds: string[]): Promise<{ targets?: ReviewTarget[]; skipped?: number; error?: string }> {
  await requireStaff();
  if (passageIds.length === 0) return { error: '지문을 선택하세요.' };
  const db = getServiceSupabase();
  const targets: ReviewTarget[] = [];
  let skipped = 0;

  for (const ids of chunks(passageIds)) {
    const [v, w] = await Promise.all([
      db.from(REVIEW_TABLES.variant).select(VARIANT_SELECT).in('passage_id', ids).eq('is_published', false),
      db.from(REVIEW_TABLES.writing).select(WRITING_SELECT).in('passage_id', ids).eq('is_published', false).in('kind', ['rewrite', 'cond']),
    ]);
    if (v.error || w.error) return { error: (v.error ?? w.error)!.message };
    for (const r of (v.data ?? []) as unknown as VariantDbRow[]) {
      const item = poolVariantItem(r);
      if (!item) { skipped += 1; continue; }
      const cached = (r.payload as { review?: ItemReview } | null)?.review;
      targets.push({ table: 'variant', id: r.id, passageId: r.passage_id, kind: kindSpec(item.kind).label, cachedVerdict: cached?.hash === reviewHash(item) ? cached.verdict : null });
    }
    for (const r of (w.data ?? []) as unknown as WritingDbRow[]) {
      const item = poolWritingItem(r);
      if (!item) { skipped += 1; continue; }
      const cached = (r.payload as { review?: ItemReview } | null)?.review;
      targets.push({ table: 'writing', id: r.id, passageId: r.passage_id, kind: kindSpec(item.kind).label, cachedVerdict: cached?.hash === reviewHash(item) ? cached.verdict : null });
    }
  }
  return { targets, skipped };
}

/** 하나를 감수하고, 통과(또는 includeWarn 이면 주의까지)면 공개한다 */
export async function reviewAndPublishAction(
  table: 'variant' | 'writing',
  id: string,
  includeWarn: boolean,
): Promise<{ review?: ItemReview; published?: boolean; error?: string }> {
  await requireStaff();
  const db = getServiceSupabase();
  const owner = await db.from(REVIEW_TABLES[table]).select('passage_id').eq('id', id).maybeSingle();
  const actor = await getPrepActor();
  const pid = (owner.data as { passage_id?: string } | null)?.passage_id;
  if (!actor || !pid || !(await canEditPassage(actor, pid))) return { error: NOT_EDITABLE };
  const loaded = await loadPoolItem(db, table, id);
  if (!loaded?.item) return { error: '문항을 읽지 못했습니다.' };
  if (loaded.isPublished) return { error: '이미 공개된 문항입니다.' };

  const r = await reviewWithCache(db, loaded.item);
  if (!r.review) return { error: r.error ?? '감수 실패' };
  const pass = r.review.verdict === 'ok' || (includeWarn && r.review.verdict === 'warn');
  if (!pass) return { review: r.review, published: false };

  const { error } = await db.from(REVIEW_TABLES[table]).update({ is_published: true }).eq('id', id).eq('is_published', false);
  if (error) return { review: r.review, published: false, error: `감수는 됐지만 공개 실패: ${error.message}` };
  return { review: r.review, published: true };
}

export async function revalidateHiNaesinAction() {
  await requireStaff();
  for (const path of ['/hi-naesin', '/hi-naesin/writing', '/admin/hi-naesin/passages', '/admin/hi-naesin/writing']) revalidatePath(path);
}
