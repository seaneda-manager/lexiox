import 'server-only';
import { getServiceSupabase } from '@/lib/supabase/service';
import { resolveStudentIds } from '@/lib/assignments/studentAssignmentCalendar';

export type AssignmentKind = 'hi_naesin' | 'vocab' | 'middle_naesin' | 'toefl';
export const KIND_LABEL: Record<AssignmentKind, string> = {
  hi_naesin: 'Hi-내신 지문',
  vocab: '단어 Day',
  middle_naesin: '중학내신 단원',
  toefl: 'TOEFL 시험',
};

export type AssignmentRow = {
  kind: AssignmentKind;
  id: string;
  title: string;
  assignedAt: string | null;
  dueAt: string | null;
  removable: boolean;
  note: string | null; // 제거할 수 없는 이유 등
};

export async function loadStudentAssignments(anyId: string) {
  const db = getServiceSupabase();
  const { authId, academyId } = await resolveStudentIds(anyId);
  const out: AssignmentRow[] = [];

  if (authId) {
    const { data: hi } = await db.from('hi_naesin_assignments').select('id, passage_id, assigned_at, due_at').eq('student_id', authId);
    const pids = [...new Set((hi ?? []).map((a: any) => a.passage_id as string))];
    const titles = new Map<string, string>();
    for (let i = 0; i < pids.length; i += 100) {
      const { data } = await db.from('hi_naesin_passages').select('id, title').in('id', pids.slice(i, i + 100));
      for (const p of data ?? []) titles.set(p.id, p.title);
    }
    for (const a of hi ?? []) {
      out.push({ kind: 'hi_naesin', id: a.id, title: titles.get(a.passage_id) ?? '(지문)', assignedAt: a.assigned_at, dueAt: a.due_at, removable: true, note: null });
    }

    const { data: mid } = await db.from('middle_naesin_assignments').select('id, unit_id, assigned_at, due_at').eq('student_id', authId);
    const uids = [...new Set((mid ?? []).map((a: any) => a.unit_id as string))];
    const units = new Map<string, string>();
    if (uids.length) {
      const { data } = await db.from('middle_naesin_units').select('id, publisher, lesson_number, lesson_title').in('id', uids);
      for (const u of data ?? []) units.set(u.id, [u.publisher, u.lesson_number && `${u.lesson_number}과`, u.lesson_title].filter(Boolean).join(' '));
    }
    for (const a of mid ?? []) {
      out.push({ kind: 'middle_naesin', id: a.id, title: units.get(a.unit_id) ?? '(단원)', assignedAt: a.assigned_at, dueAt: a.due_at, removable: true, note: null });
    }
  }

  if (academyId) {
    const { data: voc } = await db
      .from('student_vocab_assignments')
      .select('id, day_index, available_at, assigned_at, completed_at')
      .eq('student_id', academyId)
      .is('canceled_at', null);
    for (const v of voc ?? []) {
      out.push({
        kind: 'vocab',
        id: v.id,
        title: `단어 Day ${v.day_index}`,
        assignedAt: v.assigned_at,
        dueAt: v.available_at,
        removable: !v.completed_at,
        note: v.completed_at ? '완료한 학습은 제거할 수 없습니다' : null,
      });
    }
  }

  const ids = [authId, academyId].filter(Boolean) as string[];
  if (ids.length) {
    const { data: tests } = await db
      .from('test_assignments')
      .select('id, sections, status, score, due_date, due_at, assigned_at, completed_at, submitted_at, started_at')
      .in('student_id', ids);
    for (const t of tests ?? []) {
      const touched = !!(t.completed_at || t.submitted_at || t.started_at || t.score !== null);
      out.push({
        kind: 'toefl',
        id: t.id,
        title: `TOEFL ${(Array.isArray(t.sections) ? t.sections.join(' · ') : '') || '시험'}`,
        assignedAt: t.assigned_at,
        dueAt: t.due_date ?? t.due_at,
        removable: !touched,
        note: touched ? '응시 기록이 있어 제거할 수 없습니다' : null,
      });
    }
  }

  return { authId, academyId, rows: out.sort((a, b) => (b.assignedAt ?? '').localeCompare(a.assignedAt ?? '')) };
}
