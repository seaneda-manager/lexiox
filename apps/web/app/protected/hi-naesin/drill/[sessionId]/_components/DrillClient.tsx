'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import WritingHintReveal from '../WritingHintReveal';
import SentenceAnalysisDrill from './SentenceAnalysisDrill';
import type { SentenceAnalysisPayload } from '@/models/hi-naesin/drill';
import PassagePanel, { type PassageMask } from './PassagePanel';
import WordNotebook, { useWordNotebook } from './WordNotebook';
import {
  submitAnswerClientAction,
  selfCheckClientAction,
  completeSessionClientAction,
  gradeAnswerClientAction,
  type ClientResponseRow,
} from '../actions';

// ── 타입 ─────────────────────────────────────────────────

type DrillRow = {
  id: string;
  drill_type: string;
  order_index: number;
  payload: Record<string, unknown>;
};

type ResponseRow = {
  drill_id: string;
  response_text: string | null;
  response_choice: string | null;
  is_correct: boolean | null;
  score_pct: number | null;
  feedback_text: string | null;
};

type TypeInfo = { total: number; done: number; firstUnanswered: number };

const TYPE_ORDER = [
  'vocab', 'structure_svo', 'translation_arrange', 'translation', 'translation_choice',
  'fill_blank', 'writing_arrange', 'writing', 'grammar_choice',
] as const;

const DRILL_LABEL: Record<string, string> = {
  vocab:               '단어',
  translation_arrange: '해석 배열',
  translation:         '해석',
  translation_choice:  '해석 확인',
  fill_blank:          '빈칸 넣기',
  writing_arrange:     '작문 배열',
  writing:             '작문',
  summary:              '요약',
  grammar_choice:       '문법',
  identify_categorize:  '구조 분석',
  structure_svo:        '문장구조분석',
};

// 해석/작문 계열 문제를 푸는 동안엔 지문 번역을 보여주면 정답을 그대로 알려주는 셈이라
// 번역 보기 토글 자체를 숨긴다.
const TRANSLATION_REVEALING_TYPES = new Set([
  'translation', 'translation_arrange', 'translation_choice', 'writing', 'writing_arrange',
]);

const DRILL_INSTRUCTION: Record<string, string> = {
  vocab:               '영어 단어의 우리말 뜻을 입력하세요.',
  translation_arrange: '한글 생각단위 조각을 순서대로 클릭해 번역을 조립하세요.',
  translation:         '영어 문장을 보고 우리말로 해석하세요.',
  translation_choice:  '가장 정확한 해석을 고르세요.',
  fill_blank:          '빈칸(____) 에 알맞은 영어 단어를 입력하세요.',
  writing_arrange:     '영어 생각단위 조각을 순서대로 클릭해 문장을 조립하세요.',
  writing:             '주어진 우리말 문장을 영어로 작문하세요.',
  summary:              '지문 내용을 바탕으로 요약문의 빈칸을 채우세요.',
  grammar_choice:       '빈칸에 알맞은 답을 고르거나 연결어를 선택하세요.',
  identify_categorize:  '문장에서 해당 구간을 선택하고, 필요하면 유형을 고르세요.',
  structure_svo:        '문장을 드래그해서 주어/동사/목적어/보어와 수식어를 찾아 표시하세요.',
};

// ─────────────────────────────────────────────────────────
// Main client component
// ─────────────────────────────────────────────────────────

export default function DrillClient({
  sessionId,
  passageId,
  passageTitle,
  passageSource = '',
  passageText,
  passageTranslation,
  allDrills,
  initialResponses,
  initialType,
  initialStep,
  enabledDrillTypes,
}: {
  sessionId: string;
  passageId: string;
  passageTitle: string;
  passageSource?: string;
  passageText: string;
  passageTranslation: string | null;
  allDrills: DrillRow[];
  initialResponses: ResponseRow[];
  initialType: string;
  initialStep: number;
  enabledDrillTypes: string[] | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const notebook = useWordNotebook(passageId);
  const [passageOpen, setPassageOpen] = useState(false); // 모바일에서 지문 접기/펼치기

  // ── 응답 상태 ─────────────────────────────────────────
  const [responses, setResponses] = useState<Map<string, ResponseRow>>(
    () => new Map(initialResponses.map((r) => [r.drill_id, r])),
  );

  // ── 타입별 그룹화 ─────────────────────────────────────
  const drillsByType = useMemo(() => {
    const map: Record<string, DrillRow[]> = {};
    for (const d of allDrills) {
      if (!map[d.drill_type]) map[d.drill_type] = [];
      map[d.drill_type].push(d);
    }
    for (const t of Object.keys(map)) {
      map[t].sort((a, b) => a.order_index - b.order_index);
    }
    return map;
  }, [allDrills]);

  const availableTypes = useMemo(
    () => (TYPE_ORDER as readonly string[]).filter(
      (t) => (drillsByType[t]?.length ?? 0) > 0
        && (enabledDrillTypes === null || enabledDrillTypes.includes(t)),
    ),
    [drillsByType, enabledDrillTypes],
  );

  // ── 탐색 상태 ─────────────────────────────────────────
  const [currentType, setCurrentType] = useState(initialType);
  const [currentStep, setCurrentStep] = useState(initialStep);

  const currentDrills = drillsByType[currentType] ?? [];
  const typeTotal     = currentDrills.length;
  const drill         = currentDrills[currentStep];

  const currentTypeIdx = availableTypes.indexOf(currentType);
  const nextType       = availableTypes[currentTypeIdx + 1] ?? null;

  // ── 탭 정보 (derived) ─────────────────────────────────
  const typeInfoMap = useMemo((): Record<string, TypeInfo> => {
    const map: Record<string, TypeInfo> = {};
    for (const t of availableTypes) {
      const ds = drillsByType[t];
      const done = ds.filter((d) => responses.has(d.id)).length;
      const firstUnanswered = ds.findIndex((d) => !responses.has(d.id));
      map[t] = {
        total: ds.length,
        done,
        firstUnanswered: firstUnanswered >= 0 ? firstUnanswered : ds.length - 1,
      };
    }
    return map;
  }, [availableTypes, drillsByType, responses]);

  const response   = drill ? (responses.get(drill.id) ?? null) : null;
  const isAnswered = response !== null;

  const isSelfCheckType = currentType === 'translation' || currentType === 'writing' || currentType === 'vocab';
  const needsSelfCheck  = isSelfCheckType && isAnswered && response?.is_correct === null;
  const showNextButton  = isSelfCheckType && isAnswered && response?.is_correct !== null;

  // ── 완료 처리 ─────────────────────────────────────────
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState(false);
  const allAnswered = availableTypes.every((t) => typeInfoMap[t].done >= typeInfoMap[t].total);

  const finish = useCallback(() => {
    setFinishing(true);
    setFinishError(false);
    startTransition(async () => {
      const result = await completeSessionClientAction(sessionId).catch(() => ({ error: 'network' }));
      if ('error' in result) {
        setFinishing(false);
        setFinishError(true);
        return;
      }
      router.push(`/hi-naesin/drill/${sessionId}/complete`);
    });
  }, [sessionId, router]);

  // ── 네비게이션 헬퍼 ───────────────────────────────────
  const goNext = useCallback(() => {
    const nextStep = currentStep + 1;
    if (nextStep < typeTotal) {
      setCurrentStep(nextStep);
    } else if (nextType) {
      setCurrentType(nextType);
      setCurrentStep(typeInfoMap[nextType]?.firstUnanswered ?? 0);
    } else {
      finish();
    }
  }, [currentStep, typeTotal, nextType, typeInfoMap, finish]);

  // ── 답변 제출 ─────────────────────────────────────────
  // 문항별 풀이 시간 (진단에서 사용)
  const shownAt = useRef(Date.now());
  useEffect(() => { shownAt.current = Date.now(); }, [drill?.id]);

  const handleSubmit = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!drill) return;
    const elapsedSec = Math.round((Date.now() - shownAt.current) / 1000);
    startTransition(async () => {
      const fd = new FormData(e.currentTarget);
      fd.set('elapsed_sec', String(elapsedSec));
      const result = await submitAnswerClientAction(sessionId, drill.id, fd);
      if ('error' in result) {
        console.error(result.error);
        return;
      }
      setResponses((prev) => new Map(prev).set(drill.id, result));

      // 해석/작문: AI 채점을 기다리지 않고 백그라운드로 발사 (제출 즉시 진행)
      if (drill.drill_type === 'translation') {
        const p = drill.payload as { sentenceEn?: string; answerKo?: string };
        void gradeAnswerClientAction(sessionId, drill.id, 'translation', p.sentenceEn ?? '', p.answerKo ?? '', result.response_text ?? '');
      } else if (drill.drill_type === 'writing') {
        const p = drill.payload as { koPrompt?: string; answerEn?: string };
        void gradeAnswerClientAction(sessionId, drill.id, 'writing', p.koPrompt ?? '', p.answerEn ?? '', result.response_text ?? '');
      }
    });

    // fill_blank / grammar_choice → 자동으로 다음으로 넘어가지 않음 (결과 표시)
  }, [drill, sessionId, startTransition]);

  // ── 자기 채점 ─────────────────────────────────────────
  const handleSelfCheck = useCallback(async (isCorrect: boolean) => {
    if (!drill) return;
    await selfCheckClientAction(sessionId, drill.id, isCorrect);
    setResponses((prev) => {
      const next = new Map(prev);
      const existing = next.get(drill.id);
      if (existing) next.set(drill.id, { ...existing, is_correct: isCorrect });
      return next;
    });
  }, [drill, sessionId]);

  if (!drill) return null;

  // writing drills for PassageProgress
  const writingDrills = (drillsByType['writing'] ?? []) as any as Array<{
    id: string;
    order_index: number;
    payload: { answerEn: string; koPrompt: string };
  }>;
  const writingResponseMap = new Map<
    string,
    { response_text: string | null; is_correct: boolean | null; score_pct: number | null }
  >();
  for (const d of writingDrills) {
    const r = responses.get(d.id);
    if (r) writingResponseMap.set(d.id, r);
  }

  // Derive highlight text for passage panel from current drill
  const p = drill.payload;
  let highlightText: string | null = null;
  let highlightType: 'sentence' | 'word' | null = null;
  // 정답이 지문에 그대로 드러나는 유형은 풀이 중에 해당 문장을 가린다 (제출 후엔 공개)
  let passageMask: PassageMask | null = null;
  const sentenceOf = (key: string) => (p as Record<string, string | undefined>)[key] ?? null;
  if (currentType === 'translation' || currentType === 'translation_arrange' || currentType === 'translation_choice') {
    highlightText = sentenceOf('sentenceEn');
    highlightType = 'sentence';
  } else if (currentType === 'fill_blank') {
    // 지문에는 빈칸이 채워진 원문이 있으므로, 풀이 중엔 빈칸 템플릿으로 바꿔 보여준다
    highlightText = null;
    const tpl = sentenceOf('sentenceTemplate');
    if (tpl && !isAnswered) passageMask = { target: tpl, mode: 'blank' };
    else { highlightText = tpl; highlightType = 'sentence'; }
  } else if (currentType === 'writing') {
    // 작문할 영어 문장(answerEn)은 지문에 그대로 있으므로 풀이 중엔 가린다
    const ans = sentenceOf('answerEn');
    if (ans && !isAnswered) passageMask = { target: ans, mode: 'mask' };
    else { highlightText = ans; highlightType = 'sentence'; }
  } else if (currentType === 'writing_arrange') {
    const chunks = (p as { chunks?: Array<{ en?: string }> }).chunks ?? [];
    const ans = chunks.map((c) => c.en ?? '').join(' ').trim();
    if (ans && !isAnswered) passageMask = { target: ans, mode: 'mask' };
    else if (ans) { highlightText = ans; highlightType = 'sentence'; }
  } else if (currentType === 'vocab') {
    highlightText = sentenceOf('word');
    highlightType = 'word';
  } else if (currentType === 'grammar_choice') {
    const tpl = sentenceOf('sentenceTemplate');
    if (tpl && !isAnswered) passageMask = { target: tpl, mode: 'blank' };
    else { highlightText = tpl; highlightType = 'sentence'; }
  } else if (currentType === 'identify_categorize' || currentType === 'structure_svo') {
    highlightText = sentenceOf('sentence');
    highlightType = 'sentence';
  }
  const vocabLocked = currentType === 'vocab';

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-4 space-y-4" suppressHydrationWarning>
      {/* 상단 바: 목록 버튼 + 지문 출처 */}
      <div className="flex items-center gap-3">
        <Link
          href="/hi-naesin"
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 transition-colors shrink-0"
        >
          ← 목록
        </Link>
        <div className="h-4 w-px bg-neutral-200 shrink-0" />
        <h1 className="min-w-0 truncate text-sm font-medium text-neutral-500">
          {passageSource && <span className="mr-1.5 font-semibold text-emerald-700">{passageSource} ·</span>}
          {passageTitle}
        </h1>
      </div>

      {/* 모바일: 지문은 접어 두고 문제를 먼저 보이게 */}
      <button
        type="button"
        onClick={() => setPassageOpen((v) => !v)}
        aria-expanded={passageOpen}
        className="flex w-full items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm font-semibold text-neutral-700 lg:hidden"
      >
        <span>📖 지문 · 단어장 {passageOpen ? '접기' : '펼치기'}</span>
        <span className="text-neutral-400">{passageOpen ? '▲' : '▼'}</span>
      </button>

      {/* 2-column layout (lg 이상) / 1-column (모바일) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,720px)_minmax(0,480px)] lg:justify-center">

        {/* Left: Passage Panel (sticky) + 단어장 */}
        <div className={`${passageOpen ? 'block' : 'hidden'} space-y-4 lg:block lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1`}>
          <PassagePanel
            passageTitle={passageTitle}
            passageText={passageText}
            passageTranslation={passageTranslation}
            highlightText={highlightText}
            highlightType={highlightType}
            hideTranslationToggle={TRANSLATION_REVEALING_TYPES.has(currentType)}
            mask={passageMask}
            savedTerms={notebook.words.map((w) => w.term)}
            onPickTerm={notebook.pick}
            pickDisabledReason={vocabLocked ? '🔒 단어 문제를 푸는 동안엔 뜻 조회가 잠겨요. 다른 문제에서 단어를 드래그해 보세요.' : null}
          />
          <WordNotebook passageId={passageId} notebook={notebook} hideMeanings={vocabLocked} />
        </div>

        {/* Right: Drill content */}
        <div className="space-y-4">
          {/* 블록 탭 바 */}
          <div className="flex gap-1 overflow-x-auto rounded-2xl border bg-white p-1">
            {availableTypes.map((t) => {
              const info      = typeInfoMap[t];
              const isActive  = t === currentType;
              const isComplete = info.done >= info.total && info.total > 0;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setCurrentType(t);
                    setCurrentStep(info.firstUnanswered);
                  }}
                  className={[
                    'flex min-w-[64px] flex-1 flex-col items-center gap-0.5 whitespace-nowrap rounded-xl px-2 py-2 text-center transition-colors',
                    isActive
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-500 hover:bg-neutral-50',
                  ].join(' ')}
                >
                  <span className="text-xs font-semibold leading-tight">{DRILL_LABEL[t] ?? t}</span>
                  <span className="text-[10px] leading-tight opacity-60">
                    {isComplete ? '✓' : `${info.done}/${info.total}`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 순서를 건너뛰며 풀어도 다 풀면 바로 완료할 수 있게 */}
          {(allAnswered || finishing) && !needsSelfCheck && (
            <div role="status" className="space-y-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-center">
              <p className="text-sm font-bold text-emerald-800">🎉 모든 문제를 다 풀었어요!</p>
              <button
                type="button"
                onClick={finish}
                disabled={finishing}
                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {finishing ? '완료 처리 중...' : '완료하고 결과 보기 →'}
              </button>
            </div>
          )}
          {finishError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              완료 처리에 실패했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.
            </p>
          )}

          {/* 블록 내 진행 바 */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span className="font-semibold text-neutral-700">{DRILL_LABEL[currentType] ?? currentType}</span>
              <span>{currentStep + 1} / {typeTotal}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-neutral-900 transition-all"
                style={{ width: `${((currentStep + 1) / typeTotal) * 100}%` }}
              />
            </div>
            <p className="text-xs text-neutral-400">{DRILL_INSTRUCTION[currentType]}</p>
          </div>

          {/* 드릴 카드 */}
          <div className="space-y-5 break-keep rounded-2xl border bg-white p-4 sm:p-6">
            {(currentType === 'translation_arrange' || currentType === 'writing_arrange') && (
              <ArrangeDrill
                key={drill.id}
                drill={drill}
                direction={currentType === 'translation_arrange' ? 'translation' : 'writing'}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
                onNext={goNext}
                step={currentStep}
                typeTotal={typeTotal}
                nextType={nextType}
              />
            )}
            {currentType === 'translation_choice' && (
              <TranslationChoiceDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
                onNext={goNext}
                step={currentStep}
                typeTotal={typeTotal}
                nextType={nextType}
              />
            )}
            {currentType === 'translation' && (
              <TranslationDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
              />
            )}
            {currentType === 'fill_blank' && (
              <FillBlankDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
                onNext={goNext}
                step={currentStep}
                typeTotal={typeTotal}
                nextType={nextType}
              />
            )}
            {currentType === 'writing' && (
              <WritingDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
              />
            )}
            {currentType === 'vocab' && (
              <VocabDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
              />
            )}
            {currentType === 'grammar_choice' && (
              <GrammarChoiceDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
                onNext={goNext}
                step={currentStep}
                typeTotal={typeTotal}
                nextType={nextType}
              />
            )}
            {currentType === 'identify_categorize' && (
              <IdentifyCategorizeDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
                onNext={goNext}
                step={currentStep}
                typeTotal={typeTotal}
                nextType={nextType}
              />
            )}
            {currentType === 'structure_svo' && (drill.payload as { version?: number }).version === 2 && (
              <SentenceAnalysisDrill
                key={drill.id}
                payload={drill.payload as unknown as SentenceAnalysisPayload}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
                onNext={goNext}
                isLast={currentStep + 1 >= typeTotal}
                nextLabel={nextType ? DRILL_LABEL[nextType] : null}
              />
            )}
            {currentType === 'structure_svo' && (drill.payload as { version?: number }).version !== 2 && (
              <StructureSvoDrill
                key={drill.id}
                drill={drill}
                response={response}
                isAnswered={isAnswered}
                onSubmit={handleSubmit}
                onNext={goNext}
                step={currentStep}
                typeTotal={typeTotal}
                nextType={nextType}
              />
            )}
          </div>

          {/* 자기 채점 */}
          {needsSelfCheck && (
            <div className="rounded-2xl border bg-neutral-50 p-4 space-y-3">
              <p className="text-sm font-medium text-neutral-700">내 답과 비교해보세요. 맞았나요?</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => handleSelfCheck(true)}
                  className="rounded-xl border border-emerald-300 bg-emerald-50 px-6 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  ✓ 맞음
                </button>
                <button
                  type="button"
                  onClick={() => handleSelfCheck(false)}
                  className="rounded-xl border border-red-200 bg-red-50 px-6 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
                >
                  ✗ 틀림
                </button>
              </div>
            </div>
          )}

          {/* 다음 버튼 */}
          {showNextButton && (
            <button
              type="button"
              onClick={goNext}
              disabled={isPending}
              className="w-full rounded-xl bg-neutral-900 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {currentStep + 1 >= typeTotal
                ? nextType
                  ? `다음 블록: ${DRILL_LABEL[nextType]} →`
                  : '결과 보기 →'
                : '다음 →'}
            </button>
          )}

          {/* 작문 누적 진행 */}
          {writingDrills.length > 0 && (
            <PassageProgress
              writingDrills={writingDrills}
              writingResponseMap={writingResponseMap}
              currentDrillId={currentType === 'writing' ? drill.id : null}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// 점수 뱃지
// ─────────────────────────────────────────────────────────

function ScoreBadge({ scorePct, isCorrect }: { scorePct: number | null; isCorrect: boolean | null }) {
  if (scorePct === null || isCorrect === null) return null;
  return (
    <div className={[
      'flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold',
      isCorrect
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-red-200 bg-red-50 text-red-700',
    ].join(' ')}>
      <span>{isCorrect ? '✓' : '✗'}</span>
      <span>{scorePct}점 · {isCorrect ? '정답' : '오답'}</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// 드릴 컴포넌트들
// ─────────────────────────────────────────────────────────

function TranslationDrill({
  drill, response, isAnswered, onSubmit,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const p = drill.payload as {
    sentenceEn: string;
    answerKo: string;
    thoughtGroups?: string[];
    vocabHints?: Array<{ word: string; meaningKo: string }>;
  };
  const [submitting, setSubmitting] = useState(false);
  return (
    <>
      <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800">
        {p.sentenceEn}
      </div>
      {!!p.thoughtGroups?.length && (
        <div className="rounded-xl border border-violet-100 bg-violet-50 px-4 py-2 text-xs leading-relaxed text-violet-700">
          <span className="font-semibold">생각단위 · </span>
          {p.thoughtGroups.join('  /  ')}
        </div>
      )}
      {!!p.vocabHints?.length && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-xs leading-relaxed text-blue-700">
          <span className="font-semibold">단어 뜻 · </span>
          {p.vocabHints.map((v) => `${v.word}(${v.meaningKo})`).join(',  ')}
        </div>
      )}
      {!isAnswered ? (
        <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
          <input type="hidden" name="drill_type"  value="translation" />
          <input type="hidden" name="sentence_en" value={p.sentenceEn} />
          <input type="hidden" name="answer_ko"   value={p.answerKo} />
          <textarea
            name="response_text"
            rows={3}
            placeholder="한국어로 해석하세요."
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-neutral-300 resize-none"
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="mt-3 w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {submitting ? '제출 중...' : '제출'}
          </button>
        </form>
      ) : (
        <>
          <div className="rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-800">
            <span className="text-xs font-medium text-neutral-400 block mb-1">내 답</span>
            {response?.response_text ?? '(없음)'}
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            <span className="text-xs font-medium text-emerald-600 block mb-1">모범 답안</span>
            {p.answerKo}
          </div>
          <ScoreBadge scorePct={response?.score_pct ?? null} isCorrect={response?.is_correct ?? null} />
          {response?.feedback_text && (
            <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3 text-xs text-neutral-600 leading-relaxed">
              {response.feedback_text}
            </div>
          )}
        </>
      )}
    </>
  );
}

function FillBlankDrill({
  drill, response, isAnswered, onSubmit, onNext, step, typeTotal, nextType,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  onNext: () => void;
  step: number;
  typeTotal: number;
  nextType: string | null;
}) {
  const p = drill.payload as { sentenceTemplate: string; answer: string; distractors: string[]; sentenceKo?: string };
  const isCorrect = response?.is_correct;
  const [submitting, setSubmitting] = useState(false);
  return (
    <>
      <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800">
        {p.sentenceTemplate}
      </div>
      {p.sentenceKo && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-xs leading-relaxed text-blue-700">
          <span className="font-semibold">힌트 · </span>{p.sentenceKo}
        </div>
      )}
      {!isAnswered ? (
        <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
          <input type="hidden" name="drill_type" value="fill_blank" />
          <input type="hidden" name="answer"     value={p.answer} />
          <input
            name="response_text"
            placeholder="빈칸에 들어갈 단어를 입력하세요."
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-neutral-300"
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="mt-3 w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {submitting ? '채점 중...' : '제출'}
          </button>
        </form>
      ) : (
        <>
          <div className={[
            'rounded-xl border p-3 text-sm',
            isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900',
          ].join(' ')}>
            <span className="text-xs font-medium block mb-1">{isCorrect ? '✓ 정답' : '✗ 오답'}</span>
            내 답: {response?.response_text}
          </div>
          {!isCorrect && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <span className="text-xs font-medium text-emerald-600 block mb-1">정답</span>
              {p.answer}
            </div>
          )}
          <button
            type="button"
            onClick={onNext}
            className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            {step + 1 >= typeTotal
              ? nextType ? `다음 블록: ${DRILL_LABEL[nextType]} →` : '결과 보기 →'
              : '다음 →'}
          </button>
        </>
      )}
    </>
  );
}

function WritingDrill({
  drill, response, isAnswered, onSubmit,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const p = drill.payload as { koPrompt: string; answerEn: string; wordCount?: number; hintWords?: string[]; grammarHints?: string[] };
  const [submitting, setSubmitting] = useState(false);
  return (
    <>
      <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-700">
        {p.koPrompt}
      </div>
      {!isAnswered && (
        <WritingHintReveal
          answerEn={p.answerEn}
          hintWords={p.hintWords ?? []}
          grammarHints={p.grammarHints ?? []}
          wordCount={p.wordCount}
        />
      )}
      {!isAnswered ? (
        <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
          <input type="hidden" name="drill_type" value="writing" />
          <input type="hidden" name="prompt_ko"  value={p.koPrompt} />
          <input type="hidden" name="answer_en"  value={p.answerEn} />
          <textarea
            name="response_text"
            rows={3}
            placeholder="영어로 작문하세요."
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-neutral-300 resize-none"
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="mt-3 w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {submitting ? '제출 중...' : '제출'}
          </button>
        </form>
      ) : (
        <>
          <div className="rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-800">
            <span className="text-xs font-medium text-neutral-400 block mb-1">내 답</span>
            {response?.response_text ?? '(없음)'}
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            <span className="text-xs font-medium text-emerald-600 block mb-1">모범 답안</span>
            {p.answerEn}
          </div>
          <ScoreBadge scorePct={response?.score_pct ?? null} isCorrect={response?.is_correct ?? null} />
          {response?.feedback_text && (
            <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3 text-xs text-neutral-600 leading-relaxed">
              {response.feedback_text}
            </div>
          )}
        </>
      )}
    </>
  );
}

function VocabDrill({
  drill, response, isAnswered, onSubmit,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const p = drill.payload as { word: string; meaningKo: string; exampleSentence?: string };
  const isCorrect = response?.is_correct;
  const [submitting, setSubmitting] = useState(false);
  return (
    <>
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-neutral-900 px-6 py-8 text-center">
        <span className="text-xs font-medium uppercase tracking-widest text-neutral-400">단어</span>
        <span className="text-3xl font-bold text-white">{p.word}</span>
      </div>
      {p.exampleSentence && (
        <div className="rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-2.5 text-xs text-neutral-500 leading-relaxed">
          <span className="font-medium text-neutral-400">예문 · </span>{p.exampleSentence}
        </div>
      )}
      {!isAnswered ? (
        <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
          <input type="hidden" name="drill_type" value="vocab" />
          <input type="hidden" name="answer_ko"  value={p.meaningKo} />
          <input
            name="response_text"
            placeholder="한국어 뜻을 입력하세요."
            autoComplete="off"
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-neutral-300"
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="mt-3 w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {submitting ? '채점 중...' : '제출'}
          </button>
        </form>
      ) : (
        <>
          <div className={[
            'rounded-xl border p-3 text-sm',
            isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900',
          ].join(' ')}>
            <span className="text-xs font-medium block mb-1">{isCorrect ? '✓ 정답' : '✗ 오답'} · 내 답</span>
            {response?.response_text}
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            <span className="text-xs font-medium text-emerald-600 block mb-1">정답</span>
            {p.meaningKo}
          </div>
          <ScoreBadge scorePct={response?.score_pct ?? null} isCorrect={response?.is_correct ?? null} />
        </>
      )}
    </>
  );
}

function GrammarChoiceDrill({
  drill, response, isAnswered, onSubmit, onNext, step, typeTotal, nextType,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  onNext: () => void;
  step: number;
  typeTotal: number;
  nextType: string | null;
}) {
  const p = drill.payload as {
    sentenceTemplate: string;
    optionA: string;
    optionB: string;
    optionC?: string;
    optionD?: string;
    correct: 'a' | 'b' | 'c' | 'd';
    explanation?: string;
    grammarCategory?: string;
    contextBefore?: string;
  };
  const options = [
    { key: 'a' as const, label: 'A', value: p.optionA },
    { key: 'b' as const, label: 'B', value: p.optionB },
    ...(p.optionC ? [{ key: 'c' as const, label: 'C', value: p.optionC }] : []),
    ...(p.optionD ? [{ key: 'd' as const, label: 'D', value: p.optionD }] : []),
  ];
  const correctValue = options.find((o) => o.key === p.correct)?.value ?? '';
  const isCorrect    = response?.is_correct;
  const [submitting, setSubmitting] = useState(false);
  return (
    <>
      {p.grammarCategory && (
        <span className="inline-flex items-center rounded-full bg-violet-100 px-3 py-0.5 text-xs font-semibold text-violet-700">
          {p.grammarCategory}
        </span>
      )}
      {p.contextBefore && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm italic text-neutral-500 leading-relaxed">
          {p.contextBefore}
        </div>
      )}
      <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800 font-medium">
        {p.sentenceTemplate}
      </div>
      {!isAnswered ? (
        <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
          <input type="hidden" name="drill_type"     value="grammar_choice" />
          <input type="hidden" name="correct_option" value={p.correct} />
          <div className={`grid gap-2 ${options.length >= 3 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {options.map((opt) => (
              <label
                key={opt.key}
                className="flex cursor-pointer items-center gap-2 rounded-xl border bg-white px-3 py-2.5 text-sm hover:border-neutral-400 hover:bg-neutral-50 transition-colors"
              >
                <input type="radio" name="response_choice" value={opt.key} className="accent-neutral-900 shrink-0" required />
                <span className="font-bold text-neutral-400 shrink-0">{opt.label}</span>
                <span className="text-neutral-800">{opt.value}</span>
              </label>
            ))}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="mt-3 w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {submitting ? '채점 중...' : '제출'}
          </button>
        </form>
      ) : (
        <>
          <div className={[
            'rounded-xl border p-3 text-sm font-semibold',
            isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700',
          ].join(' ')}>
            {isCorrect ? `✓ 정답 — ${correctValue}` : `✗ 오답 — 정답: ${correctValue}`}
          </div>
          {p.explanation && (
            <div className="rounded-xl border border-violet-100 bg-violet-50 px-4 py-2.5 text-xs text-violet-800 leading-relaxed">
              <span className="font-semibold">해설 · </span>{p.explanation}
            </div>
          )}
          <button
            type="button"
            onClick={onNext}
            className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            {step + 1 >= typeTotal
              ? nextType ? `다음 블록: ${DRILL_LABEL[nextType]} →` : '결과 보기 →'
              : '다음 →'}
          </button>
        </>
      )}
    </>
  );
}

function ArrangeDrill({
  drill, direction, response, isAnswered, onSubmit, onNext, step, typeTotal, nextType,
}: {
  drill: DrillRow;
  direction: 'translation' | 'writing';
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  onNext: () => void;
  step: number;
  typeTotal: number;
  nextType: string | null;
}) {
  const p = drill.payload as {
    sentenceEn?: string;
    koPrompt?: string;
    chunks: Array<{ id: string; ko?: string; en?: string }>;
  };
  const correctChunks = p.chunks;
  const getText = (c: { ko?: string; en?: string }) => (direction === 'translation' ? c.ko ?? '' : c.en ?? '');
  const source = direction === 'translation' ? p.sentenceEn ?? '' : p.koPrompt ?? '';

  const shuffled = useMemo(() => {
    const arr = [...correctChunks];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [drill.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [assembled, setAssembled] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const pool = shuffled.filter((c) => !assembled.includes(c.id));
  const isComplete = assembled.length === correctChunks.length;
  const correctOrderJson = JSON.stringify(correctChunks.map((c) => c.id));
  const isCorrect = response?.is_correct;

  return (
    <>
      <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800">
        {source}
      </div>
      {!isAnswered ? (
        <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
          <input type="hidden" name="drill_type" value={direction === 'translation' ? 'translation_arrange' : 'writing_arrange'} />
          <input type="hidden" name="correct_order" value={correctOrderJson} />
          <input type="hidden" name="response_choice" value={JSON.stringify(assembled)} />

          <div className="min-h-[3rem] rounded-xl border-2 border-dashed border-neutral-200 p-3 flex flex-wrap gap-2">
            {assembled.length === 0 && (
              <span className="text-xs text-neutral-300">조각을 순서대로 클릭하세요</span>
            )}
            {assembled.map((id, i) => {
              const chunk = correctChunks.find((c) => c.id === id)!;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAssembled((prev) => prev.filter((x) => x !== id))}
                  className="rounded-lg border border-neutral-900 bg-neutral-900 px-3 py-1.5 text-sm text-white"
                >
                  {i + 1}. {getText(chunk)}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {pool.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAssembled((prev) => [...prev, c.id])}
                className="rounded-lg border bg-white px-3 py-1.5 text-sm text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50"
              >
                {getText(c)}
              </button>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            {assembled.length > 0 && (
              <button
                type="button"
                onClick={() => setAssembled([])}
                className="rounded-xl border px-4 py-2.5 text-sm font-medium text-neutral-500 hover:bg-neutral-50"
              >
                다시 담기
              </button>
            )}
            <button
              type="submit"
              disabled={!isComplete || submitting}
              className="flex-1 rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
            >
              {submitting ? '채점 중...' : '제출'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className={[
            'rounded-xl border p-3 text-sm',
            isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900',
          ].join(' ')}>
            <span className="text-xs font-medium block mb-1">{isCorrect ? '✓ 정답' : '✗ 오답'}</span>
            {correctChunks.map((c, i) => (
              <span key={c.id}>{i > 0 && ' '}{getText(c)}</span>
            ))}
          </div>
          <button
            type="button"
            onClick={onNext}
            className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            {step + 1 >= typeTotal
              ? nextType ? `다음 블록: ${DRILL_LABEL[nextType]} →` : '결과 보기 →'
              : '다음 →'}
          </button>
        </>
      )}
    </>
  );
}

function TranslationChoiceDrill({
  drill, response, isAnswered, onSubmit, onNext, step, typeTotal, nextType,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  onNext: () => void;
  step: number;
  typeTotal: number;
  nextType: string | null;
}) {
  const p = drill.payload as {
    sentenceEn: string;
    options: Array<{ key: 'a' | 'b' | 'c'; text: string }>;
    correct: 'a' | 'b' | 'c';
    explanation?: string;
  };
  const correctOption = p.options.find((o) => o.key === p.correct)?.text ?? '';
  const isCorrect = response?.is_correct;
  const [submitting, setSubmitting] = useState(false);

  return (
    <>
      <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800 font-medium">
        {p.sentenceEn}
      </div>
      {!isAnswered ? (
        <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
          <input type="hidden" name="drill_type" value="translation_choice" />
          <input type="hidden" name="correct_option" value={p.correct} />
          <div className="grid grid-cols-1 gap-2">
            {p.options.map((opt) => (
              <label
                key={opt.key}
                className="flex cursor-pointer items-center gap-2 rounded-xl border bg-white px-3 py-2.5 text-sm hover:border-neutral-400 hover:bg-neutral-50 transition-colors"
              >
                <input type="radio" name="response_choice" value={opt.key} className="accent-neutral-900 shrink-0" required />
                <span className="font-bold text-neutral-400 shrink-0">{opt.key.toUpperCase()}</span>
                <span className="text-neutral-800">{opt.text}</span>
              </label>
            ))}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="mt-3 w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {submitting ? '채점 중...' : '제출'}
          </button>
        </form>
      ) : (
        <>
          <div className={[
            'rounded-xl border p-3 text-sm font-semibold',
            isCorrect ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700',
          ].join(' ')}>
            {isCorrect ? `✓ 정답 — ${correctOption}` : `✗ 오답 — 정답: ${correctOption}`}
          </div>
          {p.explanation && (
            <div className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-2.5 text-xs text-sky-800 leading-relaxed">
              <span className="font-semibold">해설 · </span>{p.explanation}
            </div>
          )}
          <button
            type="button"
            onClick={onNext}
            className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            {step + 1 >= typeTotal
              ? nextType ? `다음 블록: ${DRILL_LABEL[nextType]} →` : '결과 보기 →'
              : '다음 →'}
          </button>
        </>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────
// identify → categorize (청킹 · 지칭추론 · 킬포 공용 엔진)
// ─────────────────────────────────────────────────────────

function parseChosenCats(r: ResponseRow | null): (string | null)[] | null {
  if (!r?.response_choice) return null;
  try { return JSON.parse(r.response_choice)?.cats ?? null; } catch { return null; }
}

type ICPayload = {
  mode: 'reference' | 'modifier' | 'chunk';
  sentence: string;
  depth: number;
  instruction?: string;
  targets: Array<{
    span: string;
    anchor?: string;
    anchorIndex?: number;
    category?: string;
    options?: Array<{ key: string; label: string }>;
    explanation?: string;
  }>;
};

function IdentifyCategorizeDrill({
  drill, response, isAnswered, onSubmit, onNext, step, typeTotal, nextType,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  onNext: () => void;
  step: number;
  typeTotal: number;
  nextType: string | null;
}) {
  const p = drill.payload as unknown as ICPayload;
  const words   = useMemo(() => p.sentence.split(/\s+/), [p.sentence]);
  const targets = p.targets ?? [];
  const needCat = p.depth >= 2;

  const [cur, setCur]       = useState(0);
  const [ranges, setRanges] = useState<Array<[number, number] | null>>(() => targets.map(() => null));
  const [draft, setDraft]   = useState<[number, number] | null>(null);
  const [cats, setCats]     = useState<Array<string | null>>(() => targets.map(() => null));
  const [submitting, setSubmitting] = useState(false);

  const t         = targets[cur];
  const catNeeded = needCat && !!t?.options?.length;
  const spanLocked = ranges[cur] !== null;
  const allDone = ranges.every((r) => r !== null)
    && targets.every((tg, i) => !(needCat && tg.options?.length) || cats[i] !== null);

  const spans = ranges.map((r) => (r ? words.slice(r[0], r[1] + 1).join(' ') : ''));

  function clickWord(i: number) {
    if (spanLocked) return;
    if (i === t?.anchorIndex) return; // 물어보는 대명사 자체는 선택 대상 아님
    setDraft((prev) => (prev == null ? [i, i] : [Math.min(prev[0], i), Math.max(prev[0], i)]));
  }
  function lockSpan() {
    if (draft == null) return;
    setRanges((prev) => prev.map((r, idx) => (idx === cur ? draft : r)));
    setDraft(null);
  }
  function resetSpan() {
    setDraft(null);
    setCats((prev) => prev.map((c, idx) => (idx === cur ? null : c)));
    setRanges((prev) => prev.map((r, idx) => (idx === cur ? null : r)));
  }

  const wordClass = (i: number) => {
    if (i === t?.anchorIndex) return 'bg-amber-50 text-amber-900 ring-1 ring-amber-400 underline decoration-dotted cursor-default';
    for (const r of ranges) {
      if (r && i >= r[0] && i <= r[1]) return 'bg-indigo-600 text-white';
    }
    if (draft && i >= draft[0] && i <= draft[1]) return 'bg-amber-200 text-amber-900';
    return 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200';
  };

  if (isAnswered) {
    const chosen = parseChosenCats(response);
    return (
      <>
        <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800">{p.sentence}</div>
        <div className="space-y-2">
          {targets.map((tg, i) => {
            const correctCat = tg.options?.find((o) => o.key === tg.category)?.label;
            const myCat      = tg.options?.find((o) => o.key === (chosen?.[i] ?? null))?.label;
            const catWrong   = !!tg.category && chosen != null && (chosen[i] ?? null) !== tg.category;
            return (
              <div key={i} className="space-y-1 rounded-xl border border-neutral-200 bg-white p-3 text-sm">
                {tg.anchor && <p className="text-xs text-neutral-400">“{tg.anchor}”</p>}
                <p className="text-neutral-800"><span className="text-xs text-neutral-400">정답 구간 · </span>{tg.span}</p>
                {tg.category && (
                  <p className="text-xs text-neutral-500">
                    유형: <span className="font-medium text-neutral-700">{correctCat ?? tg.category}</span>
                    {catWrong && <span className="text-red-500"> · 내 선택: {myCat ?? '—'}</span>}
                  </p>
                )}
                {tg.explanation && <p className="text-xs leading-relaxed text-neutral-500">{tg.explanation}</p>}
              </div>
            );
          })}
        </div>
        <ScoreBadge scorePct={response?.score_pct ?? null} isCorrect={response?.is_correct ?? null} />
        <button
          type="button"
          onClick={onNext}
          className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          {step + 1 >= typeTotal
            ? nextType ? `다음 블록: ${DRILL_LABEL[nextType]} →` : '결과 보기 →'
            : '다음 →'}
        </button>
      </>
    );
  }

  return (
    <>
      {p.instruction && <p className="text-sm text-neutral-500">{p.instruction}</p>}

      <div className="rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-800">
        {targets.length > 1 && <span className="mr-1 font-semibold">{cur + 1}/{targets.length}</span>}
        {t?.anchor
          ? <>“<span className="font-semibold">{t.anchor}</span>” {p.mode === 'reference' ? '이(가) 가리키는 대상을' : '이(가) 수식하는 대상을'} 문장에서 선택하세요</>
          : '의미 덩어리를 순서대로 선택하세요'}
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border bg-white p-4">
        {words.map((w, i) => (
          <button
            key={i}
            type="button"
            onClick={() => clickWord(i)}
            className={`rounded-md px-2 py-1 text-sm transition-colors ${wordClass(i)}`}
          >
            {w}
          </button>
        ))}
      </div>

      {!spanLocked ? (
        <div className="flex gap-2">
          {draft && (
            <button type="button" onClick={() => setDraft(null)} className="rounded-xl border px-4 py-2.5 text-sm text-neutral-500 hover:bg-neutral-50">선택 취소</button>
          )}
          <button
            type="button"
            onClick={lockSpan}
            disabled={!draft}
            className="flex-1 rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
          >
            이 구간 확정
          </button>
        </div>
      ) : catNeeded && cats[cur] == null ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-neutral-500">이 구간은 무엇인가요?</p>
          <div className="grid grid-cols-2 gap-2">
            {t.options!.map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={() => setCats((prev) => prev.map((c, idx) => (idx === cur ? o.key : c)))}
                className="rounded-xl border bg-white px-3 py-2.5 text-sm text-neutral-800 hover:border-neutral-400 hover:bg-neutral-50"
              >
                {o.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={resetSpan} className="text-xs text-neutral-400 hover:text-neutral-600">구간 다시 선택</button>
        </div>
      ) : (
        <div className="flex gap-2">
          {cur + 1 < targets.length ? (
            <button
              type="button"
              onClick={() => { setCur(cur + 1); setDraft(null); }}
              className="flex-1 rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              다음 대상 →
            </button>
          ) : (
            <form className="flex-1" onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
              <input type="hidden" name="drill_type" value="identify_categorize" />
              <input type="hidden" name="ic_depth"   value={String(p.depth)} />
              <input type="hidden" name="ic_targets" value={JSON.stringify(targets.map((tg) => ({ span: tg.span, category: tg.category })))} />
              <input type="hidden" name="response_choice" value={JSON.stringify({ spans, cats })} />
              <button
                type="submit"
                disabled={submitting || !allDone}
                className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
              >
                {submitting ? '채점 중...' : '제출'}
              </button>
            </form>
          )}
          <button type="button" onClick={resetSpan} className="rounded-xl border px-4 py-2.5 text-sm text-neutral-500 hover:bg-neutral-50">다시</button>
        </div>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────
// 문장 성분(SVOC) + 수식어 매칭
// ─────────────────────────────────────────────────────────

type SvoFieldAnswer = { accepted: string[] };
type SvoModifierSubtype =
  | 'adjective_word' | 'adverb_word' | 'prepositional_phrase' | 'infinitive_phrase'
  | 'participial_phrase' | 'participial_construction' | 'relative_clause' | 'adverb_clause' | 'other';
type SvoModifierTargetType = 'head_noun' | 'verb_phrase' | 'adjective' | 'adverb' | 'main_clause' | 'sentence';
type SvoModifierAnswer = { span: string; subtype: SvoModifierSubtype; targetType: SvoModifierTargetType; target: string };
type StructureSvoPayload = {
  sentence: string;
  pattern?: string;
  subject?: SvoFieldAnswer;
  verb?: SvoFieldAnswer;
  object?: SvoFieldAnswer;
  complement?: SvoFieldAnswer;
  modifiers?: SvoModifierAnswer[];
};

const SVO_MODIFIER_SUBTYPE_BUTTONS: SvoModifierSubtype[] = [
  'adjective_word', 'adverb_word', 'prepositional_phrase', 'infinitive_phrase',
  'participial_phrase', 'participial_construction', 'relative_clause', 'adverb_clause', 'other',
];

const SVO_MODIFIER_SUBTYPE_LABEL: Record<SvoModifierSubtype, string> = {
  adjective_word: '형용사', adverb_word: '부사', prepositional_phrase: '전치사구',
  infinitive_phrase: 'to부정사구', participial_phrase: '분사구', participial_construction: '분사구문',
  relative_clause: '형용사절', adverb_clause: '부사절', other: '기타',
};

const SVO_MODIFIER_TARGET_LABEL: Record<SvoModifierTargetType, string> = {
  head_noun: '명사(head noun)', verb_phrase: '서술부(verb phrase)', adjective: '형용사', adverb: '부사',
  main_clause: '주절(main clause)', sentence: '문장 전체(sentence)',
};

const SVO_MODIFIER_ALLOWED_TARGETS: Record<SvoModifierSubtype, SvoModifierTargetType[]> = {
  adjective_word: ['head_noun'],
  adverb_word: ['verb_phrase', 'adjective', 'adverb', 'main_clause', 'sentence'],
  prepositional_phrase: ['head_noun', 'verb_phrase', 'adjective', 'adverb', 'main_clause'],
  infinitive_phrase: ['head_noun', 'verb_phrase', 'adjective'],
  participial_phrase: ['head_noun'],
  participial_construction: ['main_clause', 'sentence', 'verb_phrase'],
  relative_clause: ['head_noun'],
  adverb_clause: ['main_clause', 'sentence', 'verb_phrase'],
  other: ['head_noun', 'verb_phrase', 'adjective', 'adverb', 'main_clause', 'sentence'],
};

function svoNormalize(v: string) {
  return v.toLowerCase().replace(/[^\w\s'-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function svoTargetNeedsClick(t: SvoModifierTargetType) {
  return t !== 'main_clause' && t !== 'sentence';
}

type SvoTokenItem =
  | { kind: 'space'; text: string }
  | { kind: 'punct'; text: string }
  | { kind: 'word'; text: string; wordIndex: number };

function svoTokenize(sentence: string): SvoTokenItem[] {
  const raw = sentence.match(/[A-Za-z]+(?:['-][A-Za-z]+)*|\d+|\s+|[^\sA-Za-z\d]/g) ?? [];
  let wordIndex = 0;
  const result: SvoTokenItem[] = [];
  for (const text of raw) {
    if (/^\s+$/.test(text)) { result.push({ kind: 'space', text }); continue; }
    if (/^[A-Za-z]+(?:['-][A-Za-z]+)*$/.test(text)) {
      result.push({ kind: 'word', text, wordIndex });
      wordIndex += 1;
      continue;
    }
    result.push({ kind: 'punct', text });
  }
  return result;
}

type SvoFieldName = 'subject' | 'verb' | 'object' | 'complement';
type SvoValidation = { state: 'idle' | 'correct' | 'wrong'; message: string };

const SVO_FIELD_BUTTON_LABEL: Record<SvoFieldName, string> = {
  subject: 'Subject (S)', verb: 'Verb (V)', object: 'Object (O)', complement: 'Complement (C)',
};

function StructureSvoDrill({
  drill, response, isAnswered, onSubmit, onNext, step, typeTotal, nextType,
}: {
  drill: DrillRow;
  response: ResponseRow | null;
  isAnswered: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  onNext: () => void;
  step: number;
  typeTotal: number;
  nextType: string | null;
}) {
  const p = drill.payload as unknown as StructureSvoPayload;
  const requiredModifiers = useMemo(() => p.modifiers ?? [], [p.modifiers]);

  const tokens = useMemo(() => svoTokenize(p.sentence), [p.sentence]);
  const wordTokens = useMemo(
    () => tokens.filter((t): t is Extract<SvoTokenItem, { kind: 'word' }> => t.kind === 'word'),
    [tokens],
  );

  const [selectionAnchor, setSelectionAnchor] = useState<number | null>(null);
  const [selectionFocus, setSelectionFocus] = useState<number | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [pendingModifier, setPendingModifier] = useState<{
    spanText: string;
    subtype: SvoModifierSubtype;
    targetType: SvoModifierTargetType | null;
  } | null>(null);

  const [fields, setFields] = useState<Record<SvoFieldName, string | null>>({
    subject: null, verb: null, object: null, complement: null,
  });
  const [modifierLinks, setModifierLinks] = useState<Array<{ span: string; subtypeLabel: string; target: string }>>([]);
  const [feedback, setFeedback] = useState<Record<SvoFieldName | 'modifier', SvoValidation>>({
    subject: { state: 'idle', message: '' },
    verb: { state: 'idle', message: '' },
    object: { state: 'idle', message: '' },
    complement: { state: 'idle', message: '' },
    modifier: { state: 'idle', message: '' },
  });
  const [mistakeCount, setMistakeCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    function stop() { setIsSelecting(false); }
    window.addEventListener('pointerup', stop);
    return () => window.removeEventListener('pointerup', stop);
  }, []);

  const selectedRange = useMemo(() => {
    if (selectionAnchor == null || selectionFocus == null) return null;
    return { start: Math.min(selectionAnchor, selectionFocus), end: Math.max(selectionAnchor, selectionFocus) };
  }, [selectionAnchor, selectionFocus]);

  const selectedWords = useMemo(
    () => (selectedRange ? wordTokens.slice(selectedRange.start, selectedRange.end + 1) : []),
    [selectedRange, wordTokens],
  );
  const selectedText = selectedWords.map((w) => w.text).join(' ').trim();

  function clearSelection() {
    setSelectionAnchor(null);
    setSelectionFocus(null);
    setIsSelecting(false);
  }

  // 정답 payload에 실제로 존재하는 성분만 요구 (문장에 목적어/보어가 없으면 생략)
  const requiredFields = (['subject', 'verb', 'object', 'complement'] as SvoFieldName[])
    .filter((f) => (p[f]?.accepted?.length ?? 0) > 0);

  const fieldsDoneCount = requiredFields.filter((f) => fields[f] != null).length;
  const allDone = fieldsDoneCount === requiredFields.length && modifierLinks.length >= requiredModifiers.length;

  function tryField(field: SvoFieldName) {
    if (!selectedText) return;
    const answer = p[field];
    if (!answer?.accepted?.length) {
      setFeedback((prev) => ({ ...prev, [field]: { state: 'wrong', message: '이 문장엔 해당 성분이 없습니다.' } }));
      setMistakeCount((c) => c + 1);
      return;
    }
    const norm = svoNormalize(selectedText);
    const ok = answer.accepted.some((a) => svoNormalize(a) === norm);
    if (ok) {
      setFields((prev) => ({ ...prev, [field]: selectedText }));
      setFeedback((prev) => ({ ...prev, [field]: { state: 'correct', message: '정답' } }));
      clearSelection();
    } else {
      setFeedback((prev) => ({ ...prev, [field]: { state: 'wrong', message: '다시 선택해보세요.' } }));
      setMistakeCount((c) => c + 1);
    }
  }

  function beginModifier(subtype: SvoModifierSubtype) {
    if (!selectedText) return;
    setPendingModifier({ spanText: selectedText, subtype, targetType: null });
    setFeedback((prev) => ({ ...prev, modifier: { state: 'idle', message: '' } }));
  }

  function finalizeModifier(targetType: SvoModifierTargetType, targetText: string) {
    if (!pendingModifier) return;
    const spanNorm = svoNormalize(pendingModifier.spanText);
    const match = requiredModifiers.find((m) => svoNormalize(m.span) === spanNorm);

    if (!match) {
      setFeedback((prev) => ({ ...prev, modifier: { state: 'wrong', message: '이 범위는 수식어 정답 목록에 없습니다.' } }));
      setMistakeCount((c) => c + 1);
      setPendingModifier(null);
      return;
    }

    if (match.subtype !== pendingModifier.subtype) {
      setFeedback((prev) => ({
        ...prev,
        modifier: {
          state: 'wrong',
          message: `이 구문은 ${SVO_MODIFIER_SUBTYPE_LABEL[pendingModifier.subtype]}이 아니라 ${SVO_MODIFIER_SUBTYPE_LABEL[match.subtype]}입니다.`,
        },
      }));
      setMistakeCount((c) => c + 1);
      setPendingModifier(null);
      return;
    }

    const targetOk = match.targetType === targetType
      && (!svoTargetNeedsClick(targetType) || svoNormalize(match.target) === svoNormalize(targetText));

    if (!targetOk) {
      setFeedback((prev) => ({
        ...prev,
        modifier: { state: 'wrong', message: `수식 대상이 정확하지 않습니다. (정답: ${match.target})` },
      }));
      setMistakeCount((c) => c + 1);
      return; // targetType은 유지한 채 다시 클릭할 기회를 준다
    }

    setModifierLinks((prev) =>
      prev.some((l) => svoNormalize(l.span) === spanNorm)
        ? prev // 같은 수식어를 두 번 연결하지 않는다
        : [...prev, { span: match.span, subtypeLabel: SVO_MODIFIER_SUBTYPE_LABEL[match.subtype], target: match.target }],
    );
    setFeedback((prev) => ({ ...prev, modifier: { state: 'correct', message: '정답' } }));
    setPendingModifier(null);
    clearSelection();
  }

  function handleWordPointerDown(wordIndex: number, wordText: string) {
    if (pendingModifier) {
      if (!pendingModifier.targetType) return;
      if (svoTargetNeedsClick(pendingModifier.targetType)) finalizeModifier(pendingModifier.targetType, wordText);
      return;
    }
    setSelectionAnchor(wordIndex);
    setSelectionFocus(wordIndex);
    setIsSelecting(true);
  }

  function handleWordPointerEnter(wordIndex: number) {
    if (!isSelecting || pendingModifier) return;
    setSelectionFocus(wordIndex);
  }

  // ⚠️ 훅은 early return(isAnswered) 보다 위에 있어야 한다 — 제출 직후 훅 개수가 달라지면 화면이 크래시한다
  const remainingModifierTypes = useMemo(() => {
    const linkedSpans = new Set(modifierLinks.map((l) => svoNormalize(l.span)));
    const remaining = requiredModifiers.filter((m) => !linkedSpans.has(svoNormalize(m.span)));
    const counts = new Map<string, number>();
    for (const m of remaining) {
      const label = SVO_MODIFIER_SUBTYPE_LABEL[m.subtype];
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [requiredModifiers, modifierLinks]);

  if (isAnswered) {
    return (
      <>
        <div className="rounded-xl bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-800">{p.sentence}</div>
        {p.pattern && (
          <span className="inline-flex items-center rounded-full bg-violet-100 px-3 py-0.5 text-xs font-semibold text-violet-700">
            {p.pattern}
          </span>
        )}
        <div className="flex flex-wrap gap-2 text-sm">
          {p.subject?.accepted?.[0] && <span className="rounded-lg bg-blue-50 px-2 py-1 text-blue-700">S · {p.subject.accepted[0]}</span>}
          {p.verb?.accepted?.[0] && <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">V · {p.verb.accepted[0]}</span>}
          {p.object?.accepted?.[0] && <span className="rounded-lg bg-orange-50 px-2 py-1 text-orange-700">O · {p.object.accepted[0]}</span>}
          {p.complement?.accepted?.[0] && <span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-700">C · {p.complement.accepted[0]}</span>}
        </div>
        {requiredModifiers.length > 0 && (
          <div className="space-y-1.5">
            {requiredModifiers.map((m, i) => (
              <div key={i} className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-600">
                <span className="font-semibold text-violet-700">[{SVO_MODIFIER_SUBTYPE_LABEL[m.subtype]}]</span> {m.span}
                {' → '}<span className="text-neutral-500">{m.target}</span>
              </div>
            ))}
          </div>
        )}
        <ScoreBadge scorePct={response?.score_pct ?? null} isCorrect={response?.is_correct ?? null} />
        <button
          type="button"
          onClick={onNext}
          className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          {step + 1 >= typeTotal
            ? nextType ? `다음 블록: ${DRILL_LABEL[nextType]} →` : '결과 보기 →'
            : '다음 →'}
        </button>
      </>
    );
  }

  return (
    <>
      {p.pattern && (
        <span className="inline-flex items-center rounded-full bg-violet-100 px-3 py-0.5 text-xs font-semibold text-violet-700">
          {p.pattern}
        </span>
      )}

      {requiredModifiers.length > 0 && (
        <p className="text-xs text-neutral-400">
          관사(a, the)·소유격 한정사(my, our 등)는 수식어로 세지 않아요. 형용사/부사 단어·구·절 단위의 의미 있는 수식어만 찾으면 됩니다.
        </p>
      )}

      <div className="rounded-xl border bg-white p-4">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm leading-8 text-neutral-900">
          {tokens.map((token, index) => {
            if (token.kind === 'space') return <span key={`s-${index}`}>{token.text}</span>;
            if (token.kind === 'punct') return <span key={`p-${index}`} className="px-[1px]">{token.text}</span>;

            const isSelected = selectedRange != null
              && token.wordIndex >= selectedRange.start
              && token.wordIndex <= selectedRange.end;

            return (
              <button
                key={`w-${index}`}
                type="button"
                onPointerDown={() => handleWordPointerDown(token.wordIndex, token.text)}
                onPointerEnter={() => handleWordPointerEnter(token.wordIndex)}
                className={`rounded-md px-1.5 py-0.5 transition select-none ${
                  isSelected ? 'ring-2 ring-violet-400 bg-violet-100 text-violet-900' : 'hover:bg-neutral-100'
                }`}
              >
                {token.text}
              </button>
            );
          })}
        </div>
      </div>

      {selectedText && !pendingModifier && (
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm font-semibold text-violet-900">선택 범위: {selectedText}</div>
            <button
              type="button"
              onClick={clearSelection}
              className="rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs text-violet-700 hover:bg-violet-100"
            >
              해제
            </button>
          </div>

          <div className="mt-3">
            <div className="text-xs font-semibold text-neutral-700">문장 성분</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(['subject', 'verb', 'object', 'complement'] as SvoFieldName[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => tryField(f)}
                  className="rounded-full border bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  {SVO_FIELD_BUTTON_LABEL[f]}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <div className="text-xs font-semibold text-neutral-700">수식어 유형</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {SVO_MODIFIER_SUBTYPE_BUTTONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => beginModifier(s)}
                  className="rounded-full border bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  {SVO_MODIFIER_SUBTYPE_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {pendingModifier && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="text-sm font-semibold text-amber-900">
            [{SVO_MODIFIER_SUBTYPE_LABEL[pendingModifier.subtype]}] {pendingModifier.spanText}
          </div>

          {!pendingModifier.targetType ? (
            <>
              <div className="mt-1 text-sm text-amber-800">수식 대상 종류를 먼저 고르세요.</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {SVO_MODIFIER_ALLOWED_TARGETS[pendingModifier.subtype].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPendingModifier((prev) => (prev ? { ...prev, targetType: t } : prev))}
                    className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                  >
                    {SVO_MODIFIER_TARGET_LABEL[t]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPendingModifier(null)}
                  className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                >
                  취소
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mt-1 text-sm text-amber-800">
                {svoTargetNeedsClick(pendingModifier.targetType)
                  ? `${SVO_MODIFIER_TARGET_LABEL[pendingModifier.targetType]}에 해당하는 단어를 문장에서 클릭하세요.`
                  : '아래 버튼을 눌러 확정하세요.'}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {!svoTargetNeedsClick(pendingModifier.targetType) && (
                  <button
                    type="button"
                    onClick={() => finalizeModifier(pendingModifier.targetType!, SVO_MODIFIER_TARGET_LABEL[pendingModifier.targetType!])}
                    className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                  >
                    {SVO_MODIFIER_TARGET_LABEL[pendingModifier.targetType]}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPendingModifier((prev) => (prev ? { ...prev, targetType: null } : prev))}
                  className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                >
                  대상 다시 선택
                </button>
                <button
                  type="button"
                  onClick={() => setPendingModifier(null)}
                  className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                >
                  취소
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {feedback.modifier.state === 'wrong' && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {feedback.modifier.message}
        </div>
      )}

      <div className="grid gap-2 md:grid-cols-2">
        {requiredFields.map((f) => (
          <div
            key={f}
            className={`rounded-xl border px-3 py-2 text-sm ${
              fields[f] ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-neutral-200 bg-neutral-50 text-neutral-400'
            }`}
          >
            <span className="text-xs font-semibold uppercase">{f}</span>
            <div>{fields[f] ?? '아직 선택 안 함'}</div>
            {feedback[f].state === 'wrong' && (
              <div className="mt-1 text-xs text-rose-600">{feedback[f].message}</div>
            )}
          </div>
        ))}
      </div>

      {requiredModifiers.length > 0 && (
        <div className="rounded-xl border bg-neutral-50 p-3">
          <div className="text-xs font-semibold text-neutral-700">
            수식어 연결 ({modifierLinks.length}/{requiredModifiers.length})
          </div>
          {remainingModifierTypes.length > 0 && (
            <div className="mt-1 text-xs text-neutral-500">
              남은 수식어 유형 · {remainingModifierTypes.map(([label, n]) => `${label} ${n}개`).join(', ')}
            </div>
          )}
          <div className="mt-2 space-y-1.5">
            {modifierLinks.length === 0 ? (
              <div className="rounded-lg border border-dashed bg-white px-2 py-2 text-xs text-neutral-400">
                아직 연결된 수식어가 없습니다.
              </div>
            ) : (
              modifierLinks.map((l, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-lg border bg-white px-2 py-1.5 text-xs text-neutral-700">
                  <span>[{l.subtypeLabel}] {l.span} → {l.target}</span>
                  <button
                    type="button"
                    onClick={() => setModifierLinks((prev) => prev.filter((_, idx) => idx !== i))}
                    aria-label="이 수식어 연결 해제"
                    className="shrink-0 rounded-md px-1.5 py-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    ✕
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <form onSubmit={async (e) => { setSubmitting(true); await onSubmit(e); setSubmitting(false); }}>
        <input type="hidden" name="drill_type" value="structure_svo" />
        <input type="hidden" name="mistake_count" value={String(mistakeCount)} />
        <input type="hidden" name="response_choice" value={JSON.stringify({ fields, modifiers: modifierLinks })} />
        <button
          type="submit"
          disabled={!allDone || submitting}
          className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-40"
        >
          {submitting ? '채점 중...' : allDone ? '제출' : `남은 항목 ${requiredFields.length + requiredModifiers.length - (fieldsDoneCount + modifierLinks.length)}개`}
        </button>
      </form>
    </>
  );
}

// ─────────────────────────────────────────────────────────
// 작문 지문 누적 표시
// ─────────────────────────────────────────────────────────

function scoreRing(scorePct: number | null, isCorrect: boolean | null) {
  if (isCorrect === null) return 'bg-neutral-200';
  if (scorePct === null)  return isCorrect ? 'bg-emerald-500' : 'bg-red-500';
  if (scorePct >= 80)     return 'bg-emerald-500';
  if (scorePct >= 70)     return 'bg-emerald-400';
  if (scorePct >= 50)     return 'bg-amber-400';
  return 'bg-red-500';
}

function missingWords(model: string, student: string): Set<string> {
  const sw = new Set(
    student.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter((w) => w.length >= 3),
  );
  return new Set(
    model.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/)
      .filter((w) => w.length >= 3 && !sw.has(w)),
  );
}

function tokenize(model: string, student: string | null) {
  const missing = student ? missingWords(model, student) : new Set<string>();
  return model.split(/(\s+)/).map((tok) => ({
    tok,
    wrong: missing.has(tok.toLowerCase().replace(/[^a-z]/g, '')),
  }));
}

function PassageProgress({
  writingDrills,
  writingResponseMap,
  currentDrillId,
}: {
  writingDrills: Array<{ id: string; order_index: number; payload: { answerEn: string; koPrompt: string } }>;
  writingResponseMap: Map<string, { response_text: string | null; is_correct: boolean | null; score_pct: number | null }>;
  currentDrillId: string | null;
}) {
  const answered = writingDrills.filter((d) => writingResponseMap.has(d.id));
  if (answered.length === 0) return null;

  return (
    <details className="group" open={false}>
      <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl border bg-white px-4 py-3 hover:bg-neutral-50 select-none">
        <span className="text-xs font-semibold text-neutral-700">작문 진행 현황</span>
        <span className="text-xs text-neutral-400">
          {answered.length} / {writingDrills.length} 문장 완료 · 펼쳐보기 ▾
        </span>
      </summary>
      <div className="mt-2 rounded-2xl border bg-white divide-y overflow-hidden">
        {writingDrills.map((d, i) => {
          const res       = writingResponseMap.get(d.id) ?? null;
          const isCurrent = d.id === currentDrillId;
          const tokens    = res ? tokenize(d.payload.answerEn, res.response_text) : null;
          const ring      = scoreRing(res?.score_pct ?? null, res?.is_correct ?? null);
          return (
            <div key={d.id} className={`flex items-start gap-3 px-4 py-3 ${isCurrent ? 'bg-neutral-50' : ''}`}>
              <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                <span className="text-xs text-neutral-400 w-4 text-right">{i + 1}</span>
                <span className={`h-2 w-2 rounded-full shrink-0 ${ring}`} />
              </div>
              <p className="text-sm leading-relaxed text-neutral-700 flex-1">
                {isCurrent && !res ? (
                  <span className="text-neutral-300 italic">작성 중...</span>
                ) : tokens ? (
                  tokens.map(({ tok, wrong }, j) =>
                    wrong
                      ? <strong key={j} className="font-bold text-red-500">{tok}</strong>
                      : <span key={j}>{tok}</span>
                  )
                ) : (
                  <span className="text-neutral-300 italic">미제출</span>
                )}
              </p>
              {res?.score_pct !== null && res?.score_pct !== undefined && (
                <span className={`shrink-0 text-xs font-semibold ${(res.score_pct ?? 0) >= 70 ? 'text-emerald-600' : 'text-red-500'}`}>
                  {res.score_pct}점
                </span>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}
