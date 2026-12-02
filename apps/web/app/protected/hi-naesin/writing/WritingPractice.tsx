'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { LEVELS, LEVEL_INFO, PASS_SCORE, type WritingLevel } from '@/lib/hi-naesin/writingTargets';
import {
  choosePartAction, redoCompositionAction, retryTargetAction, submitCompositionAction, submitTranslationAction,
} from './actions';

export type PracticeView = {
  id: string;
  kind: 'original' | 'summary';
  sentenceEn: string;
  sourceLabel: string;
  passageText: string;
  translation: { text: string; score: number; feedback: string; modelKo: string } | null;
  parts: Array<{ en: string; options: string[]; result: { chosen: number; correct: number } | null }>;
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
        {composing && !view.composition ? (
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

      {view.translation && !(composing && !view.composition) && (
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

      {composing && (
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
          {canLevelUp ? (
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
            onClick={() => { setKo(''); setEn(''); run(() => retryTargetAction(view.id)); }}>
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
