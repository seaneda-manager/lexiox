'use client';

import { useState } from 'react';
import type { Question } from '@/lib/diagnosis/grade';
import { submitRemediationAction, type SubmitResult } from './actions';

export default function RemediationPlayer({ id, isTest, questions }: { id: string; isTest: boolean; questions: Question[] }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [busy, setBusy] = useState(false);
  const done = result?.ok === true;
  const left = questions.filter((q) => !answers[q.drillId]?.trim()).length;
  const set = (key: string, value: string) => setAnswers((a) => ({ ...a, [key]: value }));

  async function submit() {
    setBusy(true);
    const r = await submitRemediationAction(id, answers).catch(
      () => ({ ok: false as const, message: '연결에 실패했어요. 다시 눌러 주세요.' }),
    );
    setResult(r);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      {questions.map((q, n) => {
        const g = result?.ok ? result.graded.find((x) => x.drillId === q.drillId) : undefined;
        const picked = (answers[q.drillId] ?? '').split(',').filter(Boolean);
        return (
          <section key={q.drillId} className="space-y-3 rounded-2xl border bg-white p-4">
            <p className="text-xs text-neutral-400">
              {n + 1} / {questions.length}
            </p>
            {q.context && <p className="text-xs text-neutral-500">{q.context}</p>}
            <p className="text-sm font-medium leading-relaxed text-neutral-800">{q.prompt}</p>

            {q.options ? (
              <div className="grid gap-2">
                {q.options.map((o) => (
                  <label key={o.key} className="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm">
                    <input
                      type="radio"
                      name={q.drillId}
                      disabled={done}
                      checked={answers[q.drillId] === o.key}
                      onChange={() => set(q.drillId, o.key)}
                    />
                    {o.text}
                  </label>
                ))}
              </div>
            ) : q.chunks ? (
              <div className="space-y-2">
                <div className="flex min-h-[3rem] flex-wrap gap-2 rounded-xl border-2 border-dashed p-2">
                  {picked.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      disabled={done}
                      onClick={() => set(q.drillId, picked.filter((x) => x !== cid).join(','))}
                      className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm text-white"
                    >
                      {q.chunks!.find((c) => c.id === cid)?.text}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {q.chunks
                    .filter((c) => !picked.includes(c.id))
                    .map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        disabled={done}
                        onClick={() => set(q.drillId, [...picked, c.id].join(','))}
                        className="rounded-lg border px-3 py-1.5 text-sm"
                      >
                        {c.text}
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              <textarea
                rows={q.type === 'translation' || q.type === 'writing' ? 3 : 1}
                disabled={done}
                value={answers[q.drillId] ?? ''}
                onChange={(e) => set(q.drillId, e.target.value)}
                placeholder="답을 입력하세요"
                className="w-full resize-none rounded-xl border px-3 py-2 text-sm"
              />
            )}

            {g && (
              <div
                className={`rounded-xl border p-3 text-sm ${
                  g.correct === null
                    ? 'border-neutral-200 bg-neutral-50'
                    : g.correct
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <p className="text-xs font-semibold">
                  {g.correct === null ? '모범 답안과 비교해 보세요' : g.correct ? '✓ 정답' : '✗ 오답'}
                </p>
                <p>{g.correctAnswer}</p>
              </div>
            )}
          </section>
        );
      })}

      {result && 'message' in result && (
        <p role="alert" className="text-sm text-red-600">
          {result.message}
        </p>
      )}
      {result?.ok ? (
        <div role="status" className="space-y-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-center">
          <p className="text-sm font-bold text-emerald-800">
            {isTest ? '확인 시험 완료' : 'drill 완료'}
            {result.score !== null && ` · ${result.score}점`}
          </p>
          <p className="text-xs text-emerald-700">{isTest ? '결과가 선생님께 전달됐어요.' : '확인 시험은 2일 뒤에 열려요.'}</p>
          <a href="/student/remediation" className="inline-block rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white">
            목록으로
          </a>
        </div>
      ) : (
        <button
          type="button"
          onClick={submit}
          disabled={busy || left > 0}
          className="w-full rounded-xl bg-neutral-900 py-3 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy ? '제출 중...' : left > 0 ? `남은 문항 ${left}개` : '제출'}
        </button>
      )}
    </div>
  );
}
