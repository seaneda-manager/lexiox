'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { passageEditHref } from '@/lib/naesin/passageHref';
import { useEffect, useRef, useState } from 'react';
import type { ItemReview } from '@/lib/hi-naesin/mockExam/reviewCore';
import { reviewAndPublishAction, reviewTargetsAction, revalidateHiNaesinAction, type ReviewTarget } from './review-publish-actions';

const CONCURRENCY = 4;
type Held = ReviewTarget & { review?: ItemReview; error?: string };

/** 비공개 변형문제·시험형 서답을 감수하고 통과한 것만 공개한다 */
export default function ReviewPublishPanel({ passages, busy }: { passages: Array<{ id: string; title: string }>; busy: boolean }) {
  const pathname = usePathname();
  const names = new Map(passages.map((p) => [p.id, p.title]));
  const idsKey = passages.map((p) => p.id).join(',');
  const [targets, setTargets] = useState<ReviewTarget[] | null>(null);
  const [skipped, setSkipped] = useState(0);
  const [includeWarn, setIncludeWarn] = useState(false);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [published, setPublished] = useState(0);
  const [held, setHeld] = useState<Held[]>([]);
  const [message, setMessage] = useState('');
  const stop = useRef(false);

  useEffect(() => { setTargets(null); setHeld([]); setMessage(''); }, [idsKey]);

  async function load() {
    setMessage('');
    const r = await reviewTargetsAction(idsKey.split(',')).catch(() => ({ error: '목록을 읽지 못했습니다.' } as { error: string; targets?: undefined; skipped?: undefined }));
    if (!r.targets) { setMessage(r.error ?? '목록을 읽지 못했습니다.'); return; }
    setTargets(r.targets); setSkipped(r.skipped ?? 0); setHeld([]); setDone(0); setPublished(0);
  }

  async function run() {
    if (!targets?.length) return;
    const fresh = targets.filter((t) => !t.cachedVerdict).length;
    if (!confirm(`비공개 ${targets.length}문항을 감수합니다 (새로 감수 ${fresh}문항, 약 ${Math.max(1, Math.ceil((fresh * 12) / CONCURRENCY / 60))}분).\n✅ 통과${includeWarn ? '·⚠️ 주의' : ''}만 공개하고 나머지는 비공개로 남깁니다. 창을 열어 두세요.`)) return;
    stop.current = false;
    setRunning(true); setDone(0); setPublished(0); setHeld([]);
    let next = 0;
    const worker = async () => {
      while (!stop.current && next < targets.length) {
        const t = targets[next++];
        const r = await reviewAndPublishAction(t.table, t.id, includeWarn)
          .catch((e: unknown) => ({ error: e instanceof Error ? e.message : '요청 실패', review: undefined, published: false }));
        if (r.published) setPublished((n) => n + 1);
        else setHeld((h) => [...h, { ...t, review: r.review, error: r.error }]);
        setDone((n) => n + 1);
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    await revalidateHiNaesinAction().catch(() => undefined);
    setRunning(false);
  }

  const cached = targets ? { ok: 0, warn: 0, bad: 0, none: 0 } : null;
  for (const t of targets ?? []) cached![t.cachedVerdict ?? 'none'] += 1;
  const order = { bad: 0, warn: 1, ok: 2 } as const;
  const sortedHeld = [...held].sort((a, b) => (a.review ? order[a.review.verdict] : -1) - (b.review ? order[b.review.verdict] : -1));

  return (
    <fieldset disabled={busy} className="space-y-3 rounded-xl border border-violet-200 bg-white p-4">
      <h2 className="font-semibold">6. 감수 후 공개 <span className="text-sm font-normal text-neutral-500">(변형문제 · 시험형 서답)</span></h2>
      <p className="text-xs text-neutral-500">
        선택한 지문 {passages.length}개의 <b>비공개</b> 변형문제와 시험형 서답(재배열·요약 조건영작)을 수십 년 출제 경험의 선생님 관점으로 감수하고,
        통과한 것만 공개합니다. 이미 감수한 문항은 다시 감수하지 않습니다. 드릴·연습용 서술형 문장은 감수 대상이 아니라 위 5번으로 공개하세요.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={load} disabled={running || passages.length === 0}
          className="rounded-lg border border-violet-300 px-3 py-1.5 text-sm text-violet-700 disabled:opacity-40">
          감수 대상 확인
        </button>
        {targets && (
          <span className="text-sm text-neutral-700">
            비공개 {targets.length}문항 · 이미 감수 ✅ {cached!.ok} ⚠️ {cached!.warn} ❌ {cached!.bad} · 새로 감수 {cached!.none}
            {skipped > 0 && <span className="text-neutral-400"> · 감수 못 하는 형식 {skipped}</span>}
          </span>
        )}
      </div>

      {targets && targets.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={includeWarn} disabled={running} onChange={(e) => setIncludeWarn(e.target.checked)} />
            ⚠️ 주의도 공개
          </label>
          <button type="button" onClick={run} disabled={running}
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {running ? `감수 중… ${done}/${targets.length}` : '감수 후 공개 시작'}
          </button>
          {running && <button type="button" className="text-sm text-red-600" onClick={() => { stop.current = true; }}>진행 중인 것 끝나면 중지</button>}
        </div>
      )}

      {(done > 0 || held.length > 0) && (
        <p className="text-sm font-medium text-neutral-800">
          {done}문항 감수: 공개 {published} · 비공개로 남김 {held.length}
        </p>
      )}
      {message && <p className="text-sm text-red-600">{message}</p>}

      {sortedHeld.length > 0 && (
        <ul className="max-h-[32rem] space-y-2 overflow-y-auto text-xs">
          {sortedHeld.map((h) => (
            <li key={h.id} className="rounded border border-neutral-100 p-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={h.review?.verdict === 'bad' ? 'text-red-600' : h.review?.verdict === 'warn' ? 'text-amber-700' : 'text-neutral-500'}>
                  {h.review?.verdict === 'bad' ? '❌ 문제' : h.review?.verdict === 'warn' ? '⚠️ 주의' : h.review ? '✅' : '감수 실패'}
                </span>
                <span className="font-medium text-neutral-800">{names.get(h.passageId) ?? h.passageId}</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">{h.kind}</span>
                <Link href={passageEditHref(pathname, h.passageId)} target="_blank" className="text-violet-700 underline">지문 편집에서 보기</Link>
              </div>
              {h.error && <p className="mt-1 text-red-600">{h.error}</p>}
              {h.review?.issues.map((x, i) => (
                <p key={i} className={`mt-0.5 ${x.level === 'bad' ? 'text-red-700' : 'text-amber-800'}`}>· {x.text}</p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
