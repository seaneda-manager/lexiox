'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import ReadingQuestionsStage from '@/components/middle-naesin/drill/stages/ReadingQuestionsStage';
import { READING_MCQ_TYPES, type ReadingQuestionSet } from '@/lib/middle-naesin/readingQuestions';
import {
  deleteReadingQuestionAction,
  generateReadingQuestionsAction,
  setReadingQuestionsStatusAction,
  type QResult,
} from './actions';

export default function QuestionsClient({
  unitId,
  contentId,
  set,
}: {
  unitId: string;
  contentId: string;
  set: ReadingQuestionSet | null;
}) {
  const router = useRouter();
  const [types, setTypes] = useState<string[]>(['grammar_error', 'blank_sentence', 'topic_ko']);
  const [essay, setEssay] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<QResult>) =>
    start(async () => {
      setMsg(null);
      const r = await fn();
      setMsg('error' in r ? { ok: false, text: r.error } : { ok: true, text: r.message });
      router.refresh();
    });

  const toggle = (id: string) => setTypes((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-2xl border bg-white p-5">
        <h2 className="text-sm font-semibold text-neutral-900">출제할 유형 선택</h2>
        <div>
          <p className="mb-2 text-xs font-medium text-neutral-500">5지선다</p>
          <div className="flex flex-wrap gap-2">
            {READING_MCQ_TYPES.map((t) => (
              <label
                key={t.id}
                className={`cursor-pointer select-none rounded-full border px-3 py-1 text-xs ${types.includes(t.id) ? 'border-neutral-900 bg-neutral-900 text-white' : 'bg-white text-neutral-600 hover:bg-neutral-50'}`}
              >
                <input type="checkbox" className="hidden" checked={types.includes(t.id)} onChange={() => toggle(t.id)} />
                {t.label}
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-neutral-500">서술형</p>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" checked={essay} onChange={(e) => setEssay(e.target.checked)} />
            서술형 2문항 (어구 배열 + 조건 영작)
          </label>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={pending || (types.length === 0 && !essay)}
            onClick={() => run(() => generateReadingQuestionsAction({ unitId, contentId, mcqTypes: types, essay }))}
            className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-40"
          >
            {pending ? '출제 중… (30초~1분)' : '문제 출제'}
          </button>
          <span className="text-xs text-neutral-400">같은 유형을 다시 출제하면 그 유형만 새로 바뀌고, 다시 초안이 됩니다.</span>
        </div>
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</p>}
      </section>

      {set && set.items.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-5 py-3">
            <div className="text-sm">
              <span className="font-semibold text-neutral-900">{set.items.length}문제</span>
              <span className={`ml-2 rounded-full border px-2 py-0.5 text-xs ${set.status === 'final' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>
                {set.status === 'final' ? '확정 (학생에게 보임)' : '초안 (학생에게 안 보임)'}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => setReadingQuestionsStatusAction({ unitId, contentId, status: set.status === 'final' ? 'draft' : 'final' }))}
                className="rounded-xl bg-neutral-900 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
              >
                {set.status === 'final' ? '초안으로 되돌리기' : '확인했어요 · 확정'}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (confirm('이 지문의 문제를 모두 삭제할까요?')) run(() => deleteReadingQuestionAction({ unitId, contentId, questionId: 'all' }));
                }}
                className="rounded-xl border border-red-200 px-4 py-1.5 text-sm text-red-500 hover:bg-red-50 disabled:opacity-40"
              >
                전체 삭제
              </button>
            </div>
          </div>
          <ReadingQuestionsStage
            questions={set.items}
            showAnswer
            onDelete={(id) => run(() => deleteReadingQuestionAction({ unitId, contentId, questionId: id }))}
          />
        </section>
      )}
    </div>
  );
}
