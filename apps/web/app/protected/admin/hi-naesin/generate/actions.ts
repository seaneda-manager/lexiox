'use server';

import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import { splitEnglish } from '@/lib/hi-naesin/sentence-splitter';
import { AI_VARIANT_TYPES, passageForQuestions, type AiVariantType } from '@/lib/hi-naesin/variant-generator';
import { generateExamWriting } from '@/lib/hi-naesin/exam-writing-generator';
import { generateWritingTargets, type SentenceCandidate } from '@/lib/hi-naesin/writing-target-generator';
import { normalizeSentence } from '@/lib/hi-naesin/writingTargets';
import {
  generateDrillsFromSentencesAction,
  generateGrammarDrillsAction,
  generateSentenceAnalysisDrillsAction,
  generateSentencePairsAction,
  generateStructureDrillsAction,
  generateThoughtUnitDrillsAction,
} from '../passages/[id]/edit/sentence-actions';
import { generateVariantQuestionsAction } from '../passages/[id]/edit/variant-actions';
import { DRILL_KINDS, type DrillKey } from './kinds';
import { canEditPassage, getPrepActor, NOT_EDITABLE } from '@/lib/naesin/ownership';

/** 선생님은 자기 학원 지문만 만들 수 있다 (본사 지문은 이미 있는 것을 쓴다) */
async function mayEdit(passageId: string): Promise<boolean> {
  const actor = await getPrepActor();
  return !!actor && (await canEditPassage(actor, passageId));
}

export type JobResult = { status: 'made' | 'skipped' | 'failed'; message: string };

async function requireStaff() {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) {
    throw new Error('선생님/관리자만 사용할 수 있습니다.');
  }
}

/**
 * 지문 편집 화면의 생성 액션은 결과를 redirect URL 로 알려 준다.
 * 그대로 재사용하고, redirect 를 가로채 err 파라미터만 읽는다.
 */
async function runEditorAction(action: () => Promise<unknown>): Promise<string | null> {
  try {
    await action();
    return null;
  } catch (e) {
    const digest = (e as { digest?: unknown })?.digest;
    if (typeof digest !== 'string' || !digest.startsWith('NEXT_REDIRECT')) {
      return e instanceof Error ? e.message : String(e);
    }
    const url = digest.split(';')[2] ?? '';
    return new URLSearchParams(url.split('?')[1] ?? '').get('err');
  }
}

/** 문장 목록 + 기존 드릴에 이미 뽑혀 있던 문장 표시 */
async function loadCandidates(passageId: string, passageText: string): Promise<SentenceCandidate[]> {
  const db = getServiceSupabase();
  const [{ data: rows }, { data: drills }] = await Promise.all([
    db.from('hi_naesin_passage_sentences')
      .select('sentence_en, sentence_ko, importance')
      .eq('passage_id', passageId)
      .order('order_index'),
    db.from('hi_naesin_drills')
      .select('drill_type, payload')
      .eq('passage_id', passageId)
      .in('drill_type', ['writing', 'translation', 'identify_categorize', 'structure_svo']),
  ]);

  const candidates: SentenceCandidate[] = rows?.length
    ? rows.map((r) => ({
        en: r.sentence_en as string,
        ko: r.sentence_ko as string | null,
        marks: r.importance === 'high' ? ['중요도 high'] : [],
      }))
    : splitEnglish(passageForQuestions(passageText)).map((en) => ({ en, marks: [] }));

  const LABEL: Record<string, string> = {
    writing: '작문 드릴', translation: '해석 드릴',
    identify_categorize: '구조 분석 드릴', structure_svo: '문장구조 드릴',
  };
  const byKey = new Map(candidates.map((c) => [normalizeSentence(c.en), c]));
  for (const d of drills ?? []) {
    const p = (d.payload ?? {}) as { answerEn?: string; sentenceEn?: string; sentence?: string };
    const hit = byKey.get(normalizeSentence(p.answerEn ?? p.sentenceEn ?? p.sentence ?? ''));
    const label = LABEL[d.drill_type as string];
    if (hit && label && !hit.marks.includes(label)) hit.marks.push(label);
  }
  return candidates;
}

async function makeWritingTargets(passageId: string): Promise<JobResult> {
  const db = getServiceSupabase();
  const { count, error } = await db.from('hi_naesin_writing_targets')
    .select('id', { count: 'exact', head: true }).eq('passage_id', passageId).in('kind', ['original', 'summary']);
  if (error || count === null) {
    return { status: 'failed', message: '저장 테이블이 없습니다 (마이그레이션 20261202000001 적용 필요)' };
  }
  if (count > 0) return { status: 'skipped', message: '이미 있음' };

  const { data: passage } = await db.from('hi_naesin_passages').select('passage_text').eq('id', passageId).single();
  if (!passage) return { status: 'failed', message: '지문을 찾을 수 없습니다' };
  const text = passage.passage_text as string;
  const drafts = await generateWritingTargets(passageForQuestions(text), await loadCandidates(passageId, text));
  if (drafts.length === 0) return { status: 'failed', message: '생성 결과가 검증을 통과하지 못했습니다' };

  const { error: insertError } = await db.from('hi_naesin_writing_targets').insert(
    drafts.map((d, i) => ({
      passage_id: passageId, kind: d.kind, order_index: i, sentence_en: d.sentenceEn,
      translation_ko: d.translationKo, tags: d.tags, reason: d.reason, payload: d.payload,
    })),
  );
  return insertError
    ? { status: 'failed', message: insertError.message }
    : { status: 'made', message: `${drafts.length}문장` };
}

async function makeExamWriting(passageId: string): Promise<JobResult> {
  const db = getServiceSupabase();
  const { count, error } = await db.from('hi_naesin_writing_targets')
    .select('id', { count: 'exact', head: true }).eq('passage_id', passageId).in('kind', ['rewrite', 'cond']);
  if (error || count === null) return { status: 'failed', message: error?.message ?? '확인 실패' };
  if (count > 0) return { status: 'skipped', message: '이미 있음' };

  const { data: passage } = await db.from('hi_naesin_passages').select('passage_text').eq('id', passageId).single();
  if (!passage) return { status: 'failed', message: '지문을 찾을 수 없습니다' };
  const drafts = await generateExamWriting(passageForQuestions(passage.passage_text as string));
  if (drafts.length === 0) return { status: 'failed', message: '생성 결과가 검증을 통과하지 못했습니다' };

  const { error: insertError } = await db.from('hi_naesin_writing_targets').insert(
    drafts.map((d, i) => ({
      passage_id: passageId, kind: d.kind, order_index: 10 + i, sentence_en: d.sentenceEn,
      translation_ko: d.translationKo, tags: ['시험형'], reason: d.reason,
      payload: { parts: [], bank: [], exam: d.exam },
    })),
  );
  return insertError
    ? { status: 'failed', message: insertError.message }
    : { status: 'made', message: `${drafts.length}/2문항` };
}

const EDITOR_ACTIONS: Record<Exclude<DrillKey, 'writing_target' | 'exam_writing'>, (id: string) => Promise<void>> = {
  basic: generateDrillsFromSentencesAction,
  thought: generateThoughtUnitDrillsAction,
  grammar: generateGrammarDrillsAction,
  reference: generateStructureDrillsAction,
  analysis: generateSentenceAnalysisDrillsAction,
};

/**
 * 지문 1개 × 드릴 1종. 이미 있는 것은 건너뛴다
 * (편집 화면 액션은 기존 드릴을 지우고 다시 만들어 학생 기록까지 사라지므로 덮어쓰지 않는다).
 */
export async function generateDrillAction(passageId: string, key: DrillKey): Promise<JobResult> {
  await requireStaff();
  if (!(await mayEdit(passageId))) return { status: 'skipped', message: NOT_EDITABLE };
  if (key === 'writing_target') return makeWritingTargets(passageId);
  if (key === 'exam_writing') return makeExamWriting(passageId);

  const kind = DRILL_KINDS.find((k) => k.key === key);
  if (!kind) return { status: 'failed', message: '알 수 없는 드릴' };
  const db = getServiceSupabase();

  const { count, error } = await db.from('hi_naesin_drills')
    .select('id', { count: 'exact', head: true })
    .eq('passage_id', passageId).in('drill_type', [...kind.types]);
  if (error || count === null) return { status: 'failed', message: error?.message ?? '확인 실패' };
  if (count > 0) return { status: 'skipped', message: '이미 있음' };

  if (key === 'basic') {
    // 기본 생성은 지문 배열 변형문제도 갈아 끼우므로, 있으면 건드리지 않는다.
    const { count: ordering } = await db.from('hi_naesin_variant_questions')
      .select('id', { count: 'exact', head: true })
      .eq('passage_id', passageId).eq('question_type', 'text_ordering');
    if (ordering) return { status: 'skipped', message: '지문 배열 문제가 이미 있어 건너뜀 (지문 화면에서 생성)' };
  }

  const { count: sentences } = await db.from('hi_naesin_passage_sentences')
    .select('id', { count: 'exact', head: true }).eq('passage_id', passageId);
  if (!sentences) {
    const split = await generateSentencePairsAction(passageId);
    if ('error' in split) return { status: 'failed', message: split.error };
  }

  const failed = await runEditorAction(() => EDITOR_ACTIONS[key](passageId));
  if (failed) return { status: 'failed', message: failed };

  const { count: after } = await db.from('hi_naesin_drills')
    .select('id', { count: 'exact', head: true })
    .eq('passage_id', passageId).in('drill_type', [...kind.types]);
  return after
    ? { status: 'made', message: `${after}문항` }
    : { status: 'failed', message: '만들어진 문항이 없습니다' };
}

/** 지문 1개의 변형문제. 이미 있는 유형은 제외하고 만든다. */
export async function generateVariantsAction(passageId: string, types: AiVariantType[]): Promise<JobResult> {
  await requireStaff();
  if (!(await mayEdit(passageId))) return { status: 'skipped', message: NOT_EDITABLE };
  const db = getServiceSupabase();
  const count = async () => {
    const { data } = await db.from('hi_naesin_variant_questions').select('question_type').eq('passage_id', passageId);
    return data ?? [];
  };
  const before = await count();
  const have = new Set(before.map((q) => q.question_type as string));
  const todo = types.filter((t) => AI_VARIANT_TYPES.includes(t) && !have.has(t));
  if (todo.length === 0) return { status: 'skipped', message: '이미 있음' };

  const fd = new FormData();
  fd.set('mode', 'pick');
  todo.forEach((t) => fd.append('types', t));
  const failed = await runEditorAction(() => generateVariantQuestionsAction(passageId, fd));
  if (failed) return { status: 'failed', message: failed };

  const made = (await count()).length - before.length;
  return made > 0
    ? { status: 'made', message: `${made}/${todo.length}문항` }
    : { status: 'failed', message: '이 지문에 어울리는 문항이 만들어지지 않았습니다' };
}
