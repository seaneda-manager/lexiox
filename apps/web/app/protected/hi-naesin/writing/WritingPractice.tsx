'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  LEVELS, LEVEL_INFO, PASS_SCORE, hideStart, normalizeSentence, shuffledBank, type WritingChunk, type WritingLevel,
} from '@/lib/hi-naesin/writingTargets';
import {
  choosePartAction, redoCompositionAction, retryTargetAction, submitCompositionAction, submitFreeCompositionAction,
  submitTranslationAction,
} from './actions';

export type PracticeView = {
  id: string;
  kind: 'original' | 'summary';
  sentenceEn: string;
  sourceLabel: string;
  passageText: string;
  translation: { text: string; score: number; feedback: string; modelKo: string } | null;
  parts: Array<{ en: string; options: string[]; result: { chosen: number; correct: number } | null }>;
  /** 5단계(청크) 흐름이 있는 문장. chunks/orderNote 는 해석을 제출한 뒤에만 채워진다. */
  chunkFlow: boolean;
  chunks: WritingChunk[] | null;
  orderNote: string | null;
  promptKo: string;
  banks: Array<{ level: WritingLevel; words: string[] | null }>;
  passedLevel: WritingLevel | null;
  composition: { text: string; score: number; feedback: string; modelEn: string; level: WritingLevel } | null;
};

export default function WritingPractice({ view, nextId }: { view: PracticeView; nextId: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [ko, setKo] = useState('');
  const [en, setEn] = useState('');
  const [level, setLevel] = useState<WritingLevel>(view.passedLevel ?? 'easy');
  const words = view.banks.find((b) => b.level === level)?.words ?? null;
  const done = view.composition;
  const nextLevel = done && done.score >= PASS_SCORE ? LEVELS[LEVELS.indexOf(done.level) + 1] : undefined;
  const canLevelUp = !!nextLevel && !!view.banks.find((b) => b.level === nextLevel)?.words;

  const partsDone = view.parts.every((p) => p.result);
  const composing = !!view.translation && partsDone;
  const [runKey, setRunKey] = useState(0); // 처음부터 다시 풀 때 5단계 진행 상태를 비운다

  function run(task: () => Promise<object>) {
    setError('');
    start(async () => {
      try {
        const result = await task();
        if ('error' in result) setError(String(result.error));
        router.refresh();
      } catch {
        setError('처리하지 못했습니다. 다시 시도해 주세요.');
      }
    });
  }

  const box = 'rounded-xl border border-neutral-200 bg-white p-4 space-y-3';
  const button = 'rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40';

  return (
    <div className="space-y-4">
      <div className={box}>
        <p className="text-xs text-neutral-400">{view.sourceLabel}</p>
        {/* 영작 중에는 정답 문장을 가린다 */}
        {view.chunkFlow && !view.composition ? (
          <p className="text-sm text-neutral-500">배열·작문하는 동안 영어 문장과 지문을 가립니다. 4단계에서 문장을 확인해요.</p>
        ) : composing && !view.composition ? (
          <p className="text-sm text-neutral-500">영작하는 동안 문장과 지문을 가립니다.</p>
        ) : (
          <>
            {view.kind === 'summary' && <p className="text-xs font-semibold text-sky-700">지문 요약 문장</p>}
            <p className="text-lg leading-relaxed text-neutral-900">{view.sentenceEn}</p>
            <details className="text-sm text-neutral-600">
              <summary className="cursor-pointer">지문 보기</summary>
              <p className="mt-2 whitespace-pre-wrap leading-relaxed">{view.passageText}</p>
            </details>
          </>
        )}
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className={box}>
        <h2 className="font-semibold">1. 해석하기</h2>
        {view.translation ? (
          <div className="space-y-1 text-sm">
            <p>내 해석: {view.translation.text}</p>
            <p className="text-emerald-700">모범 해석: {view.translation.modelKo}</p>
            <p className="text-neutral-500">{view.translation.score}점 · {view.translation.feedback}</p>
          </div>
        ) : (
          <>
            <textarea value={ko} onChange={(e) => setKo(e.target.value)} rows={3}
              className="w-full rounded-lg border border-neutral-200 p-3 text-sm" placeholder="우리말로 해석하세요" />
            <button className={button} disabled={pending || !ko.trim()}
              onClick={() => run(() => submitTranslationAction(view.id, ko))}>
              {pending ? '채점 중…' : '해석 제출'}
            </button>
          </>
        )}
      </div>

      {view.chunkFlow && view.translation && view.chunks && (
        <ChunkSteps
          key={runKey}
          view={view}
          chunks={view.chunks}
          orderNote={view.orderNote ?? ''}
          box={box}
          button={button}
          pending={pending}
          run={run}
        />
      )}

      {!view.chunkFlow && view.translation && !(composing && !view.composition) && (
        <div className={box}>
          <h2 className="font-semibold">2. 부분별 해설 고르기</h2>
          {view.parts.map((p, i) => (
            <div key={i} className="space-y-1.5">
              <p className="text-sm font-semibold text-neutral-900">{p.en}</p>
              {p.options.map((o, j) => {
                const r = p.result;
                const cls = !r ? 'border-neutral-200 hover:bg-neutral-50'
                  : j === r.correct ? 'border-emerald-500 bg-emerald-50'
                  : j === r.chosen ? 'border-red-400 bg-red-50'
                  : 'border-neutral-100 text-neutral-400';
                return (
                  <button key={j} disabled={!!r || pending}
                    onClick={() => run(() => choosePartAction(view.id, i, j))}
                    className={`block w-full rounded-lg border p-2.5 text-left text-sm ${cls}`}>
                    {o}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {!view.chunkFlow && composing && (
        <div className={box}>
          <h2 className="font-semibold">3. 영작하기</h2>
          {view.passedLevel && <p className="text-xs text-sky-700">통과한 최고 난이도: {LEVEL_INFO[view.passedLevel].label}</p>}
          <p className="text-sm">{view.promptKo}</p>
          {view.composition ? (
            <div className="space-y-1 text-sm">
              <p className="text-xs text-neutral-500">난이도 {LEVEL_INFO[view.composition.level].label}</p>
              <p>내 문장: {view.composition.text}</p>
              <p className="text-emerald-700">원문: {view.composition.modelEn}</p>
              <p className="text-neutral-500">{view.composition.score}점 · {view.composition.feedback}</p>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                {view.banks.map((b) => (
                  <button key={b.level} type="button" disabled={!b.words || pending} onClick={() => setLevel(b.level)}
                    className={`rounded-full border px-4 py-1 text-sm disabled:opacity-30 ${level === b.level ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-800' : 'border-neutral-200 text-neutral-600'}`}>
                    {LEVEL_INFO[b.level].label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-neutral-500">{LEVEL_INFO[level].guide}</p>
              <div className="flex flex-wrap gap-1.5 rounded-lg bg-neutral-50 p-3">
                {words?.map((w, i) => (
                  <span key={i} className="rounded border border-neutral-200 bg-white px-2 py-0.5 text-sm">{w}</span>
                ))}
              </div>
              <textarea value={en} onChange={(e) => setEn(e.target.value)} rows={3} spellCheck={false}
                autoCorrect="off" autoCapitalize="off"
                className="w-full rounded-lg border border-neutral-200 p-3 text-sm" />
              <button className={button} disabled={pending || !en.trim() || !words}
                onClick={() => run(() => submitCompositionAction(view.id, en, level))}>
                {pending ? '채점 중…' : '영작 제출'}
              </button>
            </>
          )}
        </div>
      )}

      {view.composition && (
        <div className="flex flex-wrap gap-3">
          {view.chunkFlow ? (
            <button className="rounded-lg border border-neutral-200 px-4 py-2 text-sm" disabled={pending}
              onClick={() => run(() => redoCompositionAction(view.id))}>
              전체 문장만 다시 쓰기
            </button>
          ) : canLevelUp ? (
            <button className={button} disabled={pending}
              onClick={() => { setEn(''); setLevel(nextLevel!); run(() => redoCompositionAction(view.id)); }}>
              난이도 {LEVEL_INFO[nextLevel!].label} 도전
            </button>
          ) : (
            <button className="rounded-lg border border-neutral-200 px-4 py-2 text-sm" disabled={pending}
              onClick={() => { setEn(''); run(() => redoCompositionAction(view.id)); }}>
              영작만 다시
            </button>
          )}
          <button className="rounded-lg border border-neutral-200 px-4 py-2 text-sm" disabled={pending}
            onClick={() => { setKo(''); setEn(''); setRunKey((k) => k + 1); run(() => retryTargetAction(view.id)); }}>
            처음부터 다시
          </button>
          <Link className={button} href={nextId ? `/hi-naesin/writing?t=${nextId}` : '/hi-naesin/writing'}>
            {nextId ? '다음 문장' : '목록으로'}
          </Link>
        </div>
      )}
    </div>
  );
}

// ── 5단계 흐름: 2 청크 배열 → 3 청크 빌딩 → 4 배열 논리 설명 → 5 전체 문장 building ─────────────
function ChunkSteps({
  view, chunks, orderNote, box, button, pending, run,
}: {
  view: PracticeView; chunks: WritingChunk[]; orderNote: string; box: string; button: string; pending: boolean;
  run: (task: () => Promise<object>) => void;
}) {
  const finished = !!view.composition;
  const [stage, setStage] = useState<2 | 3 | 4 | 5>(finished ? 5 : 2);
  // 첫 어구의 대문자가 시작 힌트가 되지 않게 보여 준다
  const shown = hideStart(chunks.map((c) => c.en));
  const [mixed] = useState(() => shuffledBank(chunks.map((_, i) => String(i)), view.id).map(Number));
  const [picked, setPicked] = useState<number[]>([]);
  const [arranged, setArranged] = useState<'idle' | 'wrong' | 'right'>('idle');
  const [typed, setTyped] = useState<string[]>(() => chunks.map(() => ''));
  const [checked, setChecked] = useState(false);
  const [free, setFree] = useState('');

  const remaining = mixed.filter((i) => !picked.includes(i));
  const correctOrder = chunks.map((_, i) => i);
  const checkArrange = () => {
    // 같은 어구가 두 번 나오는 경우도 있으므로 위치가 아니라 글자로 비교한다
    const ok = picked.every((idx, pos) => normalizeSentence(chunks[idx].en) === normalizeSentence(chunks[pos].en));
    setArranged(ok ? 'right' : 'wrong');
  };
  const chipCls = 'rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm hover:bg-neutral-50';

  return (
    <>
      {/* 2. 청크 배열 */}
      <div className={box}>
        <h2 className="font-semibold">2. 청크 배열 — 문장 완성하기</h2>
        <p className="text-sm text-neutral-600">{view.promptKo}</p>
        <div className="min-h-[3rem] rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-2">
          <div className="flex flex-wrap gap-1.5">
            {picked.length === 0 && <span className="text-xs text-neutral-400">아래 어구를 순서대로 눌러 문장을 만드세요</span>}
            {picked.map((idx, pos) => (
              <button key={pos} type="button" disabled={arranged === 'right'} className={chipCls}
                onClick={() => { setPicked((p) => p.filter((_, k) => k !== pos)); setArranged('idle'); }}>
                {shown[idx]}
              </button>
            ))}
          </div>
        </div>
        {arranged !== 'right' && (
          <div className="flex flex-wrap gap-1.5">
            {remaining.map((idx) => (
              <button key={idx} type="button" className={`${chipCls} bg-sky-50`}
                onClick={() => { setPicked((p) => [...p, idx]); setArranged('idle'); }}>
                {shown[idx]}
              </button>
            ))}
          </div>
        )}
        {arranged === 'wrong' && (
          <div className="space-y-1.5">
            <p className="text-sm text-red-600">순서가 달라요. 눌러서 빼고 다시 배열해 보세요.</p>
            <button type="button" className="text-xs text-neutral-500 underline"
              onClick={() => { setPicked(correctOrder); setArranged('right'); }}>
              정답 보기
            </button>
          </div>
        )}
        {arranged === 'right' && <p className="text-sm font-semibold text-emerald-700">✓ 문장이 완성됐어요.</p>}
        {arranged !== 'right' && (
          <button className={button} disabled={picked.length !== chunks.length} onClick={checkArrange}>배열 확인</button>
        )}
        {arranged === 'right' && stage === 2 && (
          <button className={button} onClick={() => setStage(3)}>다음: 청크 빌딩</button>
        )}
      </div>

      {/* 3. 청크 빌딩 */}
      {stage >= 3 && (
        <div className={box}>
          <h2 className="font-semibold">3. 청크 빌딩 — 어구별로 영어로 쓰기</h2>
          <p className="text-xs text-neutral-500">한글 뜻을 보고 그 어구를 영어로 써 보세요. 맞는 표현이 여러 개일 수 있어서, 확인하면 내 답과 모범 답안을 나란히 보여 줍니다.</p>
          {chunks.map((c, i) => (
            <div key={i} className="space-y-1">
              <p className="text-sm font-semibold text-neutral-800">{i + 1}. {c.ko}</p>
              <input value={typed[i]} disabled={checked} spellCheck={false} autoCorrect="off" autoCapitalize="off"
                onChange={(e) => setTyped((t) => t.map((v, k) => (k === i ? e.target.value : v)))}
                className="w-full rounded-lg border border-neutral-200 p-2 text-sm" />
              {checked && (
                <div className="grid gap-1 rounded-lg bg-neutral-50 p-2 text-sm sm:grid-cols-2">
                  <p><span className="text-xs text-neutral-500">내 답 </span>{typed[i]}</p>
                  <p><span className="text-xs text-neutral-500">모범 답안 </span><span className="font-semibold text-emerald-700">{c.en}</span></p>
                </div>
              )}
            </div>
          ))}
          {!checked ? (
            <button className={button} disabled={typed.some((t) => !t.trim())} onClick={() => setChecked(true)}>모범 답안과 비교</button>
          ) : stage === 3 ? (
            <button className={button} onClick={() => setStage(4)}>다음: 배열 논리 설명</button>
          ) : null}
        </div>
      )}

      {/* 4. 배열 논리 설명 (학생 입력 없음) */}
      {stage >= 4 && (
        <div className={box}>
          <h2 className="font-semibold">4. 왜 이 순서일까? — 배열 논리</h2>
          <div className="flex flex-wrap items-start gap-1.5">
            {chunks.map((c, i) => (
              <div key={i} className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-center">
                <p className="text-sm font-semibold text-neutral-900">{c.en}</p>
                <p className="text-xs text-neutral-500">{c.ko}</p>
              </div>
            ))}
          </div>
          <p className="whitespace-pre-wrap rounded-lg bg-sky-50 p-3 text-sm leading-relaxed text-sky-900">{orderNote}</p>
          {stage === 4 && <button className={button} onClick={() => setStage(5)}>다음: 전체 문장 쓰기</button>}
        </div>
      )}

      {/* 5. 전체 문장 building */}
      {stage >= 5 && (
        <div className={box}>
          <h2 className="font-semibold">5. 전체 문장 쓰기</h2>
          <p className="text-sm">{view.promptKo}</p>
          {view.composition ? (
            <div className="space-y-1 text-sm">
              <p>내 문장: {view.composition.text}</p>
              <p className="text-emerald-700">원문: {view.composition.modelEn}</p>
              <p className="text-neutral-500">{view.composition.score}점 · {view.composition.feedback}</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-neutral-500">힌트 없이 위 한글 문장을 영어로 쓰세요.</p>
              <textarea value={free} onChange={(e) => setFree(e.target.value)} rows={3} spellCheck={false}
                autoCorrect="off" autoCapitalize="off"
                className="w-full rounded-lg border border-neutral-200 p-3 text-sm" />
              <button className={button} disabled={pending || !free.trim()}
                onClick={() => run(() => submitFreeCompositionAction(view.id, free))}>
                {pending ? '채점 중…' : '제출'}
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
