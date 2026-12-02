'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';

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
