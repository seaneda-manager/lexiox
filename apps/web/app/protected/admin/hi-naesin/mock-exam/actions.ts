'use server';

import { getServerSupabase } from '@/lib/supabase/server';
import { getServiceSupabase } from '@/lib/supabase/service';
import { splitEnglish } from '@/lib/hi-naesin/sentence-splitter';
import {
  AI_VARIANT_TYPES,
  buildTextOrderingVariant,
  generateVariantQuestions,
  passageForQuestions,
  type AiVariantType,
  type GeneratedVariant,
} from '@/lib/hi-naesin/variant-generator';
import { generateExamWriting } from '@/lib/hi-naesin/exam-writing-generator';
import { kindSpec, kindsForVariant, type KindKey } from '@/lib/hi-naesin/mockExam/catalog';
import { expandSlots } from '@/lib/hi-naesin/mockExam/format';
import { getFormat } from '@/lib/hi-naesin/mockExam/formatStore';
import { planBlueprint, type PlanPassage, type PlanRow } from '@/lib/hi-naesin/mockExam/blueprint';
import {
  blankCount,
  itemFromVariant,
  itemFromWriting,
  toExamQuestion,
  type MockItem,
  type VariantRow,
  type WritingRow,
} from '@/lib/hi-naesin/mockExam/items';
import { buildInsertion } from '@/lib/hi-naesin/mockExam/made';
import { generateFirstLetter, generateTitle } from '@/lib/hi-naesin/mockExam/generators';
import { requireStaff } from '@/lib/hi-naesin/mockExam/staff';
import { reviewMockItem } from '@/lib/hi-naesin/mockExam/review';
import { reviewHash, type ItemReview } from '@/lib/hi-naesin/mockExam/reviewCore';

const VARIANT_SELECT = 'id, question_type, payload, explanation, is_published, hi_naesin_variant_choices(order_index, text, is_correct)';

type VariantDbRow = Omit<VariantRow, 'choices'> & {
  is_published: boolean;
  hi_naesin_variant_choices: VariantRow['choices'];
};
const toVariantRow = (r: VariantDbRow): VariantRow => ({ ...r, choices: r.hi_naesin_variant_choices ?? [] });

// ── 1. 설계표 ─────────────────────────────────────────────
export async function planAction(
  formatId: string,
  passageIds: string[],
  seed: number,
): Promise<{ rows?: PlanRow[]; pool?: Record<string, PlanPassage['pool']>; error?: string }> {
  await requireStaff();
  const format = await getFormat(formatId);
  if (!format) return { error: '형식을 찾을 수 없습니다.' };
  if (passageIds.length === 0) return { error: '범위에서 지문을 고르세요.' };

  const db = getServiceSupabase();
  const [{ data: passages, error }, { data: variants }, { data: writings }] = await Promise.all([
    db.from('hi_naesin_passages').select('id, title, passage_text').in('id', passageIds),
    db.from('hi_naesin_variant_questions').select('passage_id, question_type').in('passage_id', passageIds),
    db.from('hi_naesin_writing_targets').select('passage_id, kind, payload').in('passage_id', passageIds).in('kind', ['rewrite', 'cond']),
  ]);
  if (error) return { error: error.message };

  const pool: Record<string, PlanPassage['pool']> = {};
  const add = (pid: string, kind: KindKey) => {
    pool[pid] ??= {};
    pool[pid][kind] = (pool[pid][kind] ?? 0) + 1;
  };
  for (const v of variants ?? []) for (const k of kindsForVariant(v.question_type as string)) add(v.passage_id as string, k);
  for (const w of writings ?? []) {
    const blanks = blankCount(w as Pick<WritingRow, "payload">);
    if (w.kind === 'rewrite') add(w.passage_id as string, 'rewrite');
    else if (blanks === 1) add(w.passage_id as string, 'cond1');
    else if (blanks === 2) add(w.passage_id as string, 'cond2');
  }

  const planPassages: PlanPassage[] = (passages ?? []).map((p) => ({
    id: p.id as string,
    label: (p.title as string) ?? '',
    sentenceCount: splitEnglish(passageForQuestions((p.passage_text as string) ?? '')).length,
    pool: pool[p.id as string] ?? {},
  }));
  // 범위에서 고른 순서를 지킨다
  planPassages.sort((a, b) => passageIds.indexOf(a.id) - passageIds.indexOf(b.id));

  const rows = planBlueprint(expandSlots(format.rows), planPassages, { onePassagePerQuestion: format.onePassagePerQuestion, seed });
  return { rows, pool };
}

// ── 2. 문항 하나 채우기 ──────────────────────────────────
type SlotInput = { number: number; label: string; kind: KindKey; points: number; passageId: string };

const shuffle = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5);

export async function fillSlotAction(
  slot: SlotInput,
  usedIds: string[],
  position: number,
  allowNew = true,
): Promise<{ item?: MockItem; made?: boolean; error?: string }> {
  await requireStaff();
  const db = getServiceSupabase();
  const spec = kindSpec(slot.kind);
  const used = new Set(usedIds);

  // 2-1. 이미 만든 변형문제
  if (spec.variantTypes?.length) {
    const { data } = await db.from('hi_naesin_variant_questions').select(VARIANT_SELECT)
      .eq('passage_id', slot.passageId).in('question_type', [...spec.variantTypes]);
    const rows = ((data ?? []) as unknown as VariantDbRow[]).filter((r) => !used.has(r.id));
    // 공개된 것 먼저, 같은 무리 안에서는 무작위
    const ordered = [...shuffle(rows.filter((r) => r.is_published)), ...shuffle(rows.filter((r) => !r.is_published))];
    for (const r of ordered) {
      const item = itemFromVariant(toVariantRow(r), slot);
      if (item) return { item };
    }
  }

  // 2-2. 이미 만든 시험형 서술형
  if (spec.writing) {
    const want = spec.writing;
    const { data } = await db.from('hi_naesin_writing_targets')
      .select('id, kind, sentence_en, translation_ko, reason, payload, is_published')
      .eq('passage_id', slot.passageId).eq('kind', want.kind);
    const rows = ((data ?? []) as Array<WritingRow & { is_published: boolean }>)
      .filter((r) => !used.has(r.id) && (want.kind === 'rewrite' || blankCount(r) === want.blanks));
    for (const r of [...shuffle(rows.filter((x) => x.is_published)), ...shuffle(rows.filter((x) => !x.is_published))]) {
      const item = itemFromWriting(r, slot);
      if (item) return { item };
    }
  }

  if (!allowNew) return { error: '이 지문에 쓸 수 있는 기존 문항이 없습니다.' };

  // 2-3. 새로 만들기
  const { data: passage } = await db.from('hi_naesin_passages').select('passage_text').eq('id', slot.passageId).single();
  if (!passage?.passage_text) return { error: '지문을 찾을 수 없습니다.' };
  const text = passageForQuestions(passage.passage_text as string);
  const sentences = splitEnglish(text);
  const base = { ...slot, source: { table: 'made' as const }, stem: spec.stem, movable: false };

  try {
    switch (spec.make) {
      case 'variant': {
        const type = spec.variantTypes?.find((t): t is AiVariantType => (AI_VARIANT_TYPES as readonly string[]).includes(t));
        if (!type) return { error: '이 유형은 자동으로 만들 수 없습니다.' };
        const { generated, skipped } = await generateVariantQuestions(text, [type], Date.now() % 1000);
        if (!generated[0]) return { error: skipped[0] ? `이 지문에 어울리지 않음: ${skipped[0].reason}` : '생성 결과가 검증을 통과하지 못했습니다.' };
        const id = await saveVariant(slot.passageId, generated[0]);
        const item = itemFromVariant(
          { id: id ?? '', question_type: generated[0].questionType, payload: generated[0].payload, explanation: generated[0].explanation,
            choices: generated[0].choices.map((c, i) => ({ order_index: i + 1, text: c.text, is_correct: c.isCorrect })) },
          slot,
        );
        if (!item) return { error: '생성한 문항을 시험 형식으로 바꾸지 못했습니다.' };
        return { item: id ? item : { ...item, source: { table: 'made' } }, made: true };
      }
      case 'ordering': {
        const v = buildTextOrderingVariant(sentences, position, Date.now() % 5);
        if (!v) return { error: '문장이 적어 순서 문제를 만들 수 없습니다.' };
        const item = itemFromVariant(
          { id: '', question_type: v.questionType, payload: v.payload, explanation: v.explanation,
            choices: v.choices.map((c, i) => ({ order_index: i + 1, text: c.text, is_correct: c.isCorrect })) },
          slot,
        );
        return item ? { item: { ...item, source: { table: 'made' }, explanation: '연결어·지시어로 앞뒤 단락을 이어 보세요.' }, made: true } : { error: '순서 문제 변환 실패' };
      }
      case 'insertion': {
        const r = buildInsertion(sentences, position, Date.now() % 97);
        if (!r) return { error: '문장이 적어 삽입 문제를 만들 수 없습니다.' };
        return {
          item: { ...base, body: r.body, given: r.given, options: [0, 1, 2, 3, 4].map(() => ({ text: '' })), correct: r.correct, explanation: r.explanation },
          made: true,
        };
      }
      case 'title': {
        const r = await generateTitle(text, position);
        if (!r) return { error: '제목 문제 생성 실패' };
        return {
          item: { ...base, movable: true, body: text, options: r.texts.map((t, i) => ({ text: t, note: r.notes[i] })), correct: r.correct, explanation: r.explanation },
          made: true,
        };
      }
      case 'first_letter': {
        const r = await generateFirstLetter(text);
        if (!r) return { error: '첫 철자 문제 생성 실패' };
        return { item: { ...base, body: r.body, options: null, correct: null, answerText: r.answer, explanation: r.explanation }, made: true };
      }
      case 'writing': {
        const want = spec.writing!;
        // 필요한 종류(조건영작은 빈칸 수까지)만 만들고, 쓰는 것 하나만 풀에 저장한다
        const [draft] = await generateExamWriting(text, { kind: want.kind, blanks: want.kind === 'cond' ? want.blanks : undefined });
        if (!draft) {
          return { error: `${spec.label}: 검증을 통과한 문항이 만들어지지 않았습니다. 다시 시도하거나 다른 지문을 골라 보세요.` };
        }
        const { data: inserted, error } = await db.from('hi_naesin_writing_targets').insert({
          passage_id: slot.passageId, kind: draft.kind, order_index: 10, sentence_en: draft.sentenceEn,
          translation_ko: draft.translationKo, tags: ['시험형'], reason: draft.reason,
          payload: { parts: [], bank: [], exam: draft.exam },
        }).select('id, kind, sentence_en, translation_ko, reason, payload').single();
        if (error || !inserted) return { error: error?.message ?? '저장 실패' };
        const item = itemFromWriting(inserted as WritingRow, slot);
        return item ? { item, made: true } : { error: '생성한 서술형을 시험 형식으로 바꾸지 못했습니다.' };
      }
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : '생성 실패' };
  }
  return { error: '알 수 없는 유형' };
}

/** 새로 만든 변형문제는 비공개 초안으로 풀에 남겨 다른 곳에서도 쓴다. 실패하면 null. */
async function saveVariant(passageId: string, g: GeneratedVariant): Promise<string | null> {
  const db = getServiceSupabase();
  const { data: last } = await db.from('hi_naesin_variant_questions').select('order_index')
    .eq('passage_id', passageId).order('order_index', { ascending: false }).limit(1);
  const { data: q, error } = await db.from('hi_naesin_variant_questions').insert({
    passage_id: passageId, question_type: g.questionType, order_index: (last?.[0]?.order_index ?? -1) + 1,
    payload: g.payload, explanation: g.explanation || null, is_published: false,
  }).select('id').single();
  if (error || !q) return null;
  const { error: cErr } = await db.from('hi_naesin_variant_choices').insert(
    g.choices.map((c, i) => ({ question_id: q.id, order_index: i + 1, text: c.text, is_correct: c.isCorrect })),
  );
  if (cErr) {
    await db.from('hi_naesin_variant_questions').delete().eq('id', q.id);
    return null;
  }
  return q.id as string;
}

// ── 감수 ──────────────────────────────────────────────
/**
 * 문항 하나를 감수한다. 풀 문항(수정 안 한 것)은 결과를 payload.review 에 남기고,
 * 내용이 같으면 다음에 다시 감수하지 않는다.
 */
export async function reviewItemAction(item: MockItem, force = false): Promise<{ review?: ItemReview; cached?: boolean; error?: string }> {
  await requireStaff();
  const db = getServiceSupabase();
  const hash = reviewHash(item);
  const table = !item.edited && item.source.id
    ? item.source.table === 'variant' ? 'hi_naesin_variant_questions' : item.source.table === 'writing' ? 'hi_naesin_writing_targets' : null
    : null;

  let payload: Record<string, unknown> | null = null;
  if (table) {
    const { data } = await db.from(table).select('payload').eq('id', item.source.id!).maybeSingle();
    payload = (data?.payload as Record<string, unknown> | null) ?? {};
    const cached = payload.review as ItemReview | undefined;
    if (!force && cached?.hash === hash) return { review: cached, cached: true };
  }

  const { data: passage } = await db.from('hi_naesin_passages').select('passage_text').eq('id', item.passageId).maybeSingle();
  const original = passageForQuestions((passage?.passage_text as string | undefined) ?? '') || item.body;
  const review = await reviewMockItem(item, original);
  if (!review) return { error: '감수 응답을 받지 못했습니다. 다시 시도해 보세요.' };

  if (table && payload) {
    await db.from(table).update({ payload: { ...payload, review } }).eq('id', item.source.id!);
  }
  return { review };
}

// ── 3. 저장 ──────────────────────────────────────────────
export async function saveMockExamAction(input: {
  title: string; school: string; grade: string; examYear: number; examMonth: number; items: MockItem[];
}): Promise<{ id?: string; error?: string }> {
  await requireStaff();
  if (input.items.length === 0) return { error: '문항이 없습니다.' };
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: '로그인이 필요합니다.' };

  const questions = [...input.items].sort((a, b) => a.number - b.number).map(toExamQuestion);
  const { data, error } = await supabase.from('generated_exams').insert({
    created_by: user.id,
    title: input.title.trim() || null,
    school: input.school,
    grade: input.grade,
    exam_year: input.examYear,
    exam_month: input.examMonth,
    questions,
  }).select('id').single();
  if (error) return { error: error.message };
  return { id: data.id as string };
}
