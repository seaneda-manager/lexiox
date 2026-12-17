'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { passageEditHref } from '@/lib/naesin/passageHref';
import { useEffect, useMemo, useState } from 'react';
import { matchRange, type LocatedPassage, type NumberMode, type RangeItem } from '@/lib/hi-naesin/examRange';

const MODES: Array<{ key: NumberMode; label: string }> = [
  { key: 'all', label: '전체' }, { key: 'odd', label: '홀수' },
  { key: 'even', label: '짝수' }, { key: 'list', label: '지정 번호' },
];

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
export const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-xs ${on ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-800' : 'border-neutral-200 text-neutral-600'}`;

/** 시험 범위: 교재·교과서·모의고사 → 단원 → 번호. 고른 지문 목록을 onChange 로 알린다. */
export default function RangePicker({
  passages, disabled, onChange,
}: { passages: LocatedPassage[]; disabled?: boolean; onChange: (selected: LocatedPassage[]) => void }) {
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

  const pathname = usePathname();
  const { matched, unnumbered } = useMemo(() => matchRange(passages, items), [passages, items]);
  const selected = useMemo(() => [
    ...matched.filter((p) => !excluded.includes(p.id)),
    ...unnumbered.filter((p) => added.includes(p.id)),
  ], [matched, unnumbered, excluded, added]);

  const selectedKey = selected.map((p) => p.id).join(',');
  useEffect(() => { onChange(selected); }, [selectedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (i: number, over: Partial<RangeItem>) =>
    setItems((prev) => prev.map((it, j) => (j === i ? { ...it, ...over } : it)));

  const row = (p: LocatedPassage, checked: boolean, change: () => void) => (
    <label key={p.id} className="flex items-start gap-2 py-1 text-sm">
      <input type="checkbox" checked={checked} onChange={change} disabled={disabled} className="mt-1" />
      <span className="w-40 shrink-0 text-xs text-neutral-500">
        {p.unit || p.groupTitle} {p.number != null ? `· ${p.number}번${p.estimated ? ' (추정)' : ''}` : ''}
      </span>
      <Link href={passageEditHref(pathname, p.id)} target="_blank" className="text-neutral-800 hover:underline">{p.title}</Link>
    </label>
  );

  return (
    <fieldset disabled={disabled} className="space-y-3">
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
  );
}
