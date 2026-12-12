'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import { generateChunkInfo } from '@/lib/hi-naesin/writing-target-generator';
import type { WritingTargetPayload } from '@/lib/hi-naesin/writingTargets';

const PATH = '/admin/hi-naesin/writing';

async function requireStaff() {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) {
    throw new Error('선생님/관리자만 사용할 수 있습니다.');
  }
}

function back(group: string, message: string): never {
  revalidatePath(PATH);
  redirect(`${PATH}?g=${encodeURIComponent(group)}&msg=${encodeURIComponent(message)}`);
}

export async function setPublishedAction(group: string, ids: string[], published: boolean) {
  await requireStaff();
  const { error } = await getServiceSupabase()
    .from('hi_naesin_writing_targets').update({ is_published: published }).in('id', ids);
  back(group, error ? error.message : published ? '공개했습니다.' : '비공개로 바꿨습니다.');
}

export async function deleteTargetAction(group: string, id: string) {
  await requireStaff();
  const { error } = await getServiceSupabase().from('hi_naesin_writing_targets').delete().eq('id', id);
  back(group, error ? error.message : '삭제했습니다. 그 지문은 다시 생성할 수 있습니다.');
}

/**
 * 이미 만든 문장(원문/요약)에 5단계 연습용 청크 한글 뜻과 배열 설명을 채운다.
 * 한 번에 최대 12문장까지 처리한다(남은 것은 다시 누르면 이어서 채운다). 문장·청크 구분은 바꾸지 않는다.
 */
export async function fillChunkInfoAction(group: string, ids: string[]) {
  await requireStaff();
  if (!process.env.ANTHROPIC_API_KEY) back(group, 'ANTHROPIC_API_KEY 가 설정돼 있지 않습니다.');
  const db = getServiceSupabase();
  const { data } = await db.from('hi_naesin_writing_targets')
    .select('id, kind, sentence_en, translation_ko, payload').in('id', ids).in('kind', ['original', 'summary']);
  const todo = (data ?? []).filter((t) => !(t.payload as WritingTargetPayload)?.chunks && (t.payload as WritingTargetPayload)?.bank?.length);
  const batch = todo.slice(0, 12);

  let done = 0;
  for (let i = 0; i < batch.length; i += 4) {
    await Promise.all(batch.slice(i, i + 4).map(async (t) => {
      const payload = t.payload as WritingTargetPayload;
      const info = await generateChunkInfo(t.sentence_en as string, t.translation_ko as string, payload.bank);
      if (!info) return;
      const { error } = await db.from('hi_naesin_writing_targets')
        .update({ payload: { ...payload, chunks: info.chunks, orderNote: info.orderNote } }).eq('id', t.id);
      if (!error) done++;
    }));
  }
  const left = todo.length - done;
  back(group, `${done}문장에 청크 정보를 채웠습니다.${left > 0 ? ` 남은 ${left}문장은 다시 눌러 주세요(실패한 문장 포함).` : ''}`);
}
