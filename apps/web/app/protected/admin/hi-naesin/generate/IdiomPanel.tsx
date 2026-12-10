'use client';

import { useEffect, useState } from 'react';
import type { IdiomCandidate } from '@/lib/hi-naesin/idiomCandidates';
import { idiomCandidatesAction, makeIdiomAction } from './idiom-actions';

const CONCURRENCY = 4;
type Row = { passageId: string; title: string; candidates: IdiomCandidate[]; existing: string[]; error?: string };
type MakeState = 'busy' | 'made' | string; // 그 밖의 문자열 = 실패 사유

const key = (pid: string, text: string) => `${pid}\u0001${text}`;
const sameAs = (a: string, b: string) => {
  const n = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
  return n(a).includes(n(b)) || n(b).includes(n(a));
};

/** 밑줄 의미 문제를 지문에서 뽑은 표현 중 선생님이 골라서 만든다 */
export default function IdiomPanel({ passages, busy }: { passages: Array<{ id: string; title: string }>; busy: boolean }) {
  const idsKey = passages.map((p) => p.id).join(',');
  const [rows, setRows] = useState<Row[]>([]);
  const [finding, setFinding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [made, setMade] = useState<Record<string, MakeState>>({});
  const [making, setMaking] = useState(false);

  useEffect(() => { setRows([]); setPicked(new Set()); setMade({}); }, [idsKey]);

  async function find() {
    setFinding(true); setRows([]); setPicked(new Set()); setMade({}); setProgress(0);
    const out: Row[] = [];
    let next = 0;
    const worker = async () => {
      while (next < passages.length) {
        const p = passages[next++];
        const r = await idiomCandidatesAction(p.id).catch(() => ({ error: '요청 실패' } as { error: string; candidates?: undefined; existing?: undefined }));
        out.push({ passageId: p.id, title: p.title, candidates: r.candidates ?? [], existing: r.existing ?? [], error: r.error });
        setProgress((n) => n + 1);
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    const order = new Map(passages.map((p, i) => [p.id, i]));
    out.sort((a, b) => (order.get(a.passageId) ?? 0) - (order.get(b.passageId) ?? 0));
    setRows(out);
    // 점수 4 이상이고 이미 문제로 만든 표현이 아닌 것을 미리 골라 둔다
    setPicked(new Set(out.flatMap((r) => r.candidates
      .filter((c) => c.score >= 4 && !r.existing.some((e) => sameAs(e, c.text)))
      .map((c) => key(r.passageId, c.text)))));
    setFinding(false);
  }

  async function make() {
    const todo = rows.flatMap((r) => r.candidates.filter((c) => picked.has(key(r.passageId, c.text)) && made[key(r.passageId, c.text)] !== 'made')
      .map((c) => ({ pid: r.passageId, text: c.text })));
    if (todo.length === 0) return;
    if (!confirm(`밑줄 의미 문제 ${todo.length}개를 만듭니다 (비공개 초안). 창을 열어 두세요.`)) return;
    setMaking(true);
    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const t = todo[next++];
        const k = key(t.pid, t.text);
        setMade((m) => ({ ...m, [k]: 'busy' }));
        const r = await makeIdiomAction(t.pid, t.text).catch(() => ({ error: '요청 실패' } as { error: string; id?: undefined }));
        setMade((m) => ({ ...m, [k]: r.id ? 'made' : r.error ?? '실패' }));
      }
    };
    await Promise.all(Array.from({ length: 3 }, worker));
    setMaking(false);
  }

  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const madeCount = Object.values(made).filter((v) => v === 'made').length;

  return (
    <fieldset disabled={busy} className="space-y-3 rounded-xl border border-sky-200 bg-white p-4">
      <h2 className="font-semibold">밑줄 의미 표현 골라 만들기</h2>
      <p className="text-xs text-neutral-500">
        선택한 지문 {passages.length}개에서 &quot;밑줄 친 부분이 의미하는 바&quot; 문제로 낼 만한 관용적·비유적 표현(관용·비유·역설·격언)이 쓰인 문장을 뽑습니다.
        고른 표현으로 문제를 만들면 비공개 초안으로 저장되고, 아래 6번(감수 후 공개)이나 모의고사에서 쓸 수 있습니다.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={find} disabled={finding || making || passages.length === 0}
          className="rounded-lg border border-sky-300 px-3 py-1.5 text-sm text-sky-700 disabled:opacity-40">
          {finding ? `후보 뽑는 중… ${progress}/${passages.length}` : '후보 뽑기'}
        </button>
        {rows.length > 0 && (
          <button type="button" onClick={make} disabled={making || picked.size === 0}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {making ? '만드는 중…' : `고른 표현 ${picked.size}개로 만들기`}
          </button>
        )}
        {madeCount > 0 && <span className="text-sm text-emerald-700">{madeCount}개 만듦 (비공개)</span>}
      </div>

      {rows.length > 0 && (
        <ul className="max-h-[36rem] space-y-3 overflow-y-auto text-sm">
          {rows.map((r) => (
            <li key={r.passageId} className="rounded border border-neutral-100 p-2">
              <p className="font-medium text-neutral-800">{r.title}</p>
              {r.existing.length > 0 && (
                <p className="text-xs text-neutral-400">이미 있는 밑줄 의미: {r.existing.map((e) => `“${e}”`).join(', ')}</p>
              )}
              {r.error && <p className="text-xs text-red-600">{r.error}</p>}
              {!r.error && r.candidates.length === 0 && <p className="text-xs text-neutral-400">이 유형으로 쓸 만한 표현이 없습니다.</p>}
              <ul className="mt-1 space-y-1">
                {r.candidates.map((c) => {
                  const k = key(r.passageId, c.text);
                  const state = made[k];
                  const dup = r.existing.some((e) => sameAs(e, c.text));
                  return (
                    <li key={k} className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={picked.has(k)} disabled={making || state === 'made'} onChange={() => toggle(k)} />
                      <div className="min-w-0 flex-1">
                        <p>
                          <span className="font-semibold underline decoration-sky-400 underline-offset-2">{c.text}</span>
                          {c.kind && <span className="ml-2 rounded-full bg-sky-50 px-1.5 text-xs text-sky-700">{c.kind}{c.expression && c.expression !== c.text ? ` · ${c.expression}` : ''}</span>}
                          <span className="ml-2 text-xs text-amber-600">{'★'.repeat(c.score)}</span>
                          {dup && <span className="ml-2 text-xs text-neutral-400">(이미 문제 있음)</span>}
                          {state === 'busy' && <span className="ml-2 text-xs text-sky-700">만드는 중…</span>}
                          {state === 'made' && <span className="ml-2 text-xs font-semibold text-emerald-700">✓ 만듦</span>}
                          {state && state !== 'busy' && state !== 'made' && <span className="ml-2 text-xs text-red-600">{state}</span>}
                        </p>
                        <p className="text-xs text-neutral-600">{c.meaning}</p>
                        <p className="text-xs text-neutral-400">{c.why}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
