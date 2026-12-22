'use client';

import { useState } from 'react';
import { saveConceptPlanAction, saveConceptPlansForStudentsAction } from '../actions';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export type BookOption = { id: string; title: string; units: { id: string; label: string }[] };
export type ConceptPlanInitial = {
  studentId: string;
  kind?: 'regular' | 'naesin';
  bookId: string | null;
  currentUnitId: string | null;
  level: number;
  startDate: string;
  weekdays: number[];
  perSession: number;
  scheduleUnit?: 'concept' | 'book_unit';
};

const input = 'w-full rounded-xl border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-neutral-400 disabled:bg-neutral-50';

// 학생 · 교재 · 지금 나가는 단원 · 레벨(1~5) · 페이스를 정한다. 이미 플랜이 있는 학생이면 바꾸고 오늘부터 다시 잡는다.
export default function ConceptPlanForm({
  students,
  books,
  today,
  initial,
  onDone,
}: {
  students: { id: string; name: string; grade?: string }[];
  books: BookOption[];
  today: string;
  initial?: ConceptPlanInitial;
  onDone?: () => void;
}) {
  const [kind, setKind] = useState<'regular' | 'naesin'>(initial?.kind ?? 'regular');
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [gradeFilter, setGradeFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const grades = [...new Set(students.map((s) => s.grade).filter((g): g is string => !!g))].sort();
  const shown = students.filter((s) => (!gradeFilter || s.grade === gradeFilter) && (!nameFilter || s.name.includes(nameFilter)));
  const toggleStudent = (id: string) => setStudentIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const [bookId, setBookId] = useState(initial?.bookId ?? '');
  const [unitId, setUnitId] = useState(initial?.currentUnitId ?? '');
  const [level, setLevel] = useState(initial?.level ?? 1);
  const [startDate, setStartDate] = useState(initial?.startDate ?? today);
  const [weekdays, setWeekdays] = useState<number[]>(initial?.weekdays ?? [1, 4]);
  const [perSession, setPerSession] = useState(initial?.perSession ?? 1);
  const [byUnit, setByUnit] = useState(initial?.scheduleUnit === 'book_unit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const book = books.find((b) => b.id === bookId);
  const toggle = (d: number) => setWeekdays((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d].sort()));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    const base = { kind, bookId: bookId || null, currentUnitId: unitId || null, level, startDate, weekdays, perSession, scheduleUnit: byUnit ? ('book_unit' as const) : initial?.scheduleUnit === 'book_unit' ? ('concept' as const) : undefined };
    if (initial) {
      const res = await saveConceptPlanAction({ studentId: initial.studentId, ...base });
      setSaving(false);
      if ('error' in res) return setError(res.error);
      setMessage(`저장했습니다 — 개념 ${res.created}개를 일정에 배치했습니다.`);
      onDone?.();
      return;
    }
    const res = await saveConceptPlansForStudentsAction({ studentIds, ...base });
    setSaving(false);
    if ('error' in res) return setError(res.error);
    setMessage(`저장했습니다 — ${res.students}명에게 같은 일정을 배치했습니다(개념 ${res.created}개).`);
    setStudentIds([]);
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5">
      {!initial && <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-400">학생 스케줄 만들기 / 바꾸기</h2>}

      {!initial && (
        <label className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${kind === 'naesin' ? 'border-amber-300 bg-amber-50' : 'border-neutral-200'}`}>
          <input type="checkbox" checked={kind === 'naesin'} onChange={(e) => setKind(e.target.checked ? 'naesin' : 'regular')} className="mt-0.5" />
          <span>
            <b>내신용 스케줄</b>
            <span className="block text-xs font-normal text-neutral-500">
              체크하면 정규 일정과 따로 &quot;내신&quot; 목록에 만들어집니다. 시험기간에도 멈추지 않습니다. 시험 범위(개념 목록)로 만들려면 <a href="/admin/exam-scope" className="underline">내신 시험 범위</a> 화면을 쓰세요.
            </span>
          </span>
        </label>
      )}

      {!initial && (
        <div className="space-y-2 text-xs font-semibold text-neutral-600">
          <div className="flex flex-wrap items-center gap-2">
            <span>학생 (여러 명 선택 = 같은 일정으로 한 번에 배정)</span>
            <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="rounded-lg border border-neutral-200 px-2 py-1 text-xs">
              <option value="">전체 학년</option>
              {grades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <input value={nameFilter} onChange={(e) => setNameFilter(e.target.value)} placeholder="이름 검색" className="rounded-lg border border-neutral-200 px-2 py-1 text-xs" />
            <button type="button" onClick={() => setStudentIds((p) => [...new Set([...p, ...shown.map((s) => s.id)])])} className="rounded-lg border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-50">
              보이는 학생 전체 선택
            </button>
            <button type="button" onClick={() => setStudentIds([])} className="rounded-lg border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-50">
              선택 해제
            </button>
          </div>
          <div className="grid max-h-48 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-neutral-200 p-2 sm:grid-cols-3">
            {shown.map((s) => (
              <label key={s.id} className="flex items-center gap-1.5 font-normal">
                <input type="checkbox" checked={studentIds.includes(s.id)} onChange={() => toggleStudent(s.id)} />
                {s.name}
                {s.grade ? <span className="text-neutral-400">({s.grade})</span> : null}
              </label>
            ))}
          </div>
          <p className="font-normal text-neutral-500">{studentIds.length}명 선택됨. 이미 스케줄이 있는 학생은 이 설정으로 바뀌고 오늘부터 다시 잡힙니다.</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs font-semibold text-neutral-600">
          학생이 보는 교재
          <select
            value={bookId}
            onChange={(e) => {
              setBookId(e.target.value);
              setUnitId('');
            }}
            className={input}
          >
            <option value="">교재 없음 — 개념 난이도순</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-neutral-600">
          지금 나가는 단원
          <select value={unitId} onChange={(e) => setUnitId(e.target.value)} disabled={!book} className={input}>
            <option value="">{book ? '처음부터' : '교재를 먼저 고르세요'}</option>
            {book?.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-[11px] text-neutral-500 sm:col-span-2">
          그 단원부터 교재 순서대로, 단원에 연결된 개념을 배정합니다. 같은 개념이 여러 단원에 걸려 있으면 한 번만 배정하고, 현재 단원 앞에서 이미 다룬 개념은 건너뜁니다.
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-neutral-600">수업(문법) 요일</label>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((label, d) => (
            <button
              key={d}
              type="button"
              onClick={() => toggle(d)}
              className={`h-9 w-9 rounded-full border text-xs font-medium transition ${
                weekdays.includes(d) ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 text-neutral-600 hover:border-neutral-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <label className="space-y-1.5 text-xs font-semibold text-neutral-600">
          학생 레벨 (1~5)
          <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className={input}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                L{n}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-neutral-600">
          {byUnit ? '하루 유닛 수' : '하루 개념 수'}
          <input type="number" min={1} max={10} value={perSession} onChange={(e) => setPerSession(Math.max(1, Number(e.target.value) || 1))} className={input} />
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-neutral-600">
          시작일
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={input} />
        </label>
      </div>

      <label className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${byUnit ? 'border-indigo-300 bg-indigo-50' : 'border-neutral-200'}`}>
        <input type="checkbox" checked={byUnit} onChange={(e) => setByUnit(e.target.checked)} disabled={!bookId} className="mt-0.5" />
        <span>
          <b>책 유닛 단위로 배정</b>
          <span className="block text-xs font-normal text-neutral-500">
            체크하면 개념이 아니라 교재의 유닛(챕터-번호)을 순서대로 하루에 "하루 유닛 수"개씩 배정합니다. 교재가 필요합니다.
          </span>
        </span>
      </label>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-600">{error}</div>}
      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">{message}</div>}

      <button
        type="submit"
        disabled={saving || (!initial && studentIds.length === 0)}
        className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {saving ? '저장 중…' : initial ? '바꾸고 일정 다시 잡기' : `${studentIds.length > 1 ? studentIds.length + '명에게 ' : ''}${kind === 'naesin' ? '내신 ' : ''}스케줄 만들기`}
      </button>
    </form>
  );
}
