'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { KIND_KEYS, kindSpec, type KindKey } from '@/lib/hi-naesin/mockExam/catalog';
import { checkFormat, formatTotals, type ExamFormat, type FormatRow } from '@/lib/hi-naesin/mockExam/format';
import { deleteFormatAction, saveFormatAction } from './actions';

const GRADES = [{ v: 'H1', l: '고1' }, { v: 'H2', l: '고2' }, { v: 'H3', l: '고3' }, { v: '', l: '학년 무관' }];
const gradeLabel = (g: string) => GRADES.find((x) => x.v === g)?.l ?? g;

const EMPTY: ExamFormat = { id: '', schoolName: '', grade: 'H1', name: '', rows: [], onePassagePerQuestion: true, note: '' };

const input = 'rounded-lg border border-neutral-200 px-2 py-1.5 text-sm';

export default function FormatsClient({ formats, schools }: { formats: ExamFormat[]; schools: string[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<ExamFormat | null>(null);
  const [message, setMessage] = useState('');
  const [pending, start] = useTransition();

  const open = (f: ExamFormat, copy = false) => {
    setMessage('');
    setEdit({ ...f, rows: f.rows.map((r) => ({ ...r })), id: copy ? '' : f.id, name: copy ? `${f.name} (복사)` : f.name });
  };

  function save() {
    if (!edit) return;
    start(async () => {
      const r = await saveFormatAction(edit);
      if (r.error) { setMessage(r.error); return; }
      setMessage('저장했습니다.');
      setEdit(null);
      router.refresh();
    });
  }

  function remove(f: ExamFormat) {
    if (!confirm(`"${f.schoolName} ${gradeLabel(f.grade)} ${f.name}" 형식을 지울까요?`)) return;
    start(async () => {
      const r = await deleteFormatAction(f.id);
      setMessage(r.error ?? '지웠습니다.');
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {message && <p className="text-sm font-medium text-emerald-700">{message}</p>}

      {!edit && (
        <>
          <div className="space-y-2">
            {formats.map((f) => {
              const t = formatTotals(f.rows);
              return (
                <div key={f.id} className="rounded-xl border border-neutral-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {f.schoolName} {gradeLabel(f.grade)} · {f.name}
                        {f.builtin && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500">기본값</span>}
                      </p>
                      <p className="text-xs text-neutral-500">
                        객관식 {t.mcCount}문항 {t.mcPoints}점 + 서답형 {t.writtenCount}문항 {t.writtenPoints}점 = {t.totalPoints}점
                        {f.onePassagePerQuestion ? ' · 지문 하나에 한 문항' : ''}
                      </p>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <button type="button" className="rounded-lg border px-3 py-1.5" onClick={() => open(f)}>{f.builtin ? '고쳐서 저장' : '수정'}</button>
                      <button type="button" className="rounded-lg border px-3 py-1.5" onClick={() => open(f, true)}>복사해서 새로</button>
                      {!f.builtin && <button type="button" className="rounded-lg border px-3 py-1.5 text-red-600" disabled={pending} onClick={() => remove(f)}>삭제</button>}
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                    {f.rows.map((r, i) => <span key={i} className="mr-2 inline-block">{kindSpec(r.kind).label} {r.count}×{r.points}</span>)}
                  </p>
                </div>
              );
            })}
          </div>
          <button type="button" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => open(EMPTY)}>
            + 새 형식
          </button>
        </>
      )}

      {edit && <Editor value={edit} onChange={setEdit} schools={schools} onSave={save} onCancel={() => setEdit(null)} pending={pending} />}
    </div>
  );
}

function Editor({ value: f, onChange, schools, onSave, onCancel, pending }: {
  value: ExamFormat; onChange: (f: ExamFormat) => void; schools: string[];
  onSave: () => void; onCancel: () => void; pending: boolean;
}) {
  const set = (over: Partial<ExamFormat>) => onChange({ ...f, ...over });
  const setRow = (i: number, over: Partial<FormatRow>) => set({ rows: f.rows.map((r, j) => (j === i ? { ...r, ...over } : r)) });
  const move = (i: number, d: number) => {
    const rows = [...f.rows];
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    set({ rows });
  };
  const t = formatTotals(f.rows);
  const { errors, warnings } = checkFormat(f);

  return (
    <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4">
      <h2 className="font-semibold">{f.id && !f.id.startsWith('builtin:') ? '형식 수정' : '새 형식'}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs text-neutral-500">
          학교 (지문에 적힌 이름과 같게)
          <input list="school-list" className={`${input} w-full`} value={f.schoolName} onChange={(e) => set({ schoolName: e.target.value })} placeholder="신송고등학교" />
          <datalist id="school-list">{schools.map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        <label className="space-y-1 text-xs text-neutral-500">
          학년
          <select className={`${input} w-full`} value={f.grade} onChange={(e) => set({ grade: e.target.value })}>
            {GRADES.map((g) => <option key={g.v} value={g.v}>{g.l}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-xs text-neutral-500">
          형식 이름
          <input className={`${input} w-full`} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="2학기 중간" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.onePassagePerQuestion} onChange={(e) => set({ onePassagePerQuestion: e.target.checked })} />
        지문 하나에 한 문항만 낸다
      </label>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-neutral-500">
            <th className="py-1">유형</th><th className="w-20">문항 수</th><th className="w-24">배점(각)</th><th className="w-16">소계</th><th className="w-28" />
          </tr>
        </thead>
        <tbody>
          {f.rows.map((r, i) => (
            <tr key={i} className="border-t border-neutral-100">
              <td className="py-1.5">
                <select className={input} value={r.kind} onChange={(e) => setRow(i, { kind: e.target.value as KindKey })}>
                  <optgroup label="객관식">
                    {KIND_KEYS.filter((k) => kindSpec(k).section === 'mc').map((k) => <option key={k} value={k}>{kindSpec(k).label}</option>)}
                  </optgroup>
                  <optgroup label="서답형">
                    {KIND_KEYS.filter((k) => kindSpec(k).section === 'written').map((k) => <option key={k} value={k}>{kindSpec(k).label}</option>)}
                  </optgroup>
                </select>
              </td>
              <td><input type="number" min={1} max={40} className={`${input} w-16`} value={r.count} onChange={(e) => setRow(i, { count: Number(e.target.value) })} /></td>
              <td><input type="number" min={0} step={0.1} className={`${input} w-20`} value={r.points} onChange={(e) => setRow(i, { points: Number(e.target.value) })} /></td>
              <td className="text-xs text-neutral-500">{Math.round(r.count * r.points * 10) / 10}</td>
              <td className="space-x-1 text-right text-xs">
                <button type="button" onClick={() => move(i, -1)}>↑</button>
                <button type="button" onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="text-red-600" onClick={() => set({ rows: f.rows.filter((_, j) => j !== i) })}>빼기</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="rounded-lg border px-3 py-1.5 text-xs" onClick={() => set({ rows: [...f.rows, { kind: 'topic', count: 1, points: 3 }] })}>
        + 유형 추가
      </button>
      <p className="text-xs text-neutral-500">
        같은 유형이라도 배점이 다르면 줄을 나눠 적으세요. 시험지에는 객관식이 적은 순서대로, 서답형은 그 뒤에 나옵니다.
      </p>

      <label className="block space-y-1 text-xs text-neutral-500">
        메모 (기출 출처 등)
        <input className={`${input} w-full`} value={f.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </label>

      <p className="text-sm font-semibold">
        객관식 {t.mcCount}문항 {t.mcPoints}점 + 서답형 {t.writtenCount}문항 {t.writtenPoints}점 = {t.totalPoints}점
      </p>
      {[...errors, ...warnings].map((m) => <p key={m} className={`text-xs ${errors.includes(m) ? 'text-red-600' : 'text-amber-700'}`}>{m}</p>)}

      <div className="flex gap-2">
        <button type="button" disabled={pending || errors.length > 0} onClick={onSave}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
          {pending ? '저장 중…' : '저장'}
        </button>
        <button type="button" className="rounded-lg border px-4 py-2 text-sm" onClick={onCancel}>취소</button>
      </div>
    </div>
  );
}
