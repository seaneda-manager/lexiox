'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { sentenceWords } from '@/lib/hi-naesin/writingTargets';
import type { ExamKind } from '@/lib/hi-naesin/examWriting';
import { redoCompositionAction, submitExamWritingAction } from './actions';

export type ExamView = {
  id: string;
  kind: ExamKind;
  sourceLabel: string;
  context: string;
  frame: string;
  blanks: Array<{ label: string; wordCount: number; given: string[] }>;
  result: { answers: Record<string, string>; score: number; feedback: string; modelEn: string; modelKo: string } | null;
};

export default function ExamPractice({ view, nextId }: { view: ExamView; nextId: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const isRewrite = view.kind === 'rewrite';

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
  const complete = view.blanks.every((b) => answers[b.label]?.trim());

  return (
    <div className="space-y-4">
      <div className={box}>
        <p className="text-xs text-neutral-400">{view.sourceLabel}</p>
        <p className="text-sm font-semibold text-neutral-900">
          {isRewrite
            ? '글의 흐름에 맞도록 주어진 어구를 변형 없이 모두 사용하여 빈칸의 문장을 완성하시오.'
            : '글의 내용을 한 문장으로 요약할 때, 빈칸에 들어갈 말을 조건에 맞게 영어로 쓰시오.'}
        </p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">{view.context}</p>
        {!isRewrite && (
          <p className="rounded-lg border border-neutral-300 p-3 text-sm leading-relaxed">
            {view.frame.replace(/\{([AB])\}/g, '____($1)____')}
          </p>
        )}
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {view.blanks.map((b) => {
        const value = view.result ? view.result.answers[b.label] ?? '' : answers[b.label] ?? '';
        const count = sentenceWords(value).length;
        return (
          <div key={b.label} className={box}>
            <p className="text-sm font-semibold">
              {isRewrite ? '조건' : `빈칸 (${b.label})`} · {b.wordCount}단어
              <span className="ml-2 text-xs font-normal text-neutral-500">
                {isRewrite ? '제시어 변형 불가' : '제시어를 모두 사용, 어형 변화·접두어 가능'}
              </span>
            </p>
            <div className="flex flex-wrap gap-1.5 rounded-lg bg-neutral-50 p-3">
              {b.given.map((w, i) => (
                <span key={i} className="rounded border border-neutral-200 bg-white px-2 py-0.5 text-sm">{w}</span>
              ))}
            </div>
            {view.result ? (
              <p className="text-sm">내 답: {value}</p>
            ) : (
              <>
                <textarea value={value} rows={2} spellCheck={false} autoCorrect="off" autoCapitalize="off"
                  onChange={(e) => setAnswers((p) => ({ ...p, [b.label]: e.target.value }))}
                  className="w-full rounded-lg border border-neutral-200 p-3 text-sm" />
                <p className={`text-xs ${count === b.wordCount ? 'text-emerald-700' : 'text-neutral-400'}`}>
                  {count} / {b.wordCount}단어
                </p>
              </>
            )}
          </div>
        );
      })}

      {view.result ? (
        <div className={box}>
          <p className="text-sm text-emerald-700">모범 답안: {view.result.modelEn}</p>
          <p className="text-sm text-neutral-600">{view.result.modelKo}</p>
          <p className="text-sm text-neutral-500">{view.result.score}점 · {view.result.feedback}</p>
          <div className="flex gap-3">
            <button className="rounded-lg border border-neutral-200 px-4 py-2 text-sm" disabled={pending}
              onClick={() => { setAnswers({}); run(() => redoCompositionAction(view.id)); }}>
              다시 풀기
            </button>
            <Link className={button} href={nextId ? `/hi-naesin/writing?t=${nextId}` : '/hi-naesin/writing'}>
              {nextId ? '다음 문장' : '목록으로'}
            </Link>
          </div>
        </div>
      ) : (
        <button className={button} disabled={pending || !complete}
          onClick={() => run(() => submitExamWritingAction(view.id, answers))}>
          {pending ? '채점 중…' : '답안 제출'}
        </button>
      )}
    </div>
  );
}
