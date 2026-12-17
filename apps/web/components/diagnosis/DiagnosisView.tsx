'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { analyzeTranslationsAction, assignRemediationAction } from '@/lib/diagnosis/actions';
import { buildCards, levelOf, median, LEVEL_LABEL, type Card, type Level } from '@/lib/diagnosis/summary';
import { CAUSES, PART_LABEL, PART_ORDER, PRESCRIPTION, TRANSLATION_ERRORS, type Cause } from '@/lib/diagnosis/taxonomy';
import type { Diagnosis, Item, Remediation } from '@/lib/diagnosis/types';

const LEVEL_STYLE: Record<Level, string> = {
  weak: 'border-rose-300 bg-rose-50 text-rose-800',
  watch: 'border-amber-300 bg-amber-50 text-amber-800',
  good: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  unknown: 'border-slate-200 bg-white text-slate-500',
};
const STATUS_LABEL = { practice: 'drill 중', test: '시험 대기', resolved: '해결', failed: '미달 · 원인 다시 확인' } as const;
const PERIODS = [
  { days: 28, label: '4주' },
  { days: 84, label: '12주' },
  { days: 0, label: '전체' },
];
const day = (iso: string) => new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' });

function WrongList({ items }: { items: Item[] }) {
  const [all, setAll] = useState(false);
  if (!items.length) return <p className="p-3 text-sm text-slate-400">틀린 문항이 없습니다.</p>;
  return (
    <ul className="space-y-2">
      {(all ? items : items.slice(0, 10)).map((i) => (
        <li key={i.key} className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] text-slate-400">
            {PART_LABEL[i.part] ?? i.part}
            {i.category && ` · ${i.category}`} · {day(i.at)}
            {i.seconds !== null && ` · ${i.seconds}초${i.timeEstimated ? '(추정)' : ''}`}
          </p>
          {i.context && <p className="text-xs text-slate-500">{i.context}</p>}
          <p className="text-sm font-medium leading-snug">{i.question}</p>
          <p className="rounded-md bg-rose-50 px-2 py-1 text-xs text-rose-800">학생 답: {i.myAnswer ?? (i.part === 'structure_svo' ? '(이 유형은 답 내용이 남지 않습니다)' : '무응답')}</p>
          {i.correctAnswer && (
            <p className="rounded-md bg-emerald-50 px-2 py-1 text-xs text-emerald-800">정답: {i.correctAnswer}</p>
          )}
          {i.explanation && <p className="text-xs text-slate-500">해설: {i.explanation}</p>}
          {!!i.tags?.length && (
            <p className="flex flex-wrap gap-1">
              {i.tags.map((t) => (
                <span key={t} className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] text-violet-700">
                  {TRANSLATION_ERRORS[t]?.label ?? t}
                </span>
              ))}
            </p>
          )}
        </li>
      ))}
      {!all && items.length > 10 && (
        <li>
          <button type="button" onClick={() => setAll(true)} className="w-full rounded-xl border bg-white py-2 text-xs text-slate-600">
            나머지 {items.length - 10}개 더 보기
          </button>
        </li>
      )}
    </ul>
  );
}

function CardRow({
  card,
  studentId,
  remediation,
  canAssign,
}: {
  card: Card;
  studentId: string;
  remediation?: Remediation;
  canAssign: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [cause, setCause] = useState<Cause>(card.cause);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const active = remediation && (remediation.status === 'practice' || remediation.status === 'test');
  const isTag = card.key.startsWith('tag:');

  const assign = () =>
    start(async () => {
      const r = await assignRemediationAction(studentId, card.key, cause).catch(() => ({
        ok: false,
        message: '배정에 실패했습니다.',
      }));
      setMessage(r.message);
      if (r.ok) router.refresh();
    });

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">{card.title}</h3>
        <span className="text-xs text-rose-600">
          {isTag ? `${card.wrong}문장` : `${card.total}문항 중 ${card.wrong}개 오답`}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-700">
        <b>왜 약한가 (추정):</b> {card.reason}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-1 text-xs text-slate-500">
          원인
          <select value={cause} onChange={(e) => setCause(e.target.value as Cause)} className="rounded-md border px-2 py-1 text-xs">
            {CAUSES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <span className="text-slate-700">
          <b>보완:</b> {isTag ? TRANSLATION_ERRORS[card.key.slice(4)].fix : PRESCRIPTION[cause]}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">
          {open ? '틀린 문항 접기' : `틀린 문항 ${card.wrong}개 보기`}
        </button>
        {canAssign && !active && card.key !== 'part:vocab_test' && (
          <button
            type="button"
            disabled={pending}
            onClick={assign}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {pending ? '만드는 중...' : 'drill·시험 배정'}
          </button>
        )}
        {card.key === 'part:vocab_test' && (
          <a href="/teacher/vocab-review" className="text-xs text-indigo-600 underline">
            단어 복습 현황에서 관리
          </a>
        )}
        {remediation && (
          <span className="text-xs font-semibold text-slate-600">
            {STATUS_LABEL[remediation.status]}
            {remediation.practice_score !== null && ` · drill ${remediation.practice_score}점`}
            {remediation.test_score !== null && ` · 시험 ${remediation.test_score}점`}
          </span>
        )}
        {message && (
          <span role="status" className="text-xs text-slate-500">
            {message}
          </span>
        )}
      </div>
      {open && (
        <div className="mt-3">
          <WrongList items={card.wrongItems} />
        </div>
      )}
    </li>
  );
}

export default function DiagnosisView({ data, remediations }: { data: Diagnosis; remediations: Remediation[] | null }) {
  // 최근 12주 기록이 너무 적으면 전체를 먼저 보여준다
  const [days, setDays] = useState(() =>
    data.items.filter((i) => Date.parse(i.at) >= Date.now() - 84 * 86400000).length >= 30 ? 84 : 0,
  );
  const [part, setPart] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const items = useMemo(() => {
    if (!days) return data.items;
    const from = Date.now() - days * 86400000;
    return data.items.filter((i) => Date.parse(i.at) >= from);
  }, [data.items, days]);
  const cards = useMemo(() => buildCards(items, data.peerSeconds), [items, data.peerSeconds]);

  const parts = PART_ORDER.map((key) => {
    const list = items.filter((i) => i.part === key);
    const correct = list.filter((i) => i.correct).length;
    const sec = median(list.flatMap((i) => (i.seconds !== null ? [i.seconds] : [])));
    return { key, list, correct, sec, peer: data.peerSeconds[key], level: levelOf(correct, list.length) };
  }).filter((p) => p.list.length);

  const translations = items.filter((i) => i.part === 'translation');
  const untagged = translations.filter((i) => i.tags === null && i.myAnswer).length;
  const tagged = translations.filter((i) => i.tags !== null).length;
  const tagCounts = Object.keys(TRANSLATION_ERRORS)
    .map((t) => ({ t, list: translations.filter((i) => i.tags?.includes(t)) }))
    .filter((x) => x.list.length)
    .sort((a, b) => b.list.length - a.list.length);
  const maxTag = Math.max(1, ...tagCounts.map((x) => x.list.length));
  const isSlow = (p: (typeof parts)[number]) => p.sec !== null && !!p.peer && p.sec > p.peer * 1.3;
  const selected = parts.find((p) => p.key === part);

  const analyze = () =>
    start(async () => {
      const r = await analyzeTranslationsAction(data.studentId).catch(() => ({ ok: false, message: '분석에 실패했습니다.' }));
      setMessage(r.message);
      if (r.ok) router.refresh();
    });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{data.studentName} 진단</h1>
        <div className="flex gap-1">
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              aria-pressed={days === p.days}
              onClick={() => setDays(p.days)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${days === p.days ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>

      {remediations === null && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          drill·시험 배정은 DB 마이그레이션(20261216000001) 적용 후 켜집니다. 진단은 지금 볼 수 있습니다.
        </p>
      )}

      {!items.length && (
        <p className="rounded-2xl border border-dashed bg-white p-10 text-center text-sm text-slate-500">
          이 기간의 기록이 없습니다. 기간을 넓혀 보세요.
        </p>
      )}

      {!!parts.length && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-slate-600">1. 분야별 (누르면 틀린 문항)</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {parts.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPart(part === p.key ? null : p.key)}
                aria-expanded={part === p.key}
                className={`rounded-xl border-2 p-3 text-left ${LEVEL_STYLE[p.level]} ${part === p.key ? 'ring-2 ring-indigo-400' : ''}`}
              >
                <p className="text-sm font-semibold">{PART_LABEL[p.key]}</p>
                <p className="text-2xl font-bold">{Math.round((p.correct / p.list.length) * 100)}%</p>
                <p className="text-[11px]">
                  {LEVEL_LABEL[p.level]} · 오답 {p.list.length - p.correct}/{p.list.length}
                </p>
              </button>
            ))}
          </div>
          {selected && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3">
              <p className="mb-2 text-sm font-bold">{PART_LABEL[selected.key]} 틀린 문항</p>
              <WrongList
                key={`${selected.key}-${days}`}
                items={selected.list.filter((i) => !i.correct).sort((a, b) => b.at.localeCompare(a.at))}
              />
            </div>
          )}
        </section>
      )}

      {!!parts.length && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-bold text-slate-600">2. 학습 경향</h2>
          <div>
            <p className="mb-1 text-xs font-semibold text-slate-500">풀이 시간 (문항당 이 학생 / 학원 중간값)</p>
            <p className="flex flex-wrap gap-2 text-xs">
              {parts
                .filter((p) => p.sec !== null)
                .map((p) => (
                  <span
                    key={p.key}
                    className={`rounded-full px-2 py-1 ${isSlow(p) ? 'bg-amber-100 font-semibold text-amber-800' : 'bg-slate-100 text-slate-600'}`}
                  >
                    {PART_LABEL[p.key]} {p.sec}초 / {p.peer ?? '–'}초{isSlow(p) && ' · 느림'}
                  </span>
                ))}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">과거 기록의 시간은 답 제출 간격으로 추정한 값입니다.</p>
          </div>

          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold text-slate-500">
                해석 오류 ({tagged}/{translations.length}문장 분석됨)
              </p>
              {untagged > 0 && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={analyze}
                  className="rounded-lg bg-violet-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {pending ? '분석 중...' : `해석 분석하기 (${Math.min(untagged, 40)}문장)`}
                </button>
              )}
              {message && (
                <span role="status" className="text-xs text-slate-500">
                  {message}
                </span>
              )}
            </div>
            {!tagCounts.length && (
              <p className="text-sm text-slate-400">
                {tagged ? '뚜렷한 해석 오류가 없습니다.' : '분석하면 시제, 대강 해석, 구문 등 오류 종류가 표시됩니다.'}
              </p>
            )}
            <ul className="space-y-1">
              {tagCounts.map(({ t, list }) => (
                <li key={t}>
                  <button
                    type="button"
                    onClick={() => setTag(tag === t ? null : t)}
                    aria-expanded={tag === t}
                    className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-slate-50"
                  >
                    <span className="w-32 shrink-0 text-xs font-semibold">{TRANSLATION_ERRORS[t].label}</span>
                    <span className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <span className="block h-full bg-violet-500" style={{ width: `${(list.length / maxTag) * 100}%` }} />
                    </span>
                    <span className="w-10 shrink-0 text-right text-xs">{list.length}</span>
                  </button>
                  {tag === t && (
                    <div className="mt-2">
                      <WrongList items={list} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {!!parts.length && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-slate-600">3. 약점과 보완 (원인 → 제안 → drill → 시험)</h2>
          {!cards.length && (
            <p className="rounded-xl border border-dashed bg-white p-6 text-center text-sm text-slate-400">뚜렷한 약점이 없습니다.</p>
          )}
          <ul className="space-y-2">
            {cards.map((c) => (
              <CardRow
                key={c.key}
                card={c}
                studentId={data.studentId}
                canAssign={remediations !== null}
                remediation={remediations?.find((r) => r.card_key === c.key)}
              />
            ))}
          </ul>
        </section>
      )}

      {!!remediations?.length && (
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-bold text-slate-600">배정 기록</h2>
          <ul className="space-y-1 text-sm">
            {remediations.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 border-b py-1 last:border-0">
                <span>
                  {day(r.created_at)} · {r.title} ({r.cause})
                </span>
                <span className="text-xs text-slate-600">
                  {STATUS_LABEL[r.status]}
                  {r.practice_score !== null && ` · drill ${r.practice_score}점`}
                  {r.test_score !== null && ` · 시험 ${r.test_score}점`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
