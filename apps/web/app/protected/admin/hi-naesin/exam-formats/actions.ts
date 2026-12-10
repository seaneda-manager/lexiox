'use server';

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { checkFormat, parseRows, type ExamFormat } from '@/lib/hi-naesin/mockExam/format';
import { requireStaff } from '@/lib/hi-naesin/mockExam/staff';

const PATH = '/admin/hi-naesin/exam-formats';

export async function saveFormatAction(f: ExamFormat): Promise<{ id?: string; error?: string }> {
  const user = await requireStaff();
  const rows = parseRows(f.rows);
  const input = { schoolName: f.schoolName.trim(), name: f.name.trim(), rows };
  const { errors } = checkFormat(input);
  if (errors.length) return { error: errors.join(' ') };

  const record = {
    school_name: input.schoolName,
    grade: f.grade,
    name: input.name,
    rows,
    one_passage_per_question: f.onePassagePerQuestion,
    note: f.note?.trim() || null,
    updated_at: new Date().toISOString(),
  };
  const db = getServiceSupabase();
  const isNew = !f.id || f.id.startsWith('builtin:');
  const { data, error } = isNew
    ? await db.from('hi_exam_formats').insert({ ...record, created_by: user.id }).select('id').single()
    : await db.from('hi_exam_formats').update(record).eq('id', f.id).select('id').single();
  if (error) {
    return { error: /does not exist|schema cache/i.test(error.message)
      ? '형식 테이블이 아직 없습니다. 마이그레이션 20261210000001_hi_exam_formats.sql 을 먼저 적용해 주세요.'
      : error.message };
  }
  revalidatePath(PATH);
  return { id: data.id as string };
}

export async function deleteFormatAction(id: string): Promise<{ error?: string }> {
  await requireStaff();
  if (id.startsWith('builtin:')) return { error: '기본 형식은 지울 수 없습니다.' };
  const { error } = await getServiceSupabase().from('hi_exam_formats').delete().eq('id', id);
  if (error) return { error: error.message };
  revalidatePath(PATH);
  return {};
}
