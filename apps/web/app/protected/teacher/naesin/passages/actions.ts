'use server';

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { canEditPassage, getPrepActor, NOT_EDITABLE } from '@/lib/naesin/ownership';

const SOURCES = ['mock_exam', 'textbook', 'external_book'];
const GRADES = ['M1', 'M2', 'M3', 'H1', 'H2', 'H3'];
type R = { ok: boolean; error?: string; id?: string };

const str = (fd: FormData, k: string) => (fd.get(k) as string | null)?.trim() ?? '';
const num = (fd: FormData, k: string) => {
  const v = str(fd, k);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function fields(fd: FormData) {
  return {
    source_type: str(fd, 'source_type'),
    grade: str(fd, 'grade'),
    exam_year: num(fd, 'exam_year'),
    exam_month: num(fd, 'exam_month'),
    question_number: num(fd, 'question_number'),
    school_name: str(fd, 'school_name') || null,
    textbook_name: str(fd, 'textbook_name') || null,
    unit_label: str(fd, 'unit_label') || null,
    book_name: str(fd, 'book_name') || null,
    book_unit: str(fd, 'book_unit') || null,
    title: str(fd, 'title') || null,
    passage_text: str(fd, 'passage_text'),
    translation_ko: str(fd, 'translation_ko') || null,
  };
}

function check(f: ReturnType<typeof fields>): string | null {
  if (!SOURCES.includes(f.source_type)) return '출처 종류를 선택해 주세요.';
  if (!GRADES.includes(f.grade)) return '학년을 선택해 주세요.';
  if (!f.passage_text) return '지문을 입력해 주세요.';
  return null;
}

/** 우리 학원 지문으로 등록한다 (본사 계정이 만들면 본사 지문) */
export async function createPassageAction(fd: FormData): Promise<R> {
  const actor = await getPrepActor();
  if (!actor) return { ok: false, error: '권한이 없습니다.' };
  if (!actor.isHq && !actor.orgId) return { ok: false, error: '소속 학원 정보가 없어 지문을 만들 수 없습니다. 본사에 문의해 주세요.' };
  const f = fields(fd);
  const bad = check(f);
  if (bad) return { ok: false, error: bad };
  const { data, error } = await getServiceSupabase()
    .from('hi_naesin_passages')
    .insert({ ...f, word_count: f.passage_text.split(/\s+/).filter(Boolean).length, topic_tags: [], is_published: false, created_by: actor.userId, organization_id: actor.isHq ? null : actor.orgId })
    .select('id')
    .single();
  if (error) return { ok: false, error: `저장 실패: ${error.message}` };
  revalidatePath('/teacher/naesin/passages');
  return { ok: true, id: data.id };
}

export async function updatePassageAction(id: string, fd: FormData): Promise<R> {
  const actor = await getPrepActor();
  if (!actor || !(await canEditPassage(actor, id))) return { ok: false, error: NOT_EDITABLE };
  const f = fields(fd);
  const bad = check(f);
  if (bad) return { ok: false, error: bad };
  const db = getServiceSupabase();
  const { data: cur } = await db.from('hi_naesin_passages').select('passage_text').eq('id', id).maybeSingle();
  if (cur && cur.passage_text !== f.passage_text) {
    // 지문이 바뀌면 이미 만든 문장·drill이 어긋난다
    const { count } = await db.from('hi_naesin_drills').select('id', { count: 'exact', head: true }).eq('passage_id', id);
    if (count) return { ok: false, error: `이미 drill ${count}건이 만들어져 지문 본문은 바꿀 수 없습니다. 오타 정도라면 본사에 문의하거나 새 지문으로 등록해 주세요.` };
  }
  const { error } = await db.from('hi_naesin_passages').update({ ...f, word_count: f.passage_text.split(/\s+/).filter(Boolean).length }).eq('id', id);
  if (error) return { ok: false, error: `저장 실패: ${error.message}` };
  revalidatePath('/teacher/naesin/passages');
  return { ok: true, id };
}

export async function setPassagePublishedAction(id: string, publish: boolean): Promise<R> {
  const actor = await getPrepActor();
  if (!actor || !(await canEditPassage(actor, id))) return { ok: false, error: NOT_EDITABLE };
  const { error } = await getServiceSupabase().from('hi_naesin_passages').update({ is_published: publish }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/teacher/naesin/passages');
  return { ok: true, id };
}

export async function usageAction(id: string): Promise<{ sessions: number; assignments: number; drills: number }> {
  const db = getServiceSupabase();
  const count = async (t: string) => (await db.from(t).select('id', { count: 'exact', head: true }).eq('passage_id', id)).count ?? 0;
  const [sessions, assignments, drills] = await Promise.all([count('hi_naesin_sessions'), count('hi_naesin_assignments'), count('hi_naesin_drills')]);
  return { sessions, assignments, drills };
}

/** 학생이 풀었거나 배정된 지문은 지우지 않는다 */
export async function deletePassageAction(id: string): Promise<R> {
  const actor = await getPrepActor();
  if (!actor || !(await canEditPassage(actor, id))) return { ok: false, error: NOT_EDITABLE };
  const u = await usageAction(id);
  if (u.sessions || u.assignments) return { ok: false, error: `학생 기록이 있어 삭제할 수 없습니다 (풀이 ${u.sessions}건, 배정 ${u.assignments}건). 비공개로 돌려 주세요.` };
  const { error } = await getServiceSupabase().from('hi_naesin_passages').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/teacher/naesin/passages');
  return { ok: true };
}
