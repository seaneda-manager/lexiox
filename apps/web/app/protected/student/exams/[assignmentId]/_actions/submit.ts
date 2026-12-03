'use server';

import { getServerSupabase } from '@/lib/supabase/server';
import { loadAssignedExams, toSolutions, type ExamSolution } from '@/lib/exams/studentExams';

// 본인 배정이고 아직 제출 전인지 확인한다. 제출하면 정답이 공개되므로 이후에는 답을 바꿀 수 없다.
async function getOpenAssignment(assignmentId: string) {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: '로그인이 필요합니다.' } as const;

  const [{ data: assignment }, { data: response, error: responseError }] = await Promise.all([
    supabase
      .from('generated_exam_assignments')
      .select('exam_id, assigned_by')
      .eq('id', assignmentId)
      .eq('student_id', user.id)
      .maybeSingle(),
    supabase
      .from('generated_exam_responses')
      .select('submitted_at')
      .eq('assignment_id', assignmentId)
      .eq('student_id', user.id)
      .maybeSingle(),
  ]);

  if (!assignment) return { error: '배정된 시험이 아닙니다.' } as const;
  if (responseError) return { error: responseError.message } as const;
  if (response?.submitted_at) return { error: '이미 제출한 시험입니다. 새로고침해 주세요.' } as const;

  return { supabase, userId: user.id, assignment } as const;
}

export async function saveExamAnswers(
  assignmentId: string,
  answers: Record<string, string>,
): Promise<{ error?: string }> {
  const open = await getOpenAssignment(assignmentId);
  if ('error' in open) return { error: open.error };

  const { error } = await open.supabase
    .from('generated_exam_responses')
    .upsert({ assignment_id: assignmentId, student_id: open.userId, answers }, { onConflict: 'assignment_id,student_id' });

  if (error) return { error: error.message };
  return {};
}

export async function submitExam(
  assignmentId: string,
  answers: Record<string, string>,
): Promise<{ error?: string; solutions?: ExamSolution[] }> {
  const open = await getOpenAssignment(assignmentId);
  if ('error' in open) return { error: open.error };

  const exam = (await loadAssignedExams([open.assignment])).get(open.assignment.exam_id);
  if (!exam) return { error: '시험을 찾을 수 없습니다.' };

  const { error } = await open.supabase
    .from('generated_exam_responses')
    .upsert({
      assignment_id: assignmentId,
      student_id: open.userId,
      answers,
      submitted_at: new Date().toISOString(),
    }, { onConflict: 'assignment_id,student_id' });

  if (error) return { error: error.message };
  return { solutions: toSolutions(exam.questions) };
}
