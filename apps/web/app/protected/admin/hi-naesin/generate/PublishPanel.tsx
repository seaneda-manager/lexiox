'use client';

import { useEffect, useState, useTransition } from 'react';
import { publishRangeAction, publishStatusAction, type PublishCounts } from './publish-actions';
import { PUBLISH_KINDS, type PublishKind } from './publish-kinds';

export default function PublishPanel({ passageIds, busy }: { passageIds: string[]; busy: boolean }) {
  const [kinds, setKinds] = useState<PublishKind[]>(PUBLISH_KINDS.map((k) => k.key));
  const [counts, setCounts] = useState<PublishCounts | null>(null);
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);
  const [pending, start] = useTransition();
  const idsKey = passageIds.join(',');

  // 범위가 바뀌거나 생성·공개가 끝나면 개수를 다시 읽는다
  useEffect(() => {
    setCounts(null);
    if (!idsKey || busy) return;
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const r = await publishStatusAction(idsKey.split(','));
        if (stale) return;
        if ('error' in r) setMessage(String(r.error));
        else setCounts(r);
      } catch {
        if (!stale) setMessage('개수를 읽지 못했습니다.');
      }
    }, 600);
    return () => { stale = true; clearTimeout(timer); };
  }, [idsKey, busy, version]);

  function apply(publish: boolean) {
    const names = PUBLISH_KINDS.filter((k) => kinds.includes(k.key)).map((k) => k.label).join(', ');
    const warning = publish
      ? '검수하지 않은 문항도 모두 공개됩니다. 배정받은 학생에게 바로 적용됩니다.'
      : '학생 화면에서 내려갈 수 있습니다.';
    if (!confirm(`지문 ${passageIds.length}개의 ${names}을(를) ${publish ? '공개' : '비공개'}로 바꿉니다.\n${warning}`)) return;
    setMessage('');
    start(async () => {
      try {
        const r = await publishRangeAction(passageIds, kinds, publish);
        setMessage('error' in r ? String(r.error) : `${r.changed}건을 ${publish ? '공개' : '비공개'}로 바꿨습니다.`);
      } catch {
        setMessage('처리하지 못했습니다. 다시 시도해 주세요.');
      }
      setVersion((v) => v + 1);
    });
  }

  const off = pending || busy || passageIds.length === 0 || kinds.length === 0;

  return (
    <fieldset disabled={pending || busy} className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
      <h2 className="font-semibold">5. 일괄 공개</h2>
      <p className="text-xs text-neutral-500">
        1번에서 선택한 지문 {passageIds.length}개에 적용합니다. 변형문제와 서술형은 공개해야 학생에게 보입니다.
        <b className="text-amber-700"> 드릴은 현재 비공개여도 배정받은 학생이 풀 수 있으며</b>, 공개해야 학생 목록의 진도에 집계됩니다.
      </p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {PUBLISH_KINDS.map((k) => (
          <label key={k.key} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={kinds.includes(k.key)}
              onChange={() => setKinds((p) => (p.includes(k.key) ? p.filter((x) => x !== k.key) : [...p, k.key]))} />
            {k.label}
            {counts && <span className="text-xs text-neutral-400">공개 {counts[k.key].published} / {counts[k.key].total}</span>}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => apply(true)} disabled={off}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
          {pending ? '처리 중…' : '선택한 종류 모두 공개'}
        </button>
        <button type="button" onClick={() => apply(false)} disabled={off}
          className="rounded-lg border border-neutral-300 px-4 py-2 text-sm text-neutral-700 disabled:opacity-40">
          비공개로 되돌리기
        </button>
      </div>
      {message && <p className="text-sm text-neutral-700">{message}</p>}
    </fieldset>
  );
}
