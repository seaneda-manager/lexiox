'use server';

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { getStaffId } from '@/lib/diagnosis/auth';
import { loadStudentAssignments, KIND_LABEL, type AssignmentKind } from '@/lib/teacher/assignments';

type Result = { ok: boolean; message: string };
const UUID = /^[0-9a-f-]{36}$/i;
const TABLE: Record<AssignmentKind, string> = {
  hi_naesin: 'hi_naesin_assignments',
  vocab: 'student_vocab_assignments',
  middle_naesin: 'middle_naesin_assignments',
  toefl: 'test_assignments',
};

/** 학생 계정에서 지난 배정을 제거한다. 제거 전 내용은 assignment_removal_log 에 남기고, 풀이 기록은 건드리지 않는다. */
export async function removeAssignmentsAction(
  studentAnyId: string,
  picks: { kind: AssignmentKind; id: string }[],
  reason: string,
): Promise<Result> {
  const staffId = await getStaffId();
  if (!staffId) return { ok: false, message: '권한이 없습니다.' };
  if (!UUID.test(studentAnyId)) return { ok: false, message: '학생 정보가 올바르지 않습니다.' };
  const wanted = picks.filter((p) => p.kind in TABLE && UUID.test(p.id)).slice(0, 500);
  if (!wanted.length) return { ok: false, message: '제거할 배정을 선택해 주세요.' };

  // 이 학생의 배정이고 제거 가능한 것만 (화면 값은 믿지 않고 다시 조회)
  const current = await loadStudentAssignments(studentAnyId);
  const okIds = new Set(current.rows.filter((r) => r.removable).map((r) => `${r.kind}:${r.id}`));
  const valid = wanted.filter((p) => okIds.has(`${p.kind}:${p.id}`));
  if (!valid.length) return { ok: false, message: '제거할 수 있는 배정이 없습니다. 새로고침해 주세요.' };

  const db = getServiceSupabase();
  const studentId = current.authId ?? current.academyId!;
  const parts: string[] = [];

  for (const kind of Object.keys(TABLE) as AssignmentKind[]) {
    const ids = valid.filter((p) => p.kind === kind).map((p) => p.id);
    if (!ids.length) continue;
    const { data: snapshot, error: selErr } = await db.from(TABLE[kind]).select('*').in('id', ids);
    if (selErr) return { ok: false, message: '배정을 읽지 못했습니다.' };

    // 기록을 먼저 남기고, 남기지 못하면 제거하지 않는다
    const { error: logErr } = await db.from('assignment_removal_log').insert({
      student_id: studentId,
      kind,
      rows: snapshot ?? [],
      reason: reason.trim().slice(0, 200) || null,
      removed_by: staffId,
    });
    if (logErr) return { ok: false, message: '제거 기록 표가 아직 없습니다. 마이그레이션을 적용해 주세요.' };

    // 단어 배정은 다른 화면이 canceled_at 으로 걸러내는 방식을 쓰므로 같은 방식으로 취소한다
    const res =
      kind === 'vocab'
        ? await db.from(TABLE[kind]).update({ canceled_at: new Date().toISOString(), canceled_reason: reason.trim().slice(0, 200) || '선생님이 제거' }).in('id', ids)
        : await db.from(TABLE[kind]).delete().in('id', ids);
    if (res.error) return { ok: false, message: `${KIND_LABEL[kind]} 제거에 실패했습니다.` };
    parts.push(`${KIND_LABEL[kind]} ${ids.length}건`);
  }

  revalidatePath('/protected/teacher/students', 'layout');
  return { ok: true, message: `${parts.join(', ')}을 제거했습니다.` };
}
