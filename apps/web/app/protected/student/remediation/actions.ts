'use server';

import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import { getServiceSupabase } from '@/lib/supabase/service';
import { grade } from '@/lib/diagnosis/grade';

export type Graded = { drillId: string; correct: boolean | null; correctAnswer: string };
export type SubmitResult = { ok: true; score: number | null; graded: Graded[] } | { ok: false; message: string };

const PASS = 80;
const TEST_WAIT_DAYS = 2;

export async function submitRemediationAction(id: string, answers: Record<string, string>): Promise<SubmitResult> {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: '로그인이 필요해요.' };

  const svc = getServiceSupabase();
  const { data: row } = await svc
    .from('student_remediations')
    .select('*')
    .eq('id', id)
    .eq('student_id', user.id)
    .maybeSingle();
  if (!row || (row.status !== 'practice' && row.status !== 'test')) return { ok: false, message: '풀 수 있는 과제가 아니에요.' };
  const isTest = row.status === 'test';
  if (isTest && row.test_open_at && Date.parse(row.test_open_at) > Date.now())
    return { ok: false, message: '시험이 아직 열리지 않았어요.' };

  const ids: string[] = isTest ? row.test_ids : row.practice_ids;
  const { data: drills, error } = await svc.from('hi_naesin_drills').select('id, drill_type, payload').in('id', ids);
  if (error) return { ok: false, message: '문제를 불러오지 못했어요.' };

  const graded: Graded[] = (drills ?? []).map((d) => ({
    drillId: d.id,
    ...grade(d.drill_type, d.payload ?? {}, String(answers[d.id] ?? '')),
  }));
  const scored = graded.filter((g) => g.correct !== null);
  const score = scored.length ? Math.round((scored.filter((g) => g.correct).length / scored.length) * 100) : null;

  const patch = isTest
    ? { test_score: score ?? 0, status: (score ?? 0) >= PASS ? 'resolved' : 'failed' }
    : {
        practice_score: score,
        status: 'test',
        test_open_at: new Date(Date.now() + TEST_WAIT_DAYS * 86400000).toISOString(),
      };
  // status 조건: 같은 과제를 두 번 제출해도 한 번만 반영
  const { data: updated, error: upErr } = await svc
    .from('student_remediations')
    .update(patch)
    .eq('id', id)
    .eq('status', row.status)
    .select('id');
  if (upErr || !updated?.length) return { ok: false, message: '저장하지 못했어요. 새로고침해 주세요.' };

  revalidatePath('/protected/hi-naesin', 'page');
  return { ok: true, score, graded };
}
