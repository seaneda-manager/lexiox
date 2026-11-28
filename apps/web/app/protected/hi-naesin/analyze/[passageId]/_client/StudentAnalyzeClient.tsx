'use client';

import { useState } from 'react';
import type { GrammarItem, VocabItem, ConnectorItem, BlankItem, Likelihood } from '@/lib/hi-naesin/passage-analyzer';

type AnalysisData = {
  grammar_items: GrammarItem[];
  vocab_items: VocabItem[];
  connector_items: ConnectorItem[];
  blank_items: BlankItem[];
  grammar_locked: boolean;
  vocab_locked: boolean;
  connector_locked: boolean;
  blank_locked: boolean;
};

type Props = {
  passageText: string;
  passageTitle: string;
  analysis: AnalysisData;
};

type Tab = 'exam' | 'grammar' | 'vocab' | 'connector' | 'blank';

type ExamPoint = {
  kind: string;
  phrase: string;
  likelihood: Likelihood;
  note: string;
};

function ExamBadge({ likelihood, note }: { likelihood?: Likelihood; note?: string }) {
  if (!likelihood) return null;
  return (
    <p className="mt-2 text-xs">
      <span className={likelihood === 'high' ? 'font-semibold text-red-600' : 'text-amber-700'}>
        출제 가능성 {likelihood === 'high' ? '높음' : '중간'}
      </span>
      {note ? <span className="text-neutral-500"> · {note}</span> : null}
    </p>
  );
}

const TAB_CONFIG: { key: Tab; label: string; lockedKey: keyof AnalysisData }[] = [
  { key: 'grammar',   label: '문법 요소', lockedKey: 'grammar_locked' },
  { key: 'vocab',     label: '단어',      lockedKey: 'vocab_locked' },
  { key: 'connector', label: '연결어',    lockedKey: 'connector_locked' },
  { key: 'blank',     label: '빈칸추론',  lockedKey: 'blank_locked' },
];

export default function StudentAnalyzeClient({ passageText, passageTitle, analysis }: Props) {
  const baseTabs = TAB_CONFIG.filter((t) => analysis[t.lockedKey]);

  // 확정된 탭의 항목 중 출제 가능성이 표시된 것만 모은다.
  const examPoints: ExamPoint[] = [];
  const pushPoints = <T extends { likelihood?: Likelihood; examNote?: string }>(
    items: T[], kind: string, phraseOf: (i: T) => string,
  ) => {
    for (const it of items ?? []) {
      if (it.likelihood) examPoints.push({ kind, phrase: phraseOf(it), likelihood: it.likelihood, note: it.examNote ?? '' });
    }
  };
  if (analysis.grammar_locked) pushPoints(analysis.grammar_items, '문법', (i) => i.highlight);
  if (analysis.vocab_locked) pushPoints(analysis.vocab_items, '단어', (i) => i.word);
  if (analysis.connector_locked) pushPoints(analysis.connector_items, '연결어', (i) => i.highlight);
  if (analysis.blank_locked) pushPoints(analysis.blank_items, '빈칸', (i) => i.highlight);
  examPoints.sort((a, b) => (a.likelihood === b.likelihood ? 0 : a.likelihood === 'high' ? -1 : 1));

  const availableTabs: { key: Tab; label: string }[] = [
    ...(examPoints.length > 0 ? [{ key: 'exam' as Tab, label: '예상 출제' }] : []),
    ...baseTabs,
  ];
  const [tab, setTab] = useState<Tab>(availableTabs[0]?.key ?? 'grammar');
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [showMarks, setShowMarks] = useState(true);

  // 지문에 예상 출제 구절을 상시 표시 (호버 중이면 호버 표시가 우선)
  function markExamPoints() {
    const phrases = Array.from(new Set(examPoints.map((p) => p.phrase).filter(Boolean)))
      .sort((a, b) => b.length - a.length);
    if (!showMarks || phrases.length === 0) return passageText;
    const escaped = phrases.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const parts = passageText.split(new RegExp(`(${escaped.join('|')})`, 'gi'));
    return parts.map((part, i) => {
      const hit = examPoints.find((p) => p.phrase && p.phrase.toLowerCase() === part.toLowerCase());
      if (!hit) return part;
      const cls = hit.likelihood === 'high' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900';
      return <mark key={i} className={`rounded px-0.5 ${cls}`}>{part}</mark>;
    });
  }

  function highlightPassage(text: string) {
    if (!text) return passageText;
    const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = passageText.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === text.toLowerCase()
        ? <mark key={i} className="rounded bg-amber-200 px-0.5">{part}</mark>
        : part
    );
  }

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden">
      {/* Left: Passage */}
      <div className="w-[45%] overflow-y-auto border-r bg-white p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-neutral-800">{passageTitle}</h2>
          {examPoints.length > 0 && (
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-neutral-500">
              <input type="checkbox" checked={showMarks} onChange={(e) => setShowMarks(e.target.checked)} />
              예상 출제 표시
            </label>
          )}
        </div>
        <p className="whitespace-pre-wrap text-sm leading-7 text-neutral-700">
          {highlighted ? highlightPassage(highlighted) : markExamPoints()}
        </p>
      </div>

      {/* Right: Analysis */}
      <div className="flex w-[55%] flex-col overflow-hidden bg-neutral-50">
        {/* Tabs */}
        <div className="flex gap-2 border-b bg-white px-6 py-3">
          {availableTabs.map((t) => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setHighlighted(null); }}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-500 hover:bg-neutral-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'exam' && (
            <div className="space-y-3">
              <p className="text-xs text-neutral-500">
                분석된 포인트 중 시험에 나올 가능성이 높은 것만 모았어요. 가능성은 예상이며, 실제 출제와 다를 수 있어요.
              </p>
              {examPoints.map((p, i) => (
                <div
                  key={i}
                  className="cursor-pointer rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                  onMouseEnter={() => setHighlighted(p.phrase)}
                  onMouseLeave={() => setHighlighted(null)}
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-600">{p.kind}</span>
                    <span className={`text-xs ${p.likelihood === 'high' ? 'font-semibold text-red-600' : 'text-amber-700'}`}>
                      {p.likelihood === 'high' ? '가능성 높음' : '가능성 중간'}
                    </span>
                  </div>
                  <p className="mb-1 font-mono text-sm text-neutral-800">"{p.phrase}"</p>
                  {p.note && <p className="text-sm text-neutral-600">{p.note}</p>}
                </div>
              ))}
            </div>
          )}

          {tab === 'grammar' && (
            <div className="space-y-4">
              {analysis.grammar_items.map((item, i) => (
                <div
                  key={i}
                  className="cursor-pointer rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                  onMouseEnter={() => setHighlighted(item.highlight)}
                  onMouseLeave={() => setHighlighted(null)}
                >
                  <span className="mb-2 inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                    {item.label}
                  </span>
                  <p className="mb-2 rounded bg-neutral-50 px-3 py-1.5 font-mono text-sm text-neutral-700">
                    "{item.highlight}"
                  </p>
                  <p className="text-sm leading-relaxed text-neutral-600">{item.explanation}</p>
                  <ExamBadge likelihood={item.likelihood} note={item.examNote} />
                </div>
              ))}
            </div>
          )}

          {tab === 'vocab' && (
            <div className="space-y-3">
              {analysis.vocab_items.map((item, i) => (
                <div
                  key={i}
                  className="cursor-pointer rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                  onMouseEnter={() => setHighlighted(item.word)}
                  onMouseLeave={() => setHighlighted(null)}
                >
                  <div className="flex gap-4">
                    <div className="min-w-[100px]">
                      <p className="font-semibold text-neutral-900">{item.word}</p>
                      <p className="text-xs text-neutral-400">{item.pos}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-indigo-700">{item.meaning}</p>
                      <p className="mt-1 text-sm leading-relaxed text-neutral-600">{item.explanation}</p>
                      <ExamBadge likelihood={item.likelihood} note={item.examNote} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'connector' && (
            <div className="space-y-4">
              {analysis.connector_items.map((item, i) => (
                <div
                  key={i}
                  className="cursor-pointer rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                  onMouseEnter={() => setHighlighted(item.highlight)}
                  onMouseLeave={() => setHighlighted(null)}
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span className="font-mono font-semibold text-neutral-900">"{item.highlight}"</span>
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-700">{item.type}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-neutral-600">{item.reason}</p>
                  <ExamBadge likelihood={item.likelihood} note={item.examNote} />
                </div>
              ))}
            </div>
          )}

          {tab === 'blank' && (
            <div className="space-y-4">
              {analysis.blank_items.map((item, i) => (
                <div
                  key={i}
                  className="cursor-pointer rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                  onMouseEnter={() => setHighlighted(item.highlight)}
                  onMouseLeave={() => setHighlighted(null)}
                >
                  <p className="mb-2 rounded-md bg-amber-50 px-3 py-1.5 font-mono text-sm text-amber-800">
                    "{item.highlight}"
                  </p>
                  <p className="text-sm text-neutral-600">
                    <span className="font-medium text-neutral-800">왜 빈칸? </span>{item.why}
                  </p>
                  <p className="mt-1 text-sm text-neutral-600">
                    <span className="font-medium text-neutral-800">풀이 힌트: </span>{item.hint}
                  </p>
                  <ExamBadge likelihood={item.likelihood} note={item.examNote} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
