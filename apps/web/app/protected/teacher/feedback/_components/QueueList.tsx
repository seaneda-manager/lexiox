"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markReviewedAction, markStudentReviewedAction } from "../actions";
import { PART_LABEL } from "@/lib/diagnosis/taxonomy";
import type { Item } from "@/lib/diagnosis/types";

export default function QueueList({ studentId, items }: { studentId: string; items: Item[] }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const left = items.filter((i) => !done.has(i.key));

  const one = (id: string) =>
    start(async () => {
      const r = await markReviewedAction([id]).catch(() => ({ ok: false, message: "저장에 실패했습니다." }));
      if (r.ok) setDone((d) => new Set(d).add(id));
      else setMsg(r.message);
    });
  const all = () =>
    start(async () => {
      const r = await markStudentReviewedAction(studentId).catch(() => ({ ok: false, message: "저장에 실패했습니다." }));
      setMsg(r.message);
      if (r.ok) router.refresh();
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">최근 30일 미확인 오답 {left.length}건</p>
        {left.length > 0 && (
          <button type="button" disabled={pending} onClick={all} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
            이 학생 전부 확인 처리
          </button>
        )}
      </div>
      {msg && <p role="status" className="text-xs text-slate-600">{msg}</p>}
      {!left.length && <p className="rounded-xl border border-dashed bg-white p-6 text-center text-sm text-slate-400">확인할 오답이 없습니다.</p>}
      <ul className="space-y-2">
        {left.slice(0, 60).map((i) => (
          <li key={i.key} className="space-y-1.5 rounded-xl border bg-white p-3">
            <p className="text-[11px] text-slate-400">
              {PART_LABEL[i.part] ?? i.part}
              {i.category && ` · ${i.category}`} · {new Date(i.at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
            </p>
            {i.context && <p className="text-xs text-slate-500">{i.context}</p>}
            <p className="text-sm font-medium leading-snug">{i.question}</p>
            <p className="rounded-md bg-rose-50 px-2 py-1 text-xs text-rose-800">학생 답: {i.myAnswer ?? "답 내용이 남지 않는 유형"}</p>
            {i.correctAnswer && <p className="rounded-md bg-emerald-50 px-2 py-1 text-xs text-emerald-800">정답: {i.correctAnswer}</p>}
            <button type="button" disabled={pending} onClick={() => one(i.key)} className="rounded-lg border px-3 py-1 text-xs font-semibold disabled:opacity-50">
              확인함
            </button>
          </li>
        ))}
      </ul>
      {left.length > 60 && <p className="text-xs text-slate-400">처음 60건만 표시합니다. 확인하면 다음 건이 나타납니다.</p>}
    </div>
  );
}
