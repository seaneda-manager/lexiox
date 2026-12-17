'use server';

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { getStaffId } from '@/lib/diagnosis/auth';
import { ACTIONS, CORRECTED, type LogItem } from '@/lib/teacher/oneOnOne';

type Result = { ok: boolean; message: string };
const TIME = /^\d{2}:\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

export async function saveClassTimesAction(
  academyStudentId: string,
  slots: { weekday: number; start: string; end: string }[],
): Promise<Result> {
  if (!(await getStaffId())) return { ok: false, message: '권한이 없습니다.' };
  if (!UUID.test(academyStudentId)) return { ok: false, message: '학생 정보가 올바르지 않습니다.' };
  for (const s of slots) {
    if (!(s.weekday >= 0 && s.weekday <= 6) || !TIME.test(s.start) || !TIME.test(s.end) || s.end <= s.start)
      return { ok: false, message: '요일과 시간을 확인해 주세요. (끝나는 시간이 시작보다 늦어야 합니다)' };
  }
  const svc = getServiceSupabase();
  const del = await svc.from('student_class_times').delete().eq('student_id', academyStudentId);
  if (del.error) return { ok: false, message: '수업 시간 표가 아직 없습니다. 마이그레이션을 적용해 주세요.' };
  if (slots.length) {
    const { error } = await svc.from('student_class_times').insert(
      slots.map((s) => ({ student_id: academyStudentId, weekday: s.weekday, start_time: s.start, end_time: s.end })),
    );
    if (error) return { ok: false, message: error.message };
  }
  revalidatePath('/protected/teacher/students', 'layout');
  return { ok: true, message: '수업 시간을 저장했습니다.' };
}

export async function saveOneOnOneLogAction(
  studentId: string,
  logDate: string,
  items: LogItem[],
  memo: string,
): Promise<Result> {
  const staffId = await getStaffId();
  if (!staffId) return { ok: false, message: '권한이 없습니다.' };
  if (!UUID.test(studentId) || !DATE.test(logDate)) return { ok: false, message: '학생 또는 날짜가 올바르지 않습니다.' };

  const clean: LogItem[] = items
    .filter((i) => i.title.trim())
    .slice(0, 30)
    .map((i) => ({
      title: i.title.trim().slice(0, 120),
      corrected: CORRECTED.some((c) => c.value === i.corrected) ? i.corrected : null,
      actions: i.actions.filter((a) => (ACTIONS as readonly string[]).includes(a) || a.startsWith('기타:')).slice(0, 10),
      note: (i.note ?? '').slice(0, 500),
    }));
  if (!clean.length && !memo.trim()) return { ok: false, message: '기록할 내용이 없습니다.' };

  const { error } = await getServiceSupabase()
    .from('student_one_on_one_logs')
    .upsert(
      { student_id: studentId, log_date: logDate, teacher_id: staffId, items: clean, memo: memo.trim().slice(0, 2000) || null, updated_at: new Date().toISOString() },
      { onConflict: 'student_id,log_date' },
    );
  if (error) return { ok: false, message: '로그 표가 아직 없습니다. 마이그레이션을 적용해 주세요.' };
  revalidatePath('/protected/teacher/students', 'layout');
  return { ok: true, message: '1:1 로그를 저장했습니다.' };
}
