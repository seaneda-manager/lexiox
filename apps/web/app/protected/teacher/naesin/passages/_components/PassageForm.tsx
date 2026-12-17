"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPassageAction, updatePassageAction, deletePassageAction, setPassagePublishedAction } from "../actions";

export type PassageInit = {
  id?: string; source_type?: string; grade?: string; exam_year?: number | null; exam_month?: number | null; question_number?: number | null;
  school_name?: string | null; textbook_name?: string | null; unit_label?: string | null; book_name?: string | null; book_unit?: string | null;
  title?: string | null; passage_text?: string; translation_ko?: string | null; is_published?: boolean;
};

const inp = "w-full rounded-lg border px-3 py-2 text-sm";
const Field = ({ label, name, def, ph }: { label: string; name: string; def?: string | number | null; ph?: string }) => (
  <label className="block space-y-1">
    <span className="text-xs font-medium text-slate-600">{label}</span>
    <input name={name} defaultValue={def ?? ""} placeholder={ph} className={inp} />
  </label>
);

export default function PassageForm({ init, readOnly }: { init?: PassageInit; readOnly?: boolean }) {
  const editing = !!init?.id;
  const [source, setSource] = useState(init?.source_type ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await (editing ? updatePassageAction(init!.id!, fd) : createPassageAction(fd)).catch(() => ({ ok: false, error: "저장에 실패했습니다.", id: undefined }));
      if (!r.ok) return setMsg({ ok: false, text: r.error ?? "저장에 실패했습니다." });
      if (!editing && r.id) return router.push(`/teacher/naesin/passages/${r.id}`);
      setMsg({ ok: true, text: "저장했습니다." });
      router.refresh();
    });
  };

  const togglePublish = () =>
    start(async () => {
      const r = await setPassagePublishedAction(init!.id!, !init!.is_published);
      setMsg({ ok: r.ok, text: r.ok ? (init!.is_published ? "비공개로 바꿨습니다." : "공개했습니다. 학생에게 배정하면 보입니다.") : r.error ?? "실패" });
      if (r.ok) router.refresh();
    });

  const del = () =>
    start(async () => {
      const r = await deletePassageAction(init!.id!);
      setConfirmDel(false);
      if (r.ok) router.push("/teacher/naesin/passages");
      else setMsg({ ok: false, text: r.error ?? "삭제하지 못했습니다." });
    });

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={readOnly || pending} className="space-y-4">
        <section className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">출처 *</span>
            <select name="source_type" required value={source} onChange={(e) => setSource(e.target.value)} className={inp}>
              <option value="">선택하세요</option>
              <option value="textbook">교과서 (학교 내신)</option>
              <option value="mock_exam">모의고사</option>
              <option value="external_book">외부교재</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">학년 *</span>
            <select name="grade" required defaultValue={init?.grade ?? ""} className={inp}>
              <option value="">선택하세요</option>
              {[["M1", "중1"], ["M2", "중2"], ["M3", "중3"], ["H1", "고1"], ["H2", "고2"], ["H3", "고3"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          {source === "textbook" && (
            <>
              <Field label="학교명" name="school_name" def={init?.school_name} ph="예: 신송고등학교" />
              <Field label="교과서명" name="textbook_name" def={init?.textbook_name} ph="예: 천재 (이재영)" />
              <Field label="단원" name="unit_label" def={init?.unit_label} ph="예: Lesson 3" />
            </>
          )}
          {source === "mock_exam" && (
            <>
              <Field label="연도" name="exam_year" def={init?.exam_year} ph="2025" />
              <Field label="월" name="exam_month" def={init?.exam_month} ph="9" />
              <Field label="문제 번호" name="question_number" def={init?.question_number} ph="34" />
            </>
          )}
          {source === "external_book" && (
            <>
              <Field label="책 이름" name="book_name" def={init?.book_name} />
              <Field label="책 단원" name="book_unit" def={init?.book_unit} />
            </>
          )}
        </section>
        <section className="space-y-3 rounded-2xl border bg-white p-4">
          <Field label="제목" name="title" def={init?.title} ph="예: Q20 - Adding Global Citizenship" />
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">영어 지문 *</span>
            <textarea name="passage_text" required rows={10} defaultValue={init?.passage_text ?? ""} className={inp} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">한글 해석 (문장 순서대로 넣으면 문장별로 맞춰 줍니다)</span>
            <textarea name="translation_ko" rows={6} defaultValue={init?.translation_ko ?? ""} className={inp} />
          </label>
        </section>
      </fieldset>

      {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.text}</p>}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{editing ? "저장" : "등록"}</button>
          {editing && (
            <>
              <button type="button" disabled={pending} onClick={togglePublish} className="rounded-lg border px-4 py-2 text-sm font-semibold">
                {init!.is_published ? "비공개로 돌리기" : "공개하기"}
              </button>
              {!confirmDel ? (
                <button type="button" onClick={() => setConfirmDel(true)} className="rounded-lg border border-rose-300 px-4 py-2 text-sm text-rose-700">삭제…</button>
              ) : (
                <span role="alertdialog" aria-label="지문 삭제 확인" className="flex items-center gap-2 text-sm">
                  <b>이 지문과 딸린 drill이 지워집니다. 되돌릴 수 없어요.</b>
                  <button type="button" disabled={pending} onClick={del} className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white">삭제 실행</button>
                  <button type="button" onClick={() => setConfirmDel(false)} className="rounded-lg border px-3 py-1.5">취소</button>
                </span>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}
