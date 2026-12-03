'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { matchRange, type LocatedPassage, type NumberMode, type RangeItem } from '@/lib/hi-naesin/examRange';
import type { AiVariantType } from '@/lib/hi-naesin/variant-generator';
import AssignPanel, { type Student } from './AssignPanel';
import PublishPanel from './PublishPanel';
import { generateDrillAction, generateVariantsAction, type JobResult } from './actions';
import { DRILL_KINDS, type DrillKey } from './kinds';

type Variant = { key: AiVariantType; label: string };
type Log = { title: string; drill: string } & JobResult;

const MODES: Array<{ key: NumberMode; label: string }> = [
  { key: 'all', label: '전체' }, { key: 'odd', label: '홀수' },
  { key: 'even', label: '짝수' }, { key: 'list', label: '지정 번호' },
];

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-xs ${on ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-800' : 'border-neutral-200 text-neutral-600'}`;

export default function GenerateClient({
  passages, variants, students,
}: { passages: LocatedPassage[]; variants: Variant[]; students: Student[] }) {
  const groups = useMemo(() => {
    const m = new Map<string, { title: string; sort: string; units: string[] }>();
    const collator = new Intl.Collator('ko', { numeric: true });
    for (const p of passages) {
      const g = m.get(p.groupKey) ?? { title: p.groupTitle, sort: p.groupSort, units: [] };
      if (p.unit && !g.units.includes(p.unit)) g.units.push(p.unit);
      m.set(p.groupKey, g);
    }
    m.forEach((g) => g.units.sort(collator.compare));
    return [...m.entries()].sort((a, b) => a[1].sort.localeCompare(b[1].sort));
  }, [passages]);

  const [items, setItems] = useState<RangeItem[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const [drills, setDrills] = useState<DrillKey[]>([]);
  const [types, setTypes] = useState<AiVariantType[]>([]);
  const [log, setLog] = useState<Log[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [running, setRunning] = useState(false);
  const stop = useRef(false);

  const { matched, unnumbered } = useMemo(() => matchRange(passages, items), [passages, items]);
  const selected = [
    ...matched.filter((p) => !excluded.includes(p.id)),
    ...unnumbered.filter((p) => added.includes(p.id)),
  ];
  const jobCount = selected.length * (drills.length + (types.length > 0 ? 1 : 0));

  const patch = (i: number, over: Partial<RangeItem>) =>
    setItems((prev) => prev.map((it, j) => (j === i ? { ...it, ...over } : it)));

  async function run() {
    if (!confirm(`지문 ${selected.length}개, 작업 ${jobCount}건을 만듭니다. 시간이 걸리며 창을 열어 두어야 합니다. 시작할까요?`)) return;
    stop.current = false;
    setRunning(true);
    setLog([]);
    setProgress({ done: 0, total: jobCount });
    let done = 0;
    const record = async (title: string, drill: string, job: () => Promise<JobResult>) => {
      let result: JobResult;
      try { result = await job(); } catch (e) {
        result = { status: 'failed', message: e instanceof Error ? e.message : '요청 실패' };
      }
      done += 1;
      setProgress({ done, total: jobCount });
      setLog((prev) => [{ title, drill, ...result }, ...prev]);
    };
    for (const p of selected) {
      const title = `${p.unit || p.groupTitle} ${p.number ?? ''} ${p.title}`;
      // 드릴 목록 순서대로 (기본 생성이 해석·작문보다 먼저)
      for (const kind of DRILL_KINDS) {
        if (stop.current || !drills.includes(kind.key)) continue;
        await record(title, kind.label, () => generateDrillAction(p.id, kind.key));
      }
      if (!stop.current && types.length > 0) {
        await record(title, '변형문제', () => generateVariantsAction(p.id, types));
      }
      if (stop.current) break;
    }
    setRunning(false);
  }

  const row = (p: LocatedPassage, checked: boolean, onChange: () => void) => (
    <label key={p.id} className="flex items-start gap-2 py-1 text-sm">
      <input type="checkbox" checked={checked} onChange={onChange} disabled={running} className="mt-1" />
      <span className="w-40 shrink-0 text-xs text-neutral-500">
        {p.unit || p.groupTitle} {p.number != null ? `· ${p.number}번${p.estimated ? ' (추정)' : ''}` : ''}
      </span>
      <Link href={`/admin/hi-naesin/passages/${p.id}/edit`} target="_blank" className="text-neutral-800 hover:underline">{p.title}</Link>
    </label>
  );

  const box = 'rounded-xl border border-neutral-200 bg-white p-4 space-y-3';

  return (
    <div className="space-y-5">
      <fieldset disabled={running} className={box}>
        <h2 className="font-semibold">1. 시험 범위</h2>
        <select value="" className="w-full rounded-lg border border-neutral-200 p-2 text-sm"
          onChange={(e) => e.target.value && setItems((p) => [...p, { groupKey: e.target.value, units: [], mode: 'all', list: '' }])}>
          <option value="">+ 교재 · 교과서 · 모의고사 추가</option>
          {groups.map(([k, g]) => <option key={k} value={k}>{g.title}</option>)}
        </select>
        {items.map((item, i) => {
          const g = groups.find(([k]) => k === item.groupKey)?.[1];
          return (
            <div key={i} className="space-y-2 rounded-lg border border-neutral-100 bg-neutral-50 p-3">
              <div className="flex justify-between text-sm font-semibold">
                <span>{g?.title}</span>
                <button type="button" className="text-xs text-red-600" onClick={() => setItems((p) => p.filter((_, j) => j !== i))}>빼기</button>
              </div>
              {!!g?.units.length && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-neutral-500">단원 (안 고르면 전체)</span>
                  {g.units.map((u) => (
                    <button type="button" key={u} className={chip(item.units.includes(u))} onClick={() => patch(i, { units: toggle(item.units, u) })}>{u}</button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-neutral-500">번호</span>
                {MODES.map((m) => (
                  <button type="button" key={m.key} className={chip(item.mode === m.key)} onClick={() => patch(i, { mode: m.key })}>{m.label}</button>
                ))}
                {item.mode === 'list' && (
                  <input value={item.list} onChange={(e) => patch(i, { list: e.target.value })} placeholder="예: 1,3,5-8"
                    className="rounded-lg border border-neutral-200 px-2 py-1 text-xs" />
                )}
              </div>
            </div>
          );
        })}
        {items.length > 0 && (
          <div>
            <p className="text-sm font-semibold">선택된 지문 {selected.length}개</p>
            <p className="text-xs text-neutral-400">&quot;추정&quot; 번호는 단원명·제목에서 읽은 것입니다. 확인해 주세요.</p>
            <div className="mt-1 max-h-72 overflow-y-auto">
              {matched.map((p) => row(p, !excluded.includes(p.id), () => setExcluded((x) => toggle(x, p.id))))}
              {unnumbered.length > 0 && (
                <>
                  <p className="mt-3 text-xs font-semibold text-amber-700">번호를 알 수 없는 지문 {unnumbered.length}개 — 필요한 것만 체크</p>
                  {unnumbered.map((p) => row(p, added.includes(p.id), () => setAdded((x) => toggle(x, p.id))))}
                </>
              )}
            </div>
          </div>
        )}
      </fieldset>

      <fieldset disabled={running} className={box}>
        <h2 className="font-semibold">2. 만들 드릴</h2>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {DRILL_KINDS.map((k) => (
            <label key={k.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={drills.includes(k.key)} onChange={() => setDrills((d) => toggle(d, k.key))} />
              {k.label}
            </label>
          ))}
        </div>
        <p className="text-xs font-semibold text-neutral-500">변형문제 (객관식)</p>
        <div className="flex flex-wrap gap-1.5">
          {variants.map((v) => (
            <button type="button" key={v.key} className={chip(types.includes(v.key))} onClick={() => setTypes((t) => toggle(t, v.key))}>{v.label}</button>
          ))}
        </div>
      </fieldset>

      <div className={box}>
        <h2 className="font-semibold">3. 생성</h2>
        <p className="text-xs text-neutral-500">모두 비공개 상태로 저장됩니다. 이미 있는 드릴은 덮어쓰지 않고 건너뜁니다.</p>
        <div className="flex items-center gap-3">
          <button type="button" onClick={run} disabled={running || jobCount === 0}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {running ? '만드는 중…' : `생성 시작 (${jobCount}건)`}
          </button>
          {running && <button type="button" className="text-sm text-red-600" onClick={() => { stop.current = true; }}>현재 작업 후 중지</button>}
          {progress && <span className="text-sm text-neutral-600">{progress.done} / {progress.total}</span>}
        </div>
        {log.length > 0 && (
          <ul className="max-h-64 space-y-1 overflow-y-auto text-xs">
            {log.map((l, i) => (
              <li key={log.length - i} className={l.status === 'failed' ? 'text-red-600' : l.status === 'made' ? 'text-emerald-700' : 'text-neutral-500'}>
                {l.status === 'made' ? '생성' : l.status === 'failed' ? '실패' : '건너뜀'} · {l.title} · {l.drill} · {l.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <AssignPanel students={students} passageIds={selected.map((p) => p.id)} />

      <PublishPanel passageIds={selected.map((p) => p.id)} busy={running} />
    </div>
  );
}
