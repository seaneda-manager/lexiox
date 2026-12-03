'use client';

import { useState, useTransition } from 'react';
import { assignRangeAction } from './assign-actions';

export type Student = { id: string; name: string };

export default function AssignPanel({ students, passageIds }: { students: Student[]; passageIds: string[] }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [publishWriting, setPublishWriting] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, start] = useTransition();

  const q = query.trim().toLowerCase();
  const shown = students.filter((s) => !q || s.name.toLowerCase().includes(q));

  function assign() {
    const names = students.filter((s) => picked.includes(s.id)).map((s) => s.name).join(', ');
    const extra = publishWriting ? '\n선택한 지문의 서술형 초안도 함께 공개합니다.' : '';
    if (!confirm(`지문 ${passageIds.length}개를 ${names} 에게 배정합니다.${extra}`)) return;
    setMessage('');
    start(async () => {
      try {
        const r = await assignRangeAction({ studentIds: picked, passageIds, dueDate: dueDate || null, publishWriting });
        setMessage('error' in r
          ? r.error
          : `새 배정 ${r.created}건, 이미 배정됨 ${r.existing}건${r.published ? `, 서술형 ${r.published}문장 공개` : ''}`);
      } catch {
        setMessage('배정하지 못했습니다. 다시 시도해 주세요.');
      }
    });
  }

  return (
    <fieldset disabled={pending} className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
      <h2 className="font-semibold">4. 학생에게 배정</h2>
      <p className="text-xs text-neutral-500">
        1번에서 선택한 지문 {passageIds.length}개를 배정합니다. 드릴 생성 없이 배정만 해도 됩니다.
        변형문제·서술형은 <b>공개된</b> 것만, 드릴은 비공개여도 배정받은 학생이 풀 수 있습니다.
      </p>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="학생 이름 검색"
        className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm" />
      <div className="grid max-h-48 gap-1 overflow-y-auto sm:grid-cols-3">
        {shown.map((s) => (
          <label key={s.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={picked.includes(s.id)}
              onChange={() => setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]))} />
            {s.name}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">마감일
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
            className="rounded-lg border border-neutral-200 px-2 py-1" />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={publishWriting} onChange={(e) => setPublishWriting(e.target.checked)} />
          서술형 초안도 함께 공개
        </label>
      </div>
      <button type="button" onClick={assign} disabled={picked.length === 0 || passageIds.length === 0}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
        {pending ? '배정 중…' : `학생 ${picked.length}명에게 배정`}
      </button>
      {message && <p className="text-sm text-neutral-700">{message}</p>}
      <p className="text-xs text-neutral-400">
        학생 화면: 내신 드릴(/hi-naesin)에 지문이, 서술형 연습(/hi-naesin/writing)에 공개된 예상 문장이 나타납니다.
      </p>
    </fieldset>
  );
}
