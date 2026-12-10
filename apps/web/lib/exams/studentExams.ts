// 학생용 예상문제 시험 조회.
// 학생은 generated_exams 를 직접 읽을 수 없으므로(정답·해설 포함), 서버에서 service role 로 읽고
// 학생에게 보낼 필드만 골라낸다.
import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import type { ExamQuestion } from '@/app/protected/teacher/exam-generator/_actions/generate';

export type StudentExamQuestion = Omit<ExamQuestion, 'answer' | 'explanation'>;
export type ExamSolution = Pick<ExamQuestion, 'answer' | 'explanation'>;

export type AssignedExam = {
  id: string;
  title: string | null;
  school: string;
  grade: string;
  exam_year: number;
  exam_month: number;
  questions: ExamQuestion[];
};

/**
 * 배정 목록에 해당하는 시험을 읽는다. 반환값에는 정답이 들어 있으므로 클라이언트에 그대로 넘기지 말 것.
 * assignments 는 반드시 로그인한 학생의 RLS 클라이언트로 student_id 를 걸러 조회한 것이어야 한다.
 * 시험 작성자가 직접 만든 배정만 인정한다(남의 시험을 스스로 배정한 행은 무시).
 */
export async function loadAssignedExams(
  assignments: { exam_id: string; assigned_by: string }[],
): Promise<Map<string, AssignedExam>> {
  if (assignments.length === 0) return new Map();

  const { data, error } = await getServiceSupabase()
    .from('generated_exams')
    .select('id, created_by, title, school, grade, exam_year, exam_month, questions')
    .in('id', [...new Set(assignments.map((a) => a.exam_id))]);

  if (error) throw new Error(error.message);

  const allowed = new Set(assignments.map((a) => `${a.exam_id}:${a.assigned_by}`));
  const result = new Map<string, AssignedExam>();
  for (const { created_by, ...exam } of data ?? []) {
    if (!allowed.has(`${exam.id}:${created_by}`)) continue;
    result.set(exam.id, { ...exam, questions: Array.isArray(exam.questions) ? exam.questions : [] });
  }
  return result;
}

/** 허용한 필드만 복사한다. 문항 JSON 에 다른 키가 섞여 있어도 새어 나가지 않는다. */
export function toStudentQuestions(questions: ExamQuestion[]): StudentExamQuestion[] {
  return questions.map((q) => ({
    number: q.number,
    type: q.type,
    question: q.question,
    passageOverride: q.passageOverride,
    passageText: q.passageText,
    options: q.options,
    points: q.points,
  }));
}

/** 제출 후에만 호출한다. questions 와 같은 순서. */
export function toSolutions(questions: ExamQuestion[]): ExamSolution[] {
  return questions.map((q) => ({ answer: q.answer, explanation: q.explanation }));
}
