"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeAssignmentsAction } from "../../assignment-actions";
import type { AssignmentKind, AssignmentRow } from "@/lib/teacher/assignments";

const LABEL: Record<AssignmentKind, string> = {
  hi_naesin: "Hi-내신 지문",
  vocab: "단어 Day",
  middle_naesin: "중학내신 단원",
  toefl: "TOEFL 시험",
};
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }) : "—");
const ageDays = (iso: string | null) => (iso ? (Date.now() - Date.parse(iso)) / 86400000 : 0);

export default function AssignmentManager({ studentId, studentName, rows }: { studentId: string; studentName: string; rows: AssignmentRow[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const keyOf = (r: AssignmentRow) => `${r.kind}:${r.id}`;

  const groups = useMemo(() => (Object.keys(LABEL) as AssignmentKind[]).map((k) => ({ kind: k, list: rows.filter((r) => r.kind === k) })).filter((g) => g.list.length), [rows]);
  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const selectOld = (days: number) => setPicked(new Set(rows.filter((r) => r.removable && ageDays(r.dueAt ?? r.assignedAt) > days).map(keyOf)));

  const summary = (Object.keys(LABEL) as AssignmentKind[])
    .map((k) => [k, rows.filter((r) => r.kind === k && picked.has(keyOf(r))).length] as const)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${LABEL[k]} ${n}건`)
    .join(", ");

  const run = () =>
    start(async () => {
      const picks = rows.filter((r) => picked.has(keyOf(r))).map((r) => ({ kind: r.kind, id: r.id }));
      const r = await removeAssignmentsAction(studentId, picks, reason).catch(() => ({ ok: false, message: "제거에 실패했습니다." }));
      setMsg(r.message);
      setConfirming(false);
      if (r.ok) { setPicked(new Set()); router.refresh(); }
    });

  if (!rows.length) return <p className="rounded-xl border border-dashed bg-white p-8 text-center text-sm text-gray-400">배정된 항목이 없습니다.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-gray-600">빠른 선택</span>
        <button type="button" onClick={() => selectOld(90)} className="rounded-full border bg-white px-3 py-1 font-semibold">90일 지난 것</button>
        <button type="button" onClick={() => selectOld(30)} className="rounded-full border bg-white px-3 py-1 font-semibold">30일 지난 것</button>
        <button type="button" onClick={() => setPicked(new Set())} className="rounded-full border bg-white px-3 py-1 text-gray-500">선택 해제</button>
        <span className="text-gray-400">기준: 마감일, 없으면 배정일</span>
      </div>

      {groups.map((g) => (
        <section key={g.kind} className="overflow-hidden rounded-2xl border bg-white">
          <h3 className="border-b bg-gray-50 px-4 py-2 text-sm font-bold text-gray-700">{LABEL[g.kind]} <span className="font-normal text-gray-400">· {g.list.length}건</span></h3>
          <ul className="divide-y">
            {g.list.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                <input type="checkbox" aria-label={`${r.title} 선택`} disabled={!r.removable} checked={picked.has(keyOf(r))} onChange={() => toggle(keyOf(r))} />
                <span className="min-w-0 flex-1 truncate">{r.title}</span>
                <span className="shrink-0 text-[11px] text-gray-400">배정 {day(r.assignedAt)} · 마감 {day(r.dueAt)}</span>
                {r.note && <span className="shrink-0 text-[11px] text-amber-700">{r.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="sticky bottom-2 space-y-2 rounded-2xl border bg-white p-3 shadow">
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="제거 사유 (선택, 예: 중간고사 끝남)" className="w-full rounded-md border px-3 py-1.5 text-sm" />
        {!confirming ? (
          <button type="button" disabled={!picked.size} onClick={() => setConfirming(true)} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            선택한 {picked.size}건 제거…
          </button>
        ) : (
          <div role="alertdialog" aria-label="배정 제거 확인" className="space-y-2">
            <p className="text-sm font-semibold">{studentName}의 {summary}을 제거합니다. 풀이 기록은 그대로 남고, 제거 내용은 기록됩니다. 계속할까요?</p>
            <div className="flex gap-2">
              <button type="button" disabled={pending} onClick={run} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending ? "제거 중..." : "제거 실행"}</button>
              <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="rounded-lg border px-4 py-2 text-sm">취소</button>
            </div>
          </div>
        )}
        {msg && <p role="status" className="text-xs font-semibold text-gray-700">{msg}</p>}
      </div>
    </div>
  );
}
