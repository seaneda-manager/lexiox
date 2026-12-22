'use client';

import { useState, useTransition } from 'react';
import { toggleConceptPauseAction, resyncConceptPlanAction, rescheduleConceptPlanAction, deleteConceptPlanAction } from '../actions';
import ConceptPlanForm, { type BookOption, type ConceptPlanInitial } from './ConceptPlanForm';

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

export type UpcomingItem = { date: string; label: string; ready: boolean; overdue: boolean };

export default function ConceptPlanRow(props: {
  planId: string;
  studentName: string;
  paused: boolean;
  bookLabel: string;
  settings: ConceptPlanInitial;
  total: number;
  done: number;
  overdue: number;
  todayLabels: string[];
  nextDate: string | null;
  lastDate: string | null;
  upcoming: UpcomingItem[];
  books: BookOption[];
  today: string;
  /** 내신 시험 범위 화면에서 만든 플랜 — 이 화면에서는 다시 배정하지 않는다 */
  scopeLabel?: string;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState(false);
  const s = props.settings;
  const pct = props.total > 0 ? Math.round((props.done / props.total) * 100) : 0;
  const btn = 'rounded-lg border px-2.5 py-1 text-xs hover:bg-neutral-50';

  const run = (fn: () => Promise<{ ok: true; created: number } | { error: string }>, okText: (n: number) => string) =>
    start(async () => {
      setMsg('');
      const r = await fn();
      setMsg('error' in r ? `오류: ${r.error}` : okText(r.created));
    });

  return (
    <div className={`rounded-xl border bg-white p-4 ${props.overdue > 0 ? 'border-rose-200' : 'border-neutral-200'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-neutral-900">
            {props.studentName}
            {props.paused && <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500">일시정지</span>}
          </div>
          <div className="mt-0.5 text-xs text-neutral-500">
            {s.weekdays.map((w) => WEEKDAY_KO[w]).join('·')} · 하루 {s.perSession}{s.scheduleUnit === 'book_unit' ? '유닛' : '개념'} · L{s.level} · {s.startDate} 시작
          </div>
          <div className="mt-0.5 text-xs font-medium text-indigo-600">{props.scopeLabel ? `시험 범위: ${props.scopeLabel}` : props.bookLabel}</div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {!props.scopeLabel && (
            <button disabled={pending} onClick={() => setEditing((v) => !v)} className={btn}>
              {editing ? '닫기' : '수정'}
            </button>
          )}
          {props.scopeLabel && (
            <a href="/admin/exam-scope" className={btn}>
              시험 범위 화면에서 다시 배정
            </a>
          )}
          <button
            disabled={pending}
            onClick={() => run(() => toggleConceptPauseAction(props.planId, !props.paused), (n) => (props.paused ? `다시 시작 — 개념 ${n}개 재배치` : '일시정지했습니다.'))}
            className={btn}
          >
            {props.paused ? '다시 시작' : '일시정지'}
          </button>
          {!props.scopeLabel && (
            <>
              <button disabled={pending} onClick={() => run(() => resyncConceptPlanAction(props.planId), (n) => `동기화 — 새로 배치한 개념 ${n}개`)} className={btn}>
                재동기화
              </button>
              <button
                disabled={pending}
                onClick={() => confirm('끝내지 않은 개념(밀린 것 포함)을 지우고 오늘부터 다시 배치합니다. 계속할까요?') && run(() => rescheduleConceptPlanAction(props.planId), (n) => `오늘부터 다시 배치 — 개념 ${n}개`)}
                className={btn}
              >
                오늘부터 다시 잡기
              </button>
            </>
          )}
          <button
            disabled={pending}
            onClick={() => confirm('이 학생의 스케줄을 삭제합니다. (완료 기록은 남습니다)') && run(() => deleteConceptPlanAction(props.planId), () => '삭제했습니다.')}
            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
          >
            삭제
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-neutral-600">
        <span>
          진행 <b className="text-neutral-900">{props.done}/{props.total}</b> ({pct}%)
        </span>
        {props.overdue > 0 && <span className="font-semibold text-rose-600">밀림 {props.overdue}</span>}
        <span>오늘: {props.todayLabels.length > 0 ? props.todayLabels.join(', ') : '없음'}</span>
        {props.nextDate && <span>다음 {props.nextDate.slice(5).replace('-', '/')}</span>}
        {props.lastDate && <span>예상 완료 {props.lastDate}</span>}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
      </div>

      {msg && <p className="mt-2 text-xs text-neutral-600">{msg}</p>}

      {editing && (
        <div className="mt-3">
          <ConceptPlanForm students={[]} books={props.books} today={props.today} initial={props.settings} onDone={() => setEditing(false)} />
        </div>
      )}

      {props.upcoming.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-medium text-neutral-500">앞으로의 일정 ({props.upcoming.length})</summary>
          <ul className="mt-2 divide-y rounded-lg border text-xs">
            {props.upcoming.map((u, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-3 py-1.5">
                <span className="text-neutral-500">{u.date.slice(5).replace('-', '/')}</span>
                <span className="flex-1 truncate px-2 text-neutral-900">{u.label}</span>
                {u.overdue ? (
                  <span className="rounded bg-rose-50 px-1.5 text-rose-700">밀림</span>
                ) : !u.ready ? (
                  <span className="rounded bg-amber-50 px-1.5 text-amber-700">L{s.level} 레슨 준비 중</span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
