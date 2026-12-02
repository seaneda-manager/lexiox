import 'server-only';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import type { ExamKind, ExamPayload } from '@/lib/hi-naesin/examWriting';
import type { WritingLevel, WritingTargetPayload } from '@/lib/hi-naesin/writingTargets';

export type TargetRecord = {
  id: string; passage_id: string; kind: 'original' | 'summary' | ExamKind; order_index: number;
  sentence_en: string; translation_ko: string; tags: string[];
  payload: WritingTargetPayload & { exam?: ExamPayload }; is_published: boolean;
};

export type AttemptRecord = {
  target_id: string;
  translation: string | null; translation_score: number | null; translation_feedback: string | null;
  part_answers: Array<number | null>;
  composition: string | null; composition_score: number | null; composition_feedback: string | null;
  composition_level?: WritingLevel | null; passed_level?: WritingLevel | null;
  completed_at: string | null;
};

/** 학생은 배정받은 지문의 공개 문장만, 선생님·관리자는 공개 문장 전체(미리보기) */
export async function loadVisibleTargets(): Promise<
  { userId: string; targets: TargetRecord[] } | { error: string }
> {
  const { user, profile } = await getUserAndProfile();
  if (!user) return { error: '로그인이 필요합니다.' };
  const db = getServiceSupabase();

  let query = db.from('hi_naesin_writing_targets').select('*').eq('is_published', true)
    .order('passage_id').order('order_index');

  if (profile?.role !== 'admin' && profile?.role !== 'teacher') {
    const { data: assigned } = await db
      .from('hi_naesin_assignments').select('passage_id').eq('student_id', user.id);
    const ids = [...new Set((assigned ?? []).map((a) => a.passage_id as string))];
    if (ids.length === 0) return { userId: user.id, targets: [] };
    query = query.in('passage_id', ids);
  }

  const { data, error } = await query;
  if (error) return { error: '서술형 연습을 아직 사용할 수 없습니다.' };
  return { userId: user.id, targets: (data ?? []) as TargetRecord[] };
}
