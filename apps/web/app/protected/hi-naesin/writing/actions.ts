'use server';

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { gradeTranslation, gradeWriting } from '@/lib/hi-naesin/translation-grader';
import {
  LEVELS, PASS_SCORE, levelBank, missingWords, normalizeSentence, type WritingLevel,
} from '@/lib/hi-naesin/writingTargets';
import { conditionProblems, fillFrame, isExamKind } from '@/lib/hi-naesin/examWriting';
import { loadVisibleTargets, type AttemptRecord, type TargetRecord } from './data';

type Fail = { error: string };

async function open(targetId: string): Promise<
  Fail | { userId: string; target: TargetRecord; attempt: AttemptRecord | null }
> {
  const visible = await loadVisibleTargets();
  if ('error' in visible) return visible;
  const target = visible.targets.find((t) => t.id === targetId);
  if (!target) return { error: '볼 수 없는 문장입니다.' };
  const { data } = await getServiceSupabase()
    .from('hi_naesin_writing_attempts').select('*')
    .eq('target_id', targetId).eq('student_id', visible.userId).maybeSingle();
  return { userId: visible.userId, target, attempt: data as AttemptRecord | null };
}

async function save(targetId: string, userId: string, patch: Partial<AttemptRecord>): Promise<string | null> {
  const { error } = await getServiceSupabase()
    .from('hi_naesin_writing_attempts')
    .upsert(
      { ...patch, target_id: targetId, student_id: userId, updated_at: new Date().toISOString() },
      { onConflict: 'target_id,student_id' },
    );
  if (error) return error.message;
  revalidatePath('/hi-naesin/writing');
  return null;
}

/** 1단계: 해석 */
export async function submitTranslationAction(targetId: string, text: string) {
  const answer = text.trim().slice(0, 1000);
  if (!answer) return { error: '해석을 써 주세요.' };
  const ctx = await open(targetId);
  if ('error' in ctx) return ctx;
  if (ctx.attempt?.translation) return { error: '이미 제출했습니다. 새로고침해 주세요.' };

  const grade = await gradeTranslation(ctx.target.sentence_en, ctx.target.translation_ko, answer);
  if (!grade) return { error: '채점에 실패했습니다. 다시 제출해 주세요.' };
  const failed = await save(targetId, ctx.userId, {
    translation: answer, translation_score: grade.scorePct, translation_feedback: grade.feedbackText,
  });
  if (failed) return { error: failed };
  return { score: grade.scorePct, feedback: grade.feedbackText, modelKo: ctx.target.translation_ko };
}

/** 2단계: 부분별 해설 고르기 (첫 선택만 기록) */
export async function choosePartAction(targetId: string, partIndex: number, choice: number) {
  const ctx = await open(targetId);
  if ('error' in ctx) return ctx;
  const parts = ctx.target.payload.parts;
  const part = parts[partIndex];
  if (!part || !Number.isInteger(choice) || choice < 0 || choice >= part.options.length) return { error: '잘못된 선택입니다.' };
  if (!ctx.attempt?.translation) return { error: '해석을 먼저 제출해 주세요.' };

  const answers = parts.map((_, i) => ctx.attempt?.part_answers?.[i] ?? null);
  if (answers[partIndex] === null) {
    answers[partIndex] = choice;
    const failed = await save(targetId, ctx.userId, { part_answers: answers });
    if (failed) return { error: failed };
  }
  return { chosen: answers[partIndex] as number, correct: part.correct };
}

/** 3단계: 영작 (난이도 하/중/상) */
export async function submitCompositionAction(targetId: string, text: string, level: WritingLevel) {
  const answer = text.trim().slice(0, 1000);
  if (!answer) return { error: '영어 문장을 써 주세요.' };
  const ctx = await open(targetId);
  if ('error' in ctx) return ctx;
  const { target, attempt } = ctx;
  if (isExamKind(target.kind)) return { error: '이 문항은 시험형 서답입니다.' };
  if (target.payload.parts.some((_, i) => (attempt?.part_answers?.[i] ?? null) === null)) {
    return { error: '부분별 해설을 먼저 모두 골라 주세요.' };
  }
  if (attempt?.composition) return { error: '이미 제출했습니다. 새로고침해 주세요.' };

  if (!LEVELS.includes(level) || !levelBank(target.payload, target.sentence_en, level, target.id)) {
    return { error: '이 문장에서는 고를 수 없는 난이도입니다.' };
  }

  const exact = normalizeSentence(answer) === normalizeSentence(target.sentence_en);
  const grade = exact
    ? { scorePct: 100, feedbackText: '원문과 일치합니다.' }
    : await gradeWriting(target.translation_ko, target.sentence_en, answer);
  if (!grade) return { error: '채점에 실패했습니다. 다시 제출해 주세요.' };

  // 주어진 단어를 모두 맞는 형태로 쓰지 않으면 뜻이 맞아도 통과시키지 않는다.
  const missing = exact ? [] : missingWords(answer, target.sentence_en);
  const score = missing.length ? Math.min(grade.scorePct, PASS_SCORE - 1) : grade.scorePct;
  const feedback = missing.length
    ? `빠졌거나 형태가 다른 단어: ${missing.join(', ')}. ${grade.feedbackText}`
    : grade.feedbackText;

  const passed = attempt?.passed_level ?? null;
  const higher = score >= PASS_SCORE && (!passed || LEVELS.indexOf(level) > LEVELS.indexOf(passed));
  const failed = await save(targetId, ctx.userId, {
    composition: answer, composition_score: score, composition_feedback: feedback,
    composition_level: level, passed_level: higher ? level : passed,
    completed_at: new Date().toISOString(),
  });
  if (failed) return { error: failed };
  return { score, feedback, modelEn: target.sentence_en };
}

/** 5단계 흐름의 마지막: 힌트 없이 한글 해석만 보고 전체 문장 영작 (청크 정보가 있는 문장 전용) */
export async function submitFreeCompositionAction(targetId: string, text: string) {
  const answer = text.trim().slice(0, 1000);
  if (!answer) return { error: '영어 문장을 써 주세요.' };
  const ctx = await open(targetId);
  if ('error' in ctx) return ctx;
  const { target, attempt } = ctx;
  if (isExamKind(target.kind) || !target.payload.chunks) return { error: '이 문장은 5단계 연습이 아닙니다.' };
  if (!attempt?.translation) return { error: '해석을 먼저 제출해 주세요.' };
  if (attempt.composition) return { error: '이미 제출했습니다. 새로고침해 주세요.' };

  const exact = normalizeSentence(answer) === normalizeSentence(target.sentence_en);
  const grade = exact
    ? { scorePct: 100, feedbackText: '원문과 일치합니다.' }
    : await gradeWriting(target.translation_ko, target.sentence_en, answer);
  if (!grade) return { error: '채점에 실패했습니다. 다시 제출해 주세요.' };

  // 난이도(하/중/상)는 제시어가 있는 영작용이므로 여기서는 기록하지 않는다.
  const failed = await save(targetId, ctx.userId, {
    composition: answer, composition_score: grade.scorePct, composition_feedback: grade.feedbackText,
    composition_level: null, completed_at: new Date().toISOString(),
  });
  if (failed) return { error: failed };
  return { score: grade.scorePct, feedback: grade.feedbackText, modelEn: target.sentence_en };
}

/** 시험형 서답: 빈칸별 답안 → 조건 검사 + 채점 */
export async function submitExamWritingAction(targetId: string, answers: Record<string, string>) {
  const ctx = await open(targetId);
  if ('error' in ctx) return ctx;
  const { target, attempt } = ctx;
  const exam = target.payload.exam;
  if (!isExamKind(target.kind) || !exam) return { error: '시험형 서답이 아닙니다.' };
  if (attempt?.composition) return { error: '이미 제출했습니다. 새로고침해 주세요.' };

  const given = exam.blanks.map((b) => ({ label: b.label, text: String(answers?.[b.label] ?? '').trim().slice(0, 500) }));
  if (given.some((g) => !g.text)) return { error: '모든 빈칸을 채워 주세요.' };

  const problems = exam.blanks.flatMap((b, i) => conditionProblems(target.kind as 'rewrite' | 'cond', b, given[i].text));
  const exact = exam.blanks.every((b, i) => normalizeSentence(b.answer) === normalizeSentence(given[i].text));
  const grade = exact
    ? { scorePct: 100, feedbackText: '모범 답안과 일치합니다.' }
    : await gradeWriting(target.translation_ko, target.sentence_en, fillFrame(exam.frame, given));
  if (!grade) return { error: '채점에 실패했습니다. 다시 제출해 주세요.' };

  // 조건을 어기면 뜻이 맞아도 통과시키지 않는다.
  const score = problems.length ? Math.min(grade.scorePct, PASS_SCORE - 1) : grade.scorePct;
  const feedback = problems.length ? `조건 미충족 — ${problems.join(' / ')}. ${grade.feedbackText}` : grade.feedbackText;
  const failed = await save(targetId, ctx.userId, {
    composition: JSON.stringify(Object.fromEntries(given.map((g) => [g.label, g.text]))),
    composition_score: score, composition_feedback: feedback,
    completed_at: new Date().toISOString(),
  });
  return failed ? { error: failed } : { score, feedback };
}

/** 영작만 다시 (난이도를 바꿔 도전) */
export async function redoCompositionAction(targetId: string) {
  const ctx = await open(targetId);
  if ('error' in ctx) return ctx;
  const failed = await save(targetId, ctx.userId, {
    composition: null, composition_score: null, composition_feedback: null, composition_level: null,
  });
  return failed ? { error: failed } : { ok: true as const };
}

export async function retryTargetAction(targetId: string) {
  const ctx = await open(targetId);
  if ('error' in ctx) return ctx;
  // 처음부터 다시 풀어도 통과한 최고 난이도 기록은 남긴다.
  const failed = await save(targetId, ctx.userId, {
    translation: null, translation_score: null, translation_feedback: null, part_answers: [],
    composition: null, composition_score: null, composition_feedback: null, composition_level: null,
    completed_at: null,
  });
  return failed ? { error: failed } : { ok: true as const };
}
