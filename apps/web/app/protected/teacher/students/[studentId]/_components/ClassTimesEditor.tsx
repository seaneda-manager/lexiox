"use client";

import { useState, useTransition } from "react";
import { saveClassTimesAction } from "../../actions";
import { WEEKDAYS } from "@/lib/teacher/oneOnOne";

type Slot = { weekday: number; start: string; end: string };

export default function ClassTimesEditor({ academyStudentId, initial }: { academyStudentId: string; initial: Slot[] }) {
  const [slots, setSlots] = useState<Slot[]>(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<Slot>) => setSlots((s) => s.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  const save = () =>
    start(async () => {
      const r = await saveClassTimesAction(academyStudentId, slots).catch(() => ({ ok: false, message: "저장에 실패했습니다." }));
      setMsg(r.message);
    });

  return (
    <details className="rounded-xl border bg-white p-3 text-sm">
      <summary className="cursor-pointer text-xs font-semibold text-gray-600">
        정규 수업 시간 {slots.length ? slots.map((s) => `${WEEKDAYS[s.weekday]} ${s.start}~${s.end}`).join(", ") : "(미등록)"}
      </summary>
      <div className="mt-3 space-y-2">
        {slots.map((s, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <select aria-label="요일" value={s.weekday} onChange={(e) => set(i, { weekday: Number(e.target.value) })} className="rounded-md border px-2 py-1 text-xs">
              {WEEKDAYS.map((w, d) => <option key={w} value={d}>{w}요일</option>)}
            </select>
            <input aria-label="시작" type="time" value={s.start} onChange={(e) => set(i, { start: e.target.value })} className="rounded-md border px-2 py-1 text-xs" />
            <span className="text-xs text-gray-400">~</span>
            <input aria-label="끝" type="time" value={s.end} onChange={(e) => set(i, { end: e.target.value })} className="rounded-md border px-2 py-1 text-xs" />
            <button type="button" onClick={() => setSlots((x) => x.filter((_, n) => n !== i))} className="text-xs text-rose-600">삭제</button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setSlots((x) => [...x, { weekday: 1, start: "19:00", end: "21:00" }])} className="rounded-lg border px-3 py-1 text-xs font-semibold">+ 시간 추가</button>
          <button type="button" disabled={pending} onClick={save} className="rounded-lg bg-gray-900 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50">{pending ? "저장 중..." : "저장"}</button>
          {msg && <span role="status" className="text-xs text-gray-500">{msg}</span>}
        </div>
      </div>
    </details>
  );
}
