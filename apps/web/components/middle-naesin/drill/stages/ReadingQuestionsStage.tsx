'use client';

// More Reading 문제 풀이(5지선다 + 서술형). 채점은 화면에서 한다(중학 드릴의 다른 단계와 같은 방식).
import { useState } from 'react';
import type { EssayQuestion, McqQuestion, ReadingQuestion } from '@/lib/middle-naesin/readingQuestions';
import { normalizeSentence } from '@/lib/hi-naesin/writingTargets';

const CIRCLED = ['①', '②', '③', '④', '⑤'];
const MARK_SPLIT = /(⟦\d+\|[^⟧]*⟧)/g;
const MARK_ONE = /^⟦(\d+)\|([^⟧]*)⟧$/;

function Marked({ text }: { text: string }) {
  return (
    <>
      {text.split(MARK_SPLIT).map((part, i) => {
        const m = MARK_ONE.exec(part);
        if (!m) return <span key={i}>{part}</span>;
        const n = Number(m[1]);
        return (
          <span key={i}>
            <sup className="mr-0.5 font-bold text-neutral-500">{CIRCLED[n - 1] ?? n}</sup>
            <span className="underline decoration-2 underline-offset-4">{m[2]}</span>
          </span>
        );
      })}
    </>
  );
}

function Mcq({ q, showAnswer }: { q: McqQuestion; showAnswer: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [reasonPick, setReasonPick] = useState<number | null>(null);
  const [reasonDone, setReasonDone] = useState(false);
  const revealed = done || showAnswer;
  const markedChoices = q.choices.every((c) => CIRCLED.includes(c)); // 밑줄형은 보기가 번호뿐
  const v = q.view;
  const body = v.markedPassage ?? v.passage ?? null;
  const reasonShown = !!q.reason && (done || showAnswer);
  const notesVisible = revealed && (!q.reason || reasonDone || showAnswer);

  return (
    <div className="space-y-3">
      <div className="whitespace-pre-line rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm leading-7 text-neutral-800">
        {v.fixedSegment && (
          <div className="mb-3">
            <p className="mb-1 text-xs font-semibold text-neutral-400">주어진 글</p>
            {v.fixedSegment.text}
          </div>
        )}
        {v.segments?.map((s) => (
          <p key={s.id} className="mb-2">
            <span className="mr-1 font-bold">({s.id})</span>
            {s.text}
          </p>
        ))}
        {body && <Marked text={body} />}
        {v.summaryTemplate && (
          <div className="mt-4 rounded-lg border border-neutral-200 bg-white p-3">
            <p className="mb-1 text-xs font-semibold text-neutral-400">요약문</p>
            {v.summaryTemplate}
          </div>
        )}
      </div>

      <div className="space-y-2">
        {q.choices.map((c, i) => {
          const isAnswer = revealed && i === q.answerIndex;
          const isWrong = done && picked === i && i !== q.answerIndex;
          return (
            <button
              key={i}
              type="button"
              disabled={done}
              onClick={() => setPicked(i)}
              className={[
                'flex w-full items-start gap-2 rounded-xl border px-4 py-2.5 text-left text-sm',
                isAnswer
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : isWrong
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : picked === i
                      ? 'border-neutral-900 bg-neutral-100'
                      : 'border-neutral-200 bg-white hover:bg-neutral-50',
              ].join(' ')}
            >
              <span className="font-bold">{CIRCLED[i] ?? i + 1}</span>
              {!markedChoices && <span>{c}</span>}
              {notesVisible && q.choiceNotes?.[i] && (
                <span className="ml-auto max-w-[60%] text-xs font-normal text-neutral-500">{q.choiceNotes[i]}</span>
              )}
            </button>
          );
        })}
      </div>

      {!done && !showAnswer && (
        <button
          type="button"
          disabled={picked === null}
          onClick={() => setDone(true)}
          className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          정답 확인
        </button>
      )}
      {done && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${picked === q.answerIndex ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'}`}
        >
          {picked === q.answerIndex ? '✓ 정답이에요' : '✗ 오답이에요'}
        </div>
      )}

      {reasonShown && q.reason && (
        <div className="space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
          <p className="text-sm font-semibold text-indigo-900">이 문제의 정답은 왜 정답일까요?</p>
          {q.reason.options.map((r, i) => {
            const right = (reasonDone || showAnswer) && i === q.reason!.correct;
            const wrongMine = reasonDone && reasonPick === i && i !== q.reason!.correct;
            return (
              <button
                key={i}
                type="button"
                disabled={reasonDone || showAnswer}
                onClick={() => setReasonPick(i)}
                className={[
                  'w-full rounded-lg border px-3 py-2 text-left text-sm',
                  right
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : wrongMine
                      ? 'border-red-300 bg-red-50 text-red-800'
                      : reasonPick === i
                        ? 'border-indigo-500 bg-white'
                        : 'border-indigo-100 bg-white hover:bg-indigo-50',
                ].join(' ')}
              >
                {r}
              </button>
            );
          })}
          {!reasonDone && !showAnswer && (
            <button
              type="button"
              disabled={reasonPick === null}
              onClick={() => setReasonDone(true)}
              className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              이유 확인
            </button>
          )}
        </div>
      )}

      {revealed && (!q.reason || reasonDone || showAnswer) && q.explanation && (
        <div className="rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3">
          <p className="mb-1 text-xs font-semibold text-neutral-500">해설</p>
          <p className="text-sm text-neutral-700">{q.explanation}</p>
        </div>
      )}
    </div>
  );
}

function Essay({ q, showAnswer }: { q: EssayQuestion; showAnswer: boolean }) {
  const [vals, setVals] = useState<string[]>(() => q.blanks.map(() => ''));
  const [done, setDone] = useState(false);
  const revealed = done || showAnswer;
  const rewrite = q.essayKind === 'rewrite';

  return (
    <div className="space-y-3">
      {q.context && (
        <div className="whitespace-pre-line rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm leading-7 text-neutral-800">
          {q.context}
        </div>
      )}
      {!rewrite && q.frame && (
        <div className="rounded-xl border border-neutral-200 bg-white p-3 text-sm leading-7">{q.frame}</div>
      )}

      {q.blanks.map((b, i) => {
        const ok = revealed && normalizeSentence(vals[i]) === normalizeSentence(b.answer);
        return (
          <div key={b.label} className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <span className="text-xs font-semibold text-neutral-500">{q.blanks.length > 1 ? `(${b.label}) ` : ''}{rewrite ? '어구' : '제시어'}</span>
              {b.bank.map((w, k) => (
                <span key={k} className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs text-sky-800">
                  {w}
                </span>
              ))}
            </div>
            <textarea
              rows={2}
              disabled={revealed}
              value={vals[i]}
              onChange={(e) => setVals((p) => p.map((x, k) => (k === i ? e.target.value : x)))}
              placeholder="답을 입력하세요"
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-neutral-200"
            />
            {revealed && (
              <div className={`rounded-lg border px-3 py-2 text-sm ${ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
                {ok ? '✓ 정답과 같아요: ' : '모범 답안: '}
                <span className="font-semibold">{b.answer}</span>
              </div>
            )}
          </div>
        );
      })}

      {!revealed && (
        <button
          type="button"
          onClick={() => setDone(true)}
          className="w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-semibold text-white"
        >
          모범 답안 확인
        </button>
      )}
      {revealed && (
        <div className="space-y-1 rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
          <p><span className="text-xs font-semibold text-neutral-500">완성 문장 </span>{q.sentenceEn}</p>
          <p><span className="text-xs font-semibold text-neutral-500">해석 </span>{q.translationKo}</p>
          {q.explanation && <p className="text-xs text-neutral-500">{q.explanation}</p>}
          <p className="text-xs text-neutral-400">철자·어형이 조금 달라도 뜻이 맞으면 선생님과 함께 확인해 보세요.</p>
        </div>
      )}
    </div>
  );
}

export default function ReadingQuestionsStage({
  questions,
  showAnswer = false,
  onDelete,
}: {
  questions: ReadingQuestion[];
  /** 관리자 검수용: 정답·해설을 처음부터 보여 준다 */
  showAnswer?: boolean;
  /** 관리자 검수용: 문제별 삭제 버튼 */
  onDelete?: (id: string) => void;
}) {
  if (questions.length === 0) {
    return <div className="rounded-2xl border border-dashed p-12 text-center text-sm text-neutral-400">등록된 문제가 없습니다.</div>;
  }
  return (
    <div className="space-y-6">
      {questions.map((q, i) => (
        <section key={q.id} className="space-y-3 rounded-2xl border bg-white p-5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white">{i + 1}</span>
            <span className="text-sm font-semibold text-neutral-800">{q.stem}</span>
            <span className="ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[11px] text-neutral-500">{q.label}</span>
            {onDelete && (
              <button type="button" onClick={() => onDelete(q.id)} className="shrink-0 rounded-lg border border-red-200 px-2 py-0.5 text-[11px] text-red-500 hover:bg-red-50">
                삭제
              </button>
            )}
          </div>
          {q.kind === 'mcq' ? <Mcq q={q} showAnswer={showAnswer} /> : <Essay q={q} showAnswer={showAnswer} />}
        </section>
      ))}
    </div>
  );
}
