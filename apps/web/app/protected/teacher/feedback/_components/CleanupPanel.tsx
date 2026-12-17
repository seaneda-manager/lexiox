"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bulkCleanupAction } from "../actions";

export default function CleanupPanel({ wrong, writing, speaking, ready }: { wrong: number; writing: number; speaking: number; ready: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const total = wrong + writing + speaking;

  const run = () =>
    start(async () => {
      const r = await bulkCleanupAction().catch(() => ({ ok: false, message: "정리에 실패했습니다." }));
      setMsg(r.message);
      setConfirming(false);
      if (r.ok) router.refresh();
    });

  return (
    <section className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <h2 className="text-sm font-bold text-amber-900">30일 넘은 밀린 피드백 일괄 정리</h2>
      <p className="text-sm text-amber-900">
        오답 {wrong.toLocaleString()}건 · 쓰기 {writing}건 · 말하기 {speaking}건 ({total.toLocaleString()}건)
      </p>
      <p className="text-xs text-amber-800">삭제하지 않고 "정리됨"으로 표시합니다. 학생의 풀이·점수 기록은 그대로이고, 누가 언제 정리했는지 남습니다.</p>
      {!ready && <p className="text-xs font-semibold text-rose-700">정리 기록 표(20261218000001 마이그레이션)가 아직 없어 정리할 수 없습니다.</p>}
      {total === 0 && ready && <p className="text-sm text-emerald-700">정리할 항목이 없습니다.</p>}
      {total > 0 && ready && !confirming && (
        <button type="button" onClick={() => setConfirming(true)} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white">
          일괄 정리…
        </button>
      )}
      {confirming && (
        <div role="alertdialog" aria-label="일괄 정리 확인" className="space-y-2 rounded-xl border border-amber-400 bg-white p-3">
          <p className="text-sm font-semibold">{total.toLocaleString()}건을 정리됨으로 표시합니다. 계속할까요?</p>
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={run} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {pending ? "정리 중..." : "정리 실행"}
            </button>
            <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="rounded-lg border px-4 py-2 text-sm">
              취소
            </button>
          </div>
        </div>
      )}
      {msg && <p role="status" className="text-sm font-semibold text-slate-700">{msg}</p>}
    </section>
  );
}
