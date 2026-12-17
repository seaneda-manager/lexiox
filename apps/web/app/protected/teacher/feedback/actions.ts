'use server';

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { getStaffId } from '@/lib/diagnosis/auth';
import { CLEANUP_DAYS, openWritingSpeaking } from '@/lib/teacher/feedback';
import { fetchAllRows } from '@/lib/hi-naesin/progress';

type Result = { ok: boolean; message: string };
const UUID = /^[0-9a-f-]{36}$/i;

function refresh() {
  revalidatePath('/protected/teacher/feedback', 'layout');
  revalidatePath('/protected/teacher/students', 'layout');
}

/** 오답 몇 개를 확인 처리 */
export async function markReviewedAction(ids: string[]): Promise<Result> {
  const staffId = await getStaffId();
  if (!staffId) return { ok: false, message: '권한이 없습니다.' };
  const clean = ids.filter((i) => UUID.test(i)).slice(0, 500);
  if (!clean.length) return { ok: false, message: '확인할 항목이 없습니다.' };
  const { error, count } = await getServiceSupabase()
    .from('hi_naesin_drill_responses')
    .update({ reviewed_at: new Date().toISOString(), reviewed_by: staffId }, { count: 'exact' })
    .in('id', clean)
    .is('reviewed_at', null);
  if (error) return { ok: false, message: '저장하지 못했습니다.' };
  refresh();
  return { ok: true, message: `${count ?? clean.length}건을 확인 처리했습니다.` };
}

/** 한 학생의 최근 30일 오답을 모두 확인 처리 */
export async function markStudentReviewedAction(studentId: string): Promise<Result> {
  const staffId = await getStaffId();
  if (!staffId) return { ok: false, message: '권한이 없습니다.' };
  if (!UUID.test(studentId)) return { ok: false, message: '학생 정보가 올바르지 않습니다.' };
  const svc = getServiceSupabase();
  const sessions = await fetchAllRows<{ id: string }>((from, to) =>
    svc.from('hi_naesin_sessions').select('id').eq('student_id', studentId).order('id').range(from, to),
  );
  let n = 0;
  const since = new Date(Date.now() - CLEANUP_DAYS * 86400000).toISOString();
  for (let i = 0; i < sessions.length; i += 100) {
    const { error, count } = await svc
      .from('hi_naesin_drill_responses')
      .update({ reviewed_at: new Date().toISOString(), reviewed_by: staffId }, { count: 'exact' })
      .in('session_id', sessions.slice(i, i + 100).map((s) => s.id))
      .eq('is_correct', false)
      .is('reviewed_at', null)
      .gte('created_at', since);
    if (error) return { ok: false, message: '저장하지 못했습니다.' };
    n += count ?? 0;
  }
  refresh();
  return { ok: true, message: `${n}건을 확인 처리했습니다.` };
}

/** 30일 넘은 미확인 오답과 쓰기·말하기를 "정리됨"으로 닫는다 (삭제 아님, 기록을 남긴다) */
export async function bulkCleanupAction(): Promise<Result> {
  const staffId = await getStaffId();
  if (!staffId) return { ok: false, message: '권한이 없습니다.' };
  const svc = getServiceSupabase();
  const cutoff = new Date(Date.now() - CLEANUP_DAYS * 86400000).toISOString();

  const ws = await openWritingSpeaking(cutoff);
  if (!ws.ready) return { ok: false, message: '정리 기록 표가 아직 없습니다. 마이그레이션을 적용해 주세요.' };

  // 닫은 뒤 마지막에 정리 기록을 남긴다
  const wrongRes = await svc
    .from('hi_naesin_drill_responses')
    .update({ reviewed_at: new Date().toISOString(), reviewed_by: staffId }, { count: 'exact' })
    .eq('is_correct', false)
    .is('reviewed_at', null)
    .lt('created_at', cutoff);
  if (wrongRes.error) return { ok: false, message: '오답 정리에 실패했습니다.' };

  const dismiss = [
    ...ws.oldWriting.map((r) => ({ kind: 'writing', item_id: r.id, dismissed_by: staffId })),
    ...ws.oldSpeaking.map((r) => ({ kind: 'speaking', item_id: r.id, dismissed_by: staffId })),
  ];
  for (let i = 0; i < dismiss.length; i += 200) {
    const { error } = await svc.from('feedback_dismissals').upsert(dismiss.slice(i, i + 200), { onConflict: 'kind,item_id' });
    if (error) return { ok: false, message: '쓰기·말하기 정리에 실패했습니다. (오답은 이미 정리됨)' };
  }

  await svc.from('feedback_cleanup_log').insert({
    cutoff,
    wrong_closed: wrongRes.count ?? 0,
    writing_closed: ws.oldWriting.length,
    speaking_closed: ws.oldSpeaking.length,
    closed_by: staffId,
  });
  refresh();
  revalidatePath('/protected/teacher/reviews', 'page');
  return {
    ok: true,
    message: `오답 ${wrongRes.count ?? 0}건, 쓰기 ${ws.oldWriting.length}건, 말하기 ${ws.oldSpeaking.length}건을 정리했습니다.`,
  };
}
