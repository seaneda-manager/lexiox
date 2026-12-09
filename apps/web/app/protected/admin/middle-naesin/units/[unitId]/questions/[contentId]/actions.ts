'use server';

// More Reading 지문별 문제 출제 — 5지선다 유형 선택 + 서술형. 결과는 지문 extra_data.readingQuestions 에 저장.
import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import {
  AI_VARIANT_TYPES,
  aiTypeLabel,
  buildTextOrderingVariant,
  generateVariantQuestions,
  type AiVariantType,
} from '@/lib/hi-naesin/variant-generator';
import { generateExamWriting } from '@/lib/hi-naesin/exam-writing-generator';
import { splitEnglish } from '@/lib/hi-naesin/sentence-splitter';
import { targetPositions } from '@/lib/hi-naesin/variantMarks';
import {
  essayFromDraft,
  mcqFromVariant,
  readQuestionSet,
  type ReadingQuestion,
  type ReadingQuestionSet,
  type ReadingQuestionStatus,
} from '@/lib/middle-naesin/readingQuestions';

async function requireStaff(): Promise<string | null> {
  const { user, profile } = await getUserAndProfile();
  if (!user) return '로그인이 필요합니다.';
  if (profile?.role !== 'admin' && profile?.role !== 'teacher') return '관리자/선생님만 사용할 수 있습니다.';
  return null;
}

export type QResult = { ok: true; message: string } | { ok: false; error: string };

async function loadPassage(unitId: string, contentId: string) {
  const supabase = await getServerSupabase();
  const { data } = await supabase
    .from('middle_naesin_contents')
    .select('id, body_text, extra_data')
    .eq('id', contentId)
    .eq('unit_id', unitId)
    .eq('content_type', 'more_reading')
    .maybeSingle();
  return { supabase, row: data };
}

async function saveSet(
  supabase: Awaited<ReturnType<typeof getServerSupabase>>,
  contentId: string,
  extra: Record<string, unknown>,
  set: ReadingQuestionSet | null,
) {
  const next = { ...extra };
  if (set && set.items.length > 0) next.readingQuestions = set;
  else delete next.readingQuestions;
  return supabase.from('middle_naesin_contents').update({ extra_data: next }).eq('id', contentId);
}

function revalidate(unitId: string, contentId: string) {
  revalidatePath(`/admin/middle-naesin/units/${unitId}/questions/${contentId}`);
  revalidatePath(`/admin/middle-naesin/units/${unitId}/drill`);
  revalidatePath(`/naesin/middle/${unitId}/drill`);
}

export async function generateReadingQuestionsAction(input: {
  unitId: string;
  contentId: string;
  mcqTypes: string[];
  essay: boolean;
}): Promise<QResult> {
  const denied = await requireStaff();
  if (denied) return { ok: false, error: denied };
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: 'ANTHROPIC_API_KEY 가 설정돼 있지 않습니다.' };

  const valid = new Set<string>(AI_VARIANT_TYPES);
  const aiTypes = input.mcqTypes.filter((t): t is AiVariantType => valid.has(t));
  const withOrdering = input.mcqTypes.includes('text_ordering');
  if (aiTypes.length === 0 && !withOrdering && !input.essay) return { ok: false, error: '출제할 유형을 하나 이상 선택하세요.' };

  const { supabase, row } = await loadPassage(input.unitId, input.contentId);
  if (!row?.body_text?.trim()) return { ok: false, error: 'More Reading 지문을 찾을 수 없습니다.' };
  const passage = row.body_text as string;

  const made: ReadingQuestion[] = [];
  const notes: string[] = [];

  const tasks: Promise<void>[] = [];
  if (aiTypes.length > 0) {
    tasks.push(
      generateVariantQuestions(passage, aiTypes).then((r) => {
        for (const g of r.generated) {
          const q = mcqFromVariant(g);
          if (q) made.push(q);
        }
        if (r.skipped.length) notes.push(`지문에 어울리지 않아 건너뜀: ${r.skipped.map((s) => `${aiTypeLabel(s.type)}(${s.reason})`).join(', ')}`);
        if (r.failed.length) notes.push(`생성 실패: ${r.failed.map(aiTypeLabel).join(', ')}`);
      }),
    );
  }
  if (input.essay) {
    tasks.push(
      generateExamWriting(passage).then((drafts) => {
        for (const d of drafts) made.push(essayFromDraft(d));
        if (drafts.length === 0) notes.push('서술형 생성 실패(지문이 짧거나 조건에 맞는 문항이 없음)');
      }),
    );
  }
  await Promise.all(tasks);

  if (withOrdering) {
    const sents = splitEnglish(passage);
    const pos = targetPositions(1, Date.now() % 997)[0];
    const to = buildTextOrderingVariant(sents, pos, Date.now() % 5);
    const q = to ? mcqFromVariant(to) : null;
    if (q) made.push(q);
    else notes.push('글의 순서: 문장이 5개 이상이어야 합니다.');
  }

  if (made.length === 0) return { ok: false, error: `생성된 문제가 없습니다. ${notes.join(' / ')}`.trim() };

  // 같은 유형은 새로 만든 것으로 교체, 나머지는 유지. 새로 만들면 다시 검수가 필요하므로 초안으로 되돌린다.
  const prev = readQuestionSet(row.extra_data);
  const madeTypes = new Set(made.map((q) => q.type));
  const kept = (prev?.items ?? []).filter((q) => !madeTypes.has(q.type));
  const set: ReadingQuestionSet = { status: 'draft', generatedAt: new Date().toISOString(), items: [...kept, ...made] };

  const { error } = await saveSet(supabase, input.contentId, (row.extra_data as Record<string, unknown>) ?? {}, set);
  if (error) return { ok: false, error: error.message };
  revalidate(input.unitId, input.contentId);
  return { ok: true, message: `${made.length}문제를 초안으로 저장했습니다.${notes.length ? ' ' + notes.join(' / ') : ''}` };
}

export async function setReadingQuestionsStatusAction(input: {
  unitId: string;
  contentId: string;
  status: ReadingQuestionStatus;
}): Promise<QResult> {
  const denied = await requireStaff();
  if (denied) return { ok: false, error: denied };
  const { supabase, row } = await loadPassage(input.unitId, input.contentId);
  const prev = readQuestionSet(row?.extra_data);
  if (!row || !prev) return { ok: false, error: '문제가 없습니다.' };
  const { error } = await saveSet(supabase, input.contentId, row.extra_data as Record<string, unknown>, { ...prev, status: input.status });
  if (error) return { ok: false, error: error.message };
  revalidate(input.unitId, input.contentId);
  return { ok: true, message: input.status === 'final' ? '확정했습니다. 학생 드릴에 보입니다.' : '초안으로 되돌렸습니다.' };
}

export async function deleteReadingQuestionAction(input: {
  unitId: string;
  contentId: string;
  questionId: string | 'all';
}): Promise<QResult> {
  const denied = await requireStaff();
  if (denied) return { ok: false, error: denied };
  const { supabase, row } = await loadPassage(input.unitId, input.contentId);
  const prev = readQuestionSet(row?.extra_data);
  if (!row || !prev) return { ok: false, error: '문제가 없습니다.' };
  const items = input.questionId === 'all' ? [] : prev.items.filter((q) => q.id !== input.questionId);
  const { error } = await saveSet(supabase, input.contentId, row.extra_data as Record<string, unknown>, { ...prev, items });
  if (error) return { ok: false, error: error.message };
  revalidate(input.unitId, input.contentId);
  return { ok: true, message: '삭제했습니다.' };
}
