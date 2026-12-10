// lib/hi-naesin/mockExam/formatStore.ts
// 학교별 형식 읽기. 테이블(hi_exam_formats)이 없으면 코드 기본 형식만 돌려준다.

import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import { BUILTIN_FORMATS, parseRows, type ExamFormat } from './format';

type Row = {
  id: string; school_name: string; grade: string; name: string; rows: unknown;
  one_passage_per_question: boolean; note: string | null;
};

const isMissingTable = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message ?? ''));

export async function listFormats(): Promise<{ formats: ExamFormat[]; tableMissing: boolean; error?: string }> {
  const { data, error } = await getServiceSupabase()
    .from('hi_exam_formats')
    .select('id, school_name, grade, name, rows, one_passage_per_question, note')
    .order('school_name').order('grade').order('created_at');
  if (error) {
    return isMissingTable(error)
      ? { formats: BUILTIN_FORMATS, tableMissing: true }
      : { formats: BUILTIN_FORMATS, tableMissing: false, error: error.message };
  }
  const saved: ExamFormat[] = ((data ?? []) as Row[]).map((r) => ({
    id: r.id, schoolName: r.school_name, grade: r.grade, name: r.name, rows: parseRows(r.rows),
    onePassagePerQuestion: r.one_passage_per_question, note: r.note,
  }));
  // 같은 학교·학년 형식이 저장돼 있으면 코드 기본값은 숨긴다
  const builtins = BUILTIN_FORMATS.filter((b) => !saved.some((s) => s.schoolName === b.schoolName && s.grade === b.grade));
  return { formats: [...saved, ...builtins], tableMissing: false };
}

export async function getFormat(id: string): Promise<ExamFormat | null> {
  const { formats } = await listFormats();
  return formats.find((f) => f.id === id) ?? null;
}
