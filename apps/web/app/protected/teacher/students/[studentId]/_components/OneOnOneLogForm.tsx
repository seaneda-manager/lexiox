"use client";

import { useState, useTransition } from "react";
import { saveOneOnOneLogAction } from "../../actions";
import { ACTIONS, CORRECTED, type LogItem, type OneOnOneLog } from "@/lib/teacher/oneOnOne";

const blank = (title: string): LogItem => ({ title, corrected: null, actions: [], note: "" });

export default function OneOnOneLogForm({
  studentId,
  today,
  suggestions,
  history,
}: {
  studentId: string;
  today: string;
  suggestions: string[];
  history: OneOnOneLog[];
}) {
  const [date, setDate] = useState(today);
  const [logs, setLogs] = useState(history);
  const existing = (d: string) => logs.find((l) => l.log_date === d);
  const [items, setItems] = useState<LogItem[]>(existing(today)?.items ?? []);
  const [memo, setMemo] = useState(existing(today)?.memo ?? "");
  const [custom, setCustom] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const load = (d: string) => {
    setDate(d);
    setItems(existing(d)?.items ?? []);
    setMemo(existing(d)?.memo ?? "");
    setMsg(null);
  };
  const patch = (i: number, p: Partial<LogItem>) => setItems((x) => x.map((it, n) => (n === i ? { ...it, ...p } : it)));
  const add = (title: string) => {
    const t = title.trim();
    if (t && !items.some((i) => i.title === t)) setItems((x) => [...x, blank(t)]);
  };

  const save = () =>
    start(async () => {
      const r = await saveOneOnOneLogAction(studentId, date, items, memo).catch(() => ({ ok: false, message: "저장에 실패했습니다." }));
      setMsg(r.message);
      if (r.ok) setLogs((l) => [{ id: date, log_date: date, items, memo }, ...l.filter((x) => x.log_date !== date)].sort((a, b) => b.log_date.localeCompare(a.log_date)));
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          수업 날짜
          <input type="date" value={date} onChange={(e) => load(e.target.value)} className="rounded-md border px-2 py-1 text-sm font-normal" />
        </label>
        {existing(date) && <span className="text-xs text-emerald-700">이 날짜의 기록을 수정 중</span>}
      </div>

      <section className="space-y-2 rounded-2xl border bg-white p-4">
        <h3 className="text-sm font-bold text-gray-700">오늘 다룬 약점</h3>
        <div className="flex flex-wrap items-center gap-2">
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} disabled={items.some((i) => i.title === s)} className="rounded-full border px-3 py-1 text-xs hover:bg-gray-50 disabled:opacity-40">
              + {s}
            </button>
          ))}
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="직접 입력" className="rounded-md border px-2 py-1 text-xs" />
          <button type="button" onClick={() => { add(custom); setCustom(""); }} className="rounded-md border px-2 py-1 text-xs font-semibold">추가</button>
        </div>
        {!items.length && <p className="text-xs text-gray-400">약점을 추가하면 교정 여부와 조치를 고를 수 있습니다.</p>}

        <ul className="space-y-3">
          {items.map((it, i) => (
            <li key={it.title} className="space-y-2 rounded-xl border border-gray-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{it.title}</p>
                <button type="button" onClick={() => setItems((x) => x.filter((_, n) => n !== i))} className="text-xs text-rose-600">빼기</button>
              </div>
              <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">교정 여부</legend>
                {CORRECTED.map((c) => (
                  <label key={c.value} className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold ${it.corrected === c.value ? "border-gray-900 bg-gray-900 text-white" : "bg-white text-gray-600"}`}>
                    <input type="radio" name={`c-${i}`} className="sr-only" checked={it.corrected === c.value} onChange={() => patch(i, { corrected: c.value })} />
                    {c.label}
                  </label>
                ))}
              </fieldset>
              <fieldset className="flex flex-wrap gap-2">
                <legend className="mb-1 w-full text-[11px] text-gray-500">조치 (여러 개 선택)</legend>
                {ACTIONS.map((a) => {
                  const on = it.actions.includes(a);
                  return (
                    <label key={a} className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${on ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-700" : "bg-white text-gray-600"}`}>
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => patch(i, { actions: on ? it.actions.filter((x) => x !== a) : [...it.actions, a] })} />
                      {a}
                    </label>
                  );
                })}
              </fieldset>
              <input value={it.note} onChange={(e) => patch(i, { note: e.target.value })} placeholder="메모 (예: 관계사절 선행사 찾기부터 다시, 10문제)" className="w-full rounded-md border px-2 py-1.5 text-xs" />
            </li>
          ))}
        </ul>
      </section>

      <label className="block space-y-1 text-sm font-semibold">
        전체 메모
        <textarea value={memo} onChange={(e) => setMemo(e.target.value)} rows={3} className="w-full rounded-xl border px-3 py-2 text-sm font-normal" placeholder="오늘 1:1 수업에서 특별히 남길 것" />
      </label>

      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="rounded-xl bg-gray-900 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? "저장 중..." : "로그 저장"}</button>
        {msg && <span role="status" className="text-xs text-gray-600">{msg}</span>}
      </div>

      {!!logs.length && (
        <section className="space-y-2">
          <h3 className="text-sm font-bold text-gray-700">지난 로그</h3>
          <ul className="space-y-2">
            {logs.map((l) => (
              <li key={l.log_date} className="rounded-xl border bg-white p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{l.log_date}</span>
                  <button type="button" onClick={() => load(l.log_date)} className="text-indigo-600">수정</button>
                </div>
                {l.items.map((it) => (
                  <p key={it.title} className="mt-1 text-gray-700">
                    · <b>{it.title}</b> — {CORRECTED.find((c) => c.value === it.corrected)?.label ?? "미표시"}
                    {!!it.actions.length && ` · ${it.actions.join(", ")}`}
                    {it.note && ` (${it.note})`}
                  </p>
                ))}
                {l.memo && <p className="mt-1 text-gray-500">{l.memo}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
