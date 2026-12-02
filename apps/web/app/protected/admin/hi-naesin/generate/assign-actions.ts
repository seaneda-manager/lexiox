'use server';

import { revalidatePath } from 'next/cache';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';

export type AssignResult =
  | { ok: true; created: number; existing: number; published: number }
  | { ok: false; error: string };

/**
 * 범위의 지문들을 학생들에게 한 번에 배정한다.
 * 이미 배정된 (학생, 지문)은 상태·마감일을 건드리지 않고 넘어간다.
 */
export async function assignRangeAction(input: {
  studentIds: string[];
  passageIds: string[];
  dueDate: string | null;
  publishWriting: boolean;
}): Promise<AssignResult> {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) {
    return { ok: false, error: '선생님/관리자만 사용할 수 있습니다.' };
  }
  const { studentIds, passageIds, dueDate, publishWriting } = input;
  if (studentIds.length === 0) return { ok: false, error: '학생을 선택하세요.' };
  if (passageIds.length === 0) return { ok: false, error: '배정할 지문이 없습니다.' };

  const db = getServiceSupabase();
  let created = 0;
  let existing = 0;

  for (const studentId of studentIds) {
    const { data, error } = await db.from('hi_naesin_assignments')
      .select('passage_id').eq('student_id', studentId).in('passage_id', passageIds);
    if (error) return { ok: false, error: error.message };
    const have = new Set((data ?? []).map((r) => r.passage_id as string));
    existing += have.size;
    const rows = passageIds.filter((id) => !have.has(id)).map((passageId) => ({
      student_id: studentId,
      passage_id: passageId,
      assigned_by: user.id,
      assignment_type: 'full',
      status: 'assigned',
      due_at: dueDate || null,
    }));
    if (rows.length === 0) continue;
    const { error: insertError } = await db.from('hi_naesin_assignments').insert(rows);
    if (insertError) return { ok: false, error: `${created}건 배정 후 실패: ${insertError.message}` };
    created += rows.length;
  }

  let published = 0;
  if (publishWriting) {
    const { data, error } = await db.from('hi_naesin_writing_targets')
      .update({ is_published: true }).in('passage_id', passageIds).eq('is_published', false).select('id');
    if (error) return { ok: false, error: `배정은 됐지만 서술형 공개에 실패: ${error.message}` };
    published = data?.length ?? 0;
  }

  revalidatePath('/hi-naesin');
  revalidatePath('/hi-naesin/writing');
  return { ok: true, created, existing, published };
}
