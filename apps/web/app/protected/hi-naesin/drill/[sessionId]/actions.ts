'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import { gradeTranslation, gradeWriting } from '@/lib/hi-naesin/translation-grader';
import { gradeSentenceAnalysis, validateSentenceAnalysis } from '@/lib/hi-naesin/sentenceAnalysis';
import type { SentenceAnalysisPayload, SaResponse } from '@/models/hi-naesin/drill';

type Fail = { ok: false; error: string };

// ── identify → categorize 룰 기반 채점 (AI 불필요) ──────────
function normalizeSpan(s: string): string {
  return (s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/gi, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function gradeIdentifyCategorize(
  targetsJson: string,
  depth: number,
  responseChoice: string,
): { isCorrect: boolean; scorePct: number } {
  let targets: Array<{ span: string; category?: string }> = [];
  let resp: { spans?: string[]; cats?: (string | null)[] } = {};
  try { targets = JSON.parse(targetsJson) ?? []; } catch { /* noop */ }
  try { resp = JSON.parse(responseChoice) ?? {}; } catch { /* noop */ }
  if (!Array.isArray(targets) || targets.length === 0) return { isCorrect: false, scorePct: 0 };

  let ok = 0;
  targets.forEach((t, i) => {
    const idOK = normalizeSpan(resp.spans?.[i] ?? '') === normalizeSpan(t.span);
    const catOK = depth < 2 || !t.category || (resp.cats?.[i] ?? null) === t.category;
    if (idOK && catOK) ok += 1;
  });
  const scorePct = Math.round((ok / targets.length) * 100);
  return { isCorrect: ok === targets.length, scorePct };
}

// ── 문장 성분(SVOC) 채점 — 정답이 나올 때까지 재시도하는 방식이므로
// 제출이 가능해진 시점엔 이미 전부 맞은 상태. 재시도 횟수만큼 감점한다.
function gradeStructureSvo(mistakeCount: number): { isCorrect: boolean; scorePct: number } {
  const scorePct = Math.max(40, 100 - mistakeCount * 15);
  return { isCorrect: true, scorePct };
}

// ── 문장 분석 v2 채점 — 정답키는 클라이언트 값을 믿지 않고 DB payload 에서 읽는다.
// 항목별 결과(items)를 응답 JSON 에 함께 저장해 오답 분석/복습에 쓴다.
async function gradeSentenceAnalysisFromDb(
  supabase: Awaited<ReturnType<typeof getServerSupabase>>,
  drillId: string,
  responseChoice: string,
): Promise<{ isCorrect: boolean; scorePct: number; responseChoice: string } | null> {
  const { data } = await supabase.from('hi_naesin_drills').select('payload').eq('id', drillId).maybeSingle();
  const payload = data?.payload as SentenceAnalysisPayload | undefined;
  if (!payload || payload.version !== 2 || validateSentenceAnalysis(payload)) return null;
  let resp: Partial<SaResponse> = {};
  try { resp = JSON.parse(responseChoice) ?? {}; } catch { /* noop */ }
  const g = gradeSentenceAnalysis(payload, Array.isArray(resp.steps) ? resp.steps : []);
  const stored: SaResponse = { v: 2, steps: Array.isArray(resp.steps) ? resp.steps : [], items: g.items };
  return { isCorrect: g.isCorrect, scorePct: g.scorePct, responseChoice: JSON.stringify(stored) };
}

// ── 드릴 답변 제출 ────────────────────────────────────────
// type  = 현재 블록 타입 (translation | fill_blank | writing | grammar_choice)
// step  = 블록 내 인덱스 (0-based)
export async function submitDrillAnswerAction(
  sessionId: string,
  drillId: string,
  type: string,
  step: number,
  fd: FormData,
): Promise<Fail | void> {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: '로그인 필요' };

  const drillType      = (fd.get('drill_type') as string)?.trim();
  const responseText   = (fd.get('response_text') as string)?.trim() ?? '';
  let responseChoice = (fd.get('response_choice') as string)?.trim() ?? '';

  let isCorrect:    boolean | null = null;
  let scorePct:     number  | null = null;
  let feedbackText: string  | null = null;

  // ── 즉시 채점 가능한 타입 (로컬 비교) ──────────────────────
  if (drillType === 'fill_blank') {
    const answer = (fd.get('answer') as string)?.trim().toLowerCase();
    isCorrect = responseText.toLowerCase() === answer;

  } else if (drillType === 'grammar_choice' || drillType === 'translation_choice') {
    const correct = (fd.get('correct_option') as string)?.trim();
    isCorrect = responseChoice === correct;

  } else if (drillType === 'translation_arrange' || drillType === 'writing_arrange') {
    const correctOrder = (fd.get('correct_order') as string)?.trim();
    isCorrect = responseChoice === correctOrder;

  } else if (drillType === 'vocab') {
    const answerKo = (fd.get('answer_ko') as string)?.trim().toLowerCase() ?? '';
    if (answerKo && responseText) {
      const student = responseText.toLowerCase();
      isCorrect = student === answerKo;
      if (!isCorrect) {
        const parts = answerKo.split(/[,\/·]/);
        isCorrect = parts.some((p) => student === p.trim());
      }
    }

  } else if (drillType === 'identify_categorize') {
    const depth = parseInt((fd.get('ic_depth') as string) ?? '1', 10) || 1;
    const targetsJson = (fd.get('ic_targets') as string) ?? '[]';
    const g = gradeIdentifyCategorize(targetsJson, depth, responseChoice);
    isCorrect = g.isCorrect;
    scorePct  = g.scorePct;

  } else if (drillType === 'structure_svo') {
    const sa = fd.get('sa_version') === '2'
      ? await gradeSentenceAnalysisFromDb(supabase, drillId, responseChoice)
      : null;
    if (sa) {
      isCorrect      = sa.isCorrect;
      scorePct       = sa.scorePct;
      responseChoice = sa.responseChoice;
    } else {
      const mistakeCount = parseInt((fd.get('mistake_count') as string) ?? '0', 10) || 0;
      const g = gradeStructureSvo(mistakeCount);
      isCorrect = g.isCorrect;
      scorePct  = g.scorePct;
    }
  }

  // translation/writing(AI 채점 타입)은 여기서 채점하지 않고 is_correct=null 로 저장.
  // 클라이언트가 제출 후 gradeAnswerClientAction 을 비동기로 호출해 백그라운드 채점한다.
  // (Next 14.2 에는 after()가 없어 제출 경로에서 AI 호출 시 응답이 블로킹됨 → 분리)

  // ── 응답 저장 (채점 결과 없이 즉시 upsert) ─────────────────
  const { error } = await supabase
    .from('hi_naesin_drill_responses')
    .upsert(
      {
        session_id:      sessionId,
        drill_id:        drillId,
        response_text:   responseText || null,
        response_choice: responseChoice || null,
        is_correct:      isCorrect,   // AI 채점 타입은 null, 나중에 after()가 update
        score_pct:       scorePct,
        feedback_text:   feedbackText,
      },
      { onConflict: 'session_id,drill_id' },
    );

  if (error) return { ok: false, error: error.message };

  // 응답 존재 여부로 isAnswered 판단하므로 done 파라미터 불필요
  redirect(`/hi-naesin/drill/${sessionId}?type=${type}&step=${step}`);
}

// ── 자기 채점 폴백 ────────────────────────────────────────
export async function selfCheckDrillAction(
  sessionId: string,
  drillId: string,
  type: string,
  step: number,
  typeTotal: number,
  nextType: string | null,
  isCorrect: boolean,
): Promise<Fail | void> {
  const supabase = await getServerSupabase();

  await supabase
    .from('hi_naesin_drill_responses')
    .update({ is_correct: isCorrect })
    .eq('session_id', sessionId)
    .eq('drill_id', drillId);

  await buildNextUrl(sessionId, type, step, typeTotal, nextType);
}

// ── 다음으로 ──────────────────────────────────────────────
export async function nextDrillStepAction(
  sessionId: string,
  type: string,
  step: number,
  typeTotal: number,
  nextType: string | null,
): Promise<void> {
  await buildNextUrl(sessionId, type, step, typeTotal, nextType);
}

// ── 내부 헬퍼 ─────────────────────────────────────────────
async function buildNextUrl(
  sessionId: string,
  type: string,
  step: number,
  typeTotal: number,
  nextType: string | null,
): Promise<never> {
  const nextStep = step + 1;

  if (nextStep < typeTotal) {
    // 같은 블록 내 다음 문제
    redirect(`/hi-naesin/drill/${sessionId}?type=${type}&step=${nextStep}`);
  } else if (nextType) {
    // 다음 블록의 첫 번째 문제 (step=0, 페이지에서 미완료 위치 자동 계산)
    redirect(`/hi-naesin/drill/${sessionId}?type=${nextType}`);
  } else {
    // 모든 블록 완료
    const supabase = await getServerSupabase();
    await supabase
      .from('hi_naesin_sessions')
      .update({ status: 'submitted', submitted_at: new Date().toISOString() })
      .eq('id', sessionId);
    redirect(`/hi-naesin/drill/${sessionId}/complete`);
  }
}

// ═══════════════════════════════════════════════════════════
// 클라이언트 사이드 네비게이션용 (redirect 없이 데이터 반환)
// ═══════════════════════════════════════════════════════════

export type ClientResponseRow = {
  drill_id: string;
  response_text: string | null;
  response_choice: string | null;
  is_correct: boolean | null;
  score_pct: number | null;
  feedback_text: string | null;
};

export async function submitAnswerClientAction(
  sessionId: string,
  drillId: string,
  fd: FormData,
): Promise<ClientResponseRow | { error: string }> {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: '로그인 필요' };

  const drillType      = (fd.get('drill_type') as string)?.trim();
  const responseText   = (fd.get('response_text') as string)?.trim() ?? '';
  let responseChoice = (fd.get('response_choice') as string)?.trim() ?? '';

  let isCorrect:    boolean | null = null;
  let scorePct:     number  | null = null;
  let feedbackText: string  | null = null;
  const elapsed = Number(fd.get('elapsed_sec')) || 0;

  if (drillType === 'fill_blank') {
    const answer = (fd.get('answer') as string)?.trim().toLowerCase();
    isCorrect = responseText.toLowerCase() === answer;

  } else if (drillType === 'grammar_choice' || drillType === 'translation_choice') {
    const correct = (fd.get('correct_option') as string)?.trim();
    isCorrect = responseChoice === correct;

  } else if (drillType === 'translation_arrange' || drillType === 'writing_arrange') {
    const correctOrder = (fd.get('correct_order') as string)?.trim();
    isCorrect = responseChoice === correctOrder;

  } else if (drillType === 'vocab') {
    const answerKo = (fd.get('answer_ko') as string)?.trim().toLowerCase() ?? '';
    if (answerKo && responseText) {
      const student = responseText.toLowerCase();
      isCorrect = student === answerKo;
      if (!isCorrect) {
        const parts = answerKo.split(/[,\/·]/);
        isCorrect = parts.some((p) => student === p.trim());
      }
    }

  } else if (drillType === 'identify_categorize') {
    const depth = parseInt((fd.get('ic_depth') as string) ?? '1', 10) || 1;
    const targetsJson = (fd.get('ic_targets') as string) ?? '[]';
    const g = gradeIdentifyCategorize(targetsJson, depth, responseChoice);
    isCorrect = g.isCorrect;
    scorePct  = g.scorePct;

  } else if (drillType === 'structure_svo') {
    const sa = fd.get('sa_version') === '2'
      ? await gradeSentenceAnalysisFromDb(supabase, drillId, responseChoice)
      : null;
    if (sa) {
      isCorrect      = sa.isCorrect;
      scorePct       = sa.scorePct;
      responseChoice = sa.responseChoice;
    } else {
      const mistakeCount = parseInt((fd.get('mistake_count') as string) ?? '0', 10) || 0;
      const g = gradeStructureSvo(mistakeCount);
      isCorrect = g.isCorrect;
      scorePct  = g.scorePct;
    }
  }

  // translation/writing 은 여기서 AI 채점하지 않는다(응답 블로킹 방지).
  // 제출 후 클라이언트가 gradeAnswerClientAction 을 비동기로 호출해 백그라운드 채점.

  const row = {
    session_id:      sessionId,
    drill_id:        drillId,
    response_text:   responseText || null,
    response_choice: responseChoice || null,
    is_correct:      isCorrect,
    score_pct:       scorePct,
    feedback_text:   feedbackText,
    // 10분 넘으면 자리를 비운 것으로 보고 저장하지 않는다
    elapsed_sec:     elapsed > 0 && elapsed <= 600 ? elapsed : null,
  };

  const { error } = await supabase.from('hi_naesin_drill_responses')
    .upsert(row, { onConflict: 'session_id,drill_id' });
  if (error) return { error: error.message };

  return {
    drill_id:        drillId,
    response_text:   row.response_text,
    response_choice: row.response_choice,
    is_correct:      row.is_correct,
    score_pct:       row.score_pct,
    feedback_text:   row.feedback_text,
  };
}

export async function selfCheckClientAction(
  sessionId: string,
  drillId: string,
  isCorrect: boolean,
): Promise<{ ok: true } | { error: string }> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('hi_naesin_drill_responses')
    .update({ is_correct: isCorrect })
    .eq('session_id', sessionId).eq('drill_id', drillId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function pollResponseClientAction(
  sessionId: string,
  drillId: string,
): Promise<ClientResponseRow | null> {
  const supabase = await getServerSupabase();
  const { data } = await supabase.from('hi_naesin_drill_responses')
    .select('drill_id, response_text, response_choice, is_correct, score_pct, feedback_text')
    .eq('session_id', sessionId).eq('drill_id', drillId).maybeSingle();
  return data as ClientResponseRow | null;
}

export async function completeSessionClientAction(
  sessionId: string,
): Promise<{ ok: true } | { error: string }> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('hi_naesin_sessions')
    .update({ status: 'submitted', submitted_at: new Date().toISOString() })
    .eq('id', sessionId);
  if (error) return { error: error.message };
  revalidatePath('/hi-naesin');
  return { ok: true };
}

// ── 해석/작문 AI 채점 (클라이언트가 제출 후 비동기 호출 → 제출 응답 블로킹 방지) ──
// translation: fieldA=sentenceEn, fieldB=answerKo / writing: fieldA=koPrompt, fieldB=answerEn
export async function gradeAnswerClientAction(
  sessionId: string,
  drillId: string,
  drillType: 'translation' | 'writing',
  fieldA: string,
  fieldB: string,
  studentText: string,
): Promise<void> {
  if (!studentText) return;
  const result = drillType === 'translation'
    ? await gradeTranslation(fieldA, fieldB, studentText)
    : await gradeWriting(fieldA, fieldB, studentText);
  if (!result) return;

  const supabase = await getServerSupabase();
  // 점수·피드백은 항상 기록
  await supabase.from('hi_naesin_drill_responses')
    .update({ score_pct: result.scorePct, feedback_text: result.feedbackText })
    .eq('session_id', sessionId).eq('drill_id', drillId);
  // is_correct 는 학생 self-check 을 덮지 않도록 아직 null 일 때만 반영
  await supabase.from('hi_naesin_drill_responses')
    .update({ is_correct: result.isCorrect })
    .eq('session_id', sessionId).eq('drill_id', drillId).is('is_correct', null);
}
