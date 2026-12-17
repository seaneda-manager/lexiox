'use server';

import { revalidatePath } from 'next/cache';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import { PUBLISH_KINDS, type PublishKind } from './publish-kinds';
import { editablePassageIds, getPrepActor, NOT_EDITABLE } from '@/lib/naesin/ownership';

export type PublishCounts = Record<PublishKind, { total: number; published: number }>;

const CHUNK = 100;
const chunks = <T,>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));

async function isStaff() {
  const { user, profile } = await getUserAndProfile();
  return !!user && (profile?.role === 'admin' || profile?.role === 'teacher');
}

/** 선택한 지문들의 종류별 전체/공개 개수 */
export async function publishStatusAction(passageIds: string[]): Promise<PublishCounts | { error: string }> {
  if (!(await isStaff())) return { error: '선생님/관리자만 사용할 수 있습니다.' };
  const db = getServiceSupabase();
  const out = {} as PublishCounts;
  for (const kind of PUBLISH_KINDS) {
    const sum = { total: 0, published: 0 };
    for (const ids of chunks(passageIds)) {
      const base = () => db.from(kind.table).select('id', { count: 'exact', head: true }).in(kind.column, ids);
      const [all, pub] = await Promise.all([base(), base().eq('is_published', true)]);
      if (all.error || pub.error) return { error: (all.error ?? pub.error)!.message || '개수를 읽지 못했습니다.' };
      sum.total += all.count ?? 0;
      sum.published += pub.count ?? 0;
    }
    out[kind.key] = sum;
  }
  return out;
}

/** 선택한 지문들의 지문·문항을 한 번에 공개/비공개 */
export async function publishRangeAction(
  passageIds: string[],
  kinds: PublishKind[],
  publish: boolean,
): Promise<{ changed: number } | { error: string }> {
  if (!(await isStaff())) return { error: '선생님/관리자만 사용할 수 있습니다.' };
  if (passageIds.length === 0 || kinds.length === 0) return { error: '지문과 종류를 선택하세요.' };
  // 본사 지문의 공개 상태는 선생님이 바꿀 수 없다 — 자기 학원 지문만 처리한다
  const actor = await getPrepActor();
  if (!actor) return { error: '선생님/관리자만 사용할 수 있습니다.' };
  passageIds = await editablePassageIds(actor, passageIds);
  if (passageIds.length === 0) return { error: NOT_EDITABLE };
  const db = getServiceSupabase();
  let changed = 0;
  for (const kind of PUBLISH_KINDS.filter((k) => kinds.includes(k.key))) {
    for (const ids of chunks(passageIds)) {
      const { count, error } = await db.from(kind.table)
        .update({ is_published: publish }, { count: 'exact' })
        .in(kind.column, ids)
        .eq('is_published', !publish);
      if (error) return { error: `${changed}건 처리 후 ${kind.label}에서 실패: ${error.message}` };
      changed += count ?? 0;
    }
  }
  for (const path of ['/hi-naesin', '/hi-naesin/writing', '/admin/hi-naesin/passages', '/admin/hi-naesin/writing']) {
    revalidatePath(path);
  }
  return { changed };
}
