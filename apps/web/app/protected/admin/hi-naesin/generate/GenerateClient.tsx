'use client';

import { useRef, useState } from 'react';
import type { LocatedPassage } from '@/lib/hi-naesin/examRange';
import type { AiVariantType } from '@/lib/hi-naesin/variant-generator';
import AssignPanel, { type Student } from './AssignPanel';
import RangePicker, { chip } from './RangePicker';
import PublishPanel from './PublishPanel';
import ReviewPublishPanel from './ReviewPublishPanel';
import IdiomPanel from './IdiomPanel';
import { generateDrillAction, generateVariantsAction, type JobResult } from './actions';
import { DRILL_KINDS, type DrillKey } from './kinds';

type Variant = { key: AiVariantType; label: string };
type Log = { title: string; drill: string } & JobResult;

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function GenerateClient({
  passages, variants, students,
}: { passages: LocatedPassage[]; variants: Variant[]; students: Student[] }) {
  const [selected, setSelected] = useState<LocatedPassage[]>([]);
  const [drills, setDrills] = useState<DrillKey[]>([]);
  const [types, setTypes] = useState<AiVariantType[]>([]);
  const [log, setLog] = useState<Log[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [running, setRunning] = useState(false);
  const stop = useRef(false);

  const jobCount = selected.length * (drills.length + (types.length > 0 ? 1 : 0));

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

  const box = 'rounded-xl border border-neutral-200 bg-white p-4 space-y-3';

  return (
    <div className="space-y-5">
      <div className={box}>
        <h2 className="font-semibold">1. 시험 범위</h2>
        <RangePicker passages={passages} disabled={running} onChange={setSelected} />
      </div>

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

      <IdiomPanel passages={selected.map((p) => ({ id: p.id, title: p.title }))} busy={running} />

      <AssignPanel students={students} passageIds={selected.map((p) => p.id)} />

      <PublishPanel passageIds={selected.map((p) => p.id)} busy={running} />

      <ReviewPublishPanel passages={selected.map((p) => ({ id: p.id, title: p.title }))} busy={running} />
    </div>
  );
}
