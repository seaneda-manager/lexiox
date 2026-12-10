'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import ExamPassage from '@/components/exams/ExamPassage';
import type { LocatedPassage } from '@/lib/hi-naesin/examRange';
import { kindSpec } from '@/lib/hi-naesin/mockExam/catalog';
import { formatTotals, type ExamFormat } from '@/lib/hi-naesin/mockExam/format';
import type { PlanPassage, PlanRow } from '@/lib/hi-naesin/mockExam/blueprint';
import { answerDistribution, balanceAnswers, CIRCLED, type MockItem } from '@/lib/hi-naesin/mockExam/items';
import { targetPositions } from '@/lib/hi-naesin/variantMarks';
import RangePicker from '../generate/RangePicker';
import { applyFix, reviewHash, type ItemReview } from '@/lib/hi-naesin/mockExam/reviewCore';
import { fillSlotAction, planAction, reviewItemAction, saveMockExamAction } from './actions';

const GRADE_LABEL: Record<string, string> = { H1: '고1', H2: '고2', H3: '고3' };
const MONTHS = [{ v: 4, l: '1학기 중간 (4월)' }, { v: 7, l: '1학기 기말 (7월)' }, { v: 10, l: '2학기 중간 (10월)' }, { v: 12, l: '2학기 기말 (12월)' }];
const DRAFT_KEY = 'hi-naesin-mock-exam-draft';
const CONCURRENCY = 3;
const REVIEW_CONCURRENCY = 4;
const VERDICT = {
  ok: { mark: '✅', label: '통과', cls: 'text-emerald-700' },
  warn: { mark: '⚠️', label: '주의', cls: 'text-amber-700' },
  bad: { mark: '❌', label: '문제', cls: 'text-red-600' },
} as const;

type Draft = { formatId: string; title: string; rows: PlanRow[]; items: Record<number, MockItem>; seed: number; passageIds: string[]; reviews?: Record<number, ItemReview> };

const passageName = (p?: LocatedPassage) =>
  p ? `${p.unit || p.groupTitle}${p.number != null ? ` ${p.number}번` : ''} · ${p.title}` : '(지문 없음)';

export default function MockExamClient({ passages, formats }: { passages: LocatedPassage[]; formats: ExamFormat[] }) {
  const byId = useMemo(() => new Map(passages.map((p) => [p.id, p])), [passages]);
  const [selected, setSelected] = useState<LocatedPassage[]>([]);
  const [formatId, setFormatId] = useState(formats[0]?.id ?? '');
  const format = formats.find((f) => f.id === formatId);
  const [title, setTitle] = useState('');
  const [examYear, setExamYear] = useState(new Date().getFullYear());
  const [examMonth, setExamMonth] = useState(10);

  const [seed, setSeed] = useState(() => Date.now() % 100000);
  const [rows, setRows] = useState<PlanRow[] | null>(null);
  const [pool, setPool] = useState<Record<string, PlanPassage['pool']>>({});
  const [rowPassages, setRowPassages] = useState<string[]>([]); // 설계에 쓴 범위 지문
  const [items, setItems] = useState<Record<number, MockItem>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number[]>([]);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [reviews, setReviews] = useState<Record<number, ItemReview>>({});
  const [reviewing, setReviewing] = useState<number[]>([]);
  const [reviewRunning, setReviewRunning] = useState(false);
  const [reviewErrors, setReviewErrors] = useState<Record<number, string>>({});
  const stop = useRef(false);
  const used = useRef(new Set<string>());

  // 이전 작업 (창을 닫았다 열어도 이어서)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setDraft(JSON.parse(raw) as Draft);
    } catch { /* 무시 */ }
  }, []);
  useEffect(() => {
    if (!rows) return;
    const d: Draft = { formatId, title, rows, items, seed, passageIds: rowPassages, reviews };
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* 용량 초과 등 무시 */ }
  }, [rows, items, formatId, title, seed, rowPassages, reviews]);

  function restore(d: Draft) {
    setFormatId(d.formatId); setTitle(d.title); setRows(d.rows); setItems(d.items); setSeed(d.seed);
    setRowPassages(d.passageIds); setDraft(null); setSavedId(null); setReviews(d.reviews ?? {});
    used.current = new Set(Object.values(d.items).map((it) => it.source.id).filter((x): x is string => !!x));
  }

  async function plan(s = seed) {
    if (!format) return;
    setMessage('');
    const ids = selected.map((p) => p.id);
    const r = await planAction(format.id, ids, s);
    if (r.error || !r.rows) { setMessage(r.error ?? '설계 실패'); return; }
    setRows(r.rows); setPool(r.pool ?? {}); setRowPassages(ids);
    setItems({}); setErrors({}); setSavedId(null); setReviews({});
    used.current = new Set();
    if (!title) setTitle(`${format.schoolName} ${GRADE_LABEL[format.grade] ?? ''} ${format.name} 모의고사`.replace(/\s+/g, ' '));
  }

  const positions = useMemo(() => targetPositions(rows?.length ?? 0, seed), [rows?.length, seed]);

  async function fillOne(row: PlanRow, index: number, exclude: string[] = []) {
    if (!row.passageId) return;
    setBusy((b) => [...b, row.number]);
    setErrors((e) => { const { [row.number]: _, ...rest } = e; return rest; });
    const r = await fillSlotAction(
      { number: row.number, label: row.label, kind: row.kind, points: row.points, passageId: row.passageId },
      [...used.current, ...exclude],
      positions[index] ?? 1,
    ).catch((e: unknown) => ({ error: e instanceof Error ? e.message : '요청 실패', item: undefined }));
    if (r.item) {
      if (r.item.source.id) used.current.add(r.item.source.id);
      setItems((m) => ({ ...m, [row.number]: r.item! }));
      dropReview(row.number);
    } else {
      setErrors((e) => ({ ...e, [row.number]: r.error ?? '실패' }));
    }
    setBusy((b) => b.filter((n) => n !== row.number));
  }

  async function fillAll() {
    if (!rows) return;
    const todo = rows.map((row, i) => ({ row, i })).filter(({ row }) => row.passageId && !items[row.number]);
    if (todo.length === 0) return;
    const fresh = todo.filter(({ row }) => !row.fromPool).length;
    if (fresh > 0 && !confirm(`${todo.length}문항 중 ${fresh}문항은 새로 만듭니다 (문항당 수십 초). 창을 열어 두어야 합니다. 시작할까요?`)) return;
    stop.current = false;
    setRunning(true);
    let next = 0;
    const worker = async () => {
      while (!stop.current && next < todo.length) {
        const { row, i } = todo[next++];
        await fillOne(row, i);
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    setRunning(false);
  }

  function changePassage(number: number, passageId: string) {
    setRows((rs) => rs && rs.map((r) => (r.number === number
      ? { ...r, passageId, fromPool: (pool[passageId]?.[r.kind] ?? 0) > 0, warning: undefined }
      : r)));
    dropReview(number);
    setItems((m) => {
      const old = m[number];
      if (old?.source.id) used.current.delete(old.source.id);
      const { [number]: _, ...rest } = m;
      return rest;
    });
  }

  const ordered = useMemo(() => (rows ?? []).map((r) => items[r.number]).filter((x): x is MockItem => !!x), [rows, items]);
  const shown = useMemo(() => balanceAnswers(ordered, seed), [ordered, seed]);
  const shownBy = useMemo(() => new Map(shown.map((it) => [it.number, it])), [shown]);
  const dist = answerDistribution(shown);
  const complete = !!rows && rows.length > 0 && shown.length === rows.length;

  function dropReview(number: number) {
    setReviews((m) => { const { [number]: _, ...rest } = m; return rest; });
    setReviewErrors((m) => { const { [number]: _, ...rest } = m; return rest; });
  }

  /** 지금 보이는 문항(정답 위치 맞춘 뒤)과 감수한 내용이 같은가 */
  const reviewOf = (it: MockItem) => {
    const r = reviews[it.number];
    return r && r.hash === reviewHash(it) ? r : undefined;
  };

  async function reviewOne(it: MockItem, force = false) {
    setReviewing((b) => [...b, it.number]);
    setReviewErrors((m) => { const { [it.number]: _, ...rest } = m; return rest; });
    const r = await reviewItemAction(it, force)
      .catch((e: unknown) => ({ error: e instanceof Error ? e.message : '요청 실패', review: undefined }));
    if (r.review) setReviews((m) => ({ ...m, [it.number]: { ...r.review!, hash: reviewHash(it) } }));
    else setReviewErrors((m) => ({ ...m, [it.number]: r.error ?? '감수 실패' }));
    setReviewing((b) => b.filter((n) => n !== it.number));
  }

  async function reviewAll() {
    const todo = shown.filter((it) => !reviewOf(it));
    if (todo.length === 0) return;
    setReviewRunning(true);
    let next = 0;
    const worker = async () => { while (next < todo.length) await reviewOne(todo[next++]); };
    await Promise.all(Array.from({ length: REVIEW_CONCURRENCY }, worker));
    setReviewRunning(false);
  }

  function applyReviewFix(it: MockItem) {
    const r = reviewOf(it);
    if (!r?.fix) return;
    const fixed = applyFix(it, r.fix);
    if (!fixed) { setReviewErrors((m) => ({ ...m, [it.number]: '수정안을 적용하지 못했습니다. 다른 문항으로 바꿔 보세요.' })); return; }
    setItems((m) => ({ ...m, [it.number]: fixed }));
    // 고친 문항은 다시 감수하기 전까지 '수정안 적용함'으로 표시
    setReviews((m) => ({ ...m, [it.number]: { ...r, applied: true, hash: reviewHash(fixed) } }));
  }

  async function save() {
    if (!format || !complete) return;
    const unreviewed = shown.filter((it) => !reviewOf(it)).length;
    const bad = shown.filter((it) => { const r = reviewOf(it); return r?.verdict === 'bad' && !r.applied; }).length;
    if ((bad > 0 || unreviewed > 0) && !confirm(
      [bad > 0 ? `감수에서 ❌ 문제가 나온 문항이 ${bad}개 남아 있습니다.` : '', unreviewed > 0 ? `감수하지 않은 문항이 ${unreviewed}개 있습니다.` : '', '그래도 저장할까요?'].filter(Boolean).join('\n'),
    )) return;
    const r = await saveMockExamAction({
      title, school: format.schoolName, grade: format.grade || 'H1', examYear, examMonth, items: shown,
    });
    if (r.error) { setMessage(`저장 실패: ${r.error}`); return; }
    setSavedId(r.id!);
    setMessage('저장했습니다. 저장된 시험 화면에서 배정·인쇄할 수 있습니다.');
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* 무시 */ }
  }

  const box = 'rounded-xl border border-neutral-200 bg-white p-4 space-y-3';
  const usage = (pid: string) => (rows ?? []).filter((r) => r.passageId === pid).length;

  return (
    <div className="space-y-5">
      {draft && !rows && (
        <div className="flex items-center justify-between rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm">
          <span>만들던 모의고사가 있습니다: {draft.title || '(제목 없음)'} · {Object.keys(draft.items).length}/{draft.rows.length}문항</span>
          <span className="space-x-2">
            <button type="button" className="font-semibold text-sky-700" onClick={() => restore(draft)}>이어서 하기</button>
            <button type="button" className="text-neutral-500" onClick={() => { localStorage.removeItem(DRAFT_KEY); setDraft(null); }}>버리기</button>
          </span>
        </div>
      )}

      <div className={box}>
        <h2 className="font-semibold">1. 시험 범위</h2>
        <RangePicker passages={passages} disabled={running} onChange={setSelected} />
      </div>

      <div className={box}>
        <h2 className="font-semibold">2. 학교 형식</h2>
        <select className="w-full rounded-lg border border-neutral-200 p-2 text-sm" value={formatId} disabled={running}
          onChange={(e) => setFormatId(e.target.value)}>
          {formats.map((f) => {
            const t = formatTotals(f.rows);
            return <option key={f.id} value={f.id}>{f.schoolName} {GRADE_LABEL[f.grade] ?? ''} · {f.name} (객관식 {t.mcCount} + 서답 {t.writtenCount}, {t.totalPoints}점)</option>;
          })}
        </select>
        {format && (
          <p className="text-xs leading-relaxed text-neutral-500">
            {format.rows.map((r, i) => <span key={i} className="mr-2 inline-block">{kindSpec(r.kind).label} {r.count}</span>)}
            {format.onePassagePerQuestion && <span className="font-semibold">· 지문 하나에 한 문항</span>}
          </p>
        )}
        <div className="grid gap-2 sm:grid-cols-3">
          <input className="rounded-lg border border-neutral-200 px-2 py-1.5 text-sm sm:col-span-3" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="시험 제목 (설계표를 만들면 자동으로 채워집니다)" />
          <input type="number" className="rounded-lg border border-neutral-200 px-2 py-1.5 text-sm" value={examYear} onChange={(e) => setExamYear(Number(e.target.value))} />
          <select className="rounded-lg border border-neutral-200 px-2 py-1.5 text-sm sm:col-span-2" value={examMonth} onChange={(e) => setExamMonth(Number(e.target.value))}>
            {MONTHS.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" disabled={running || !format || selected.length === 0} onClick={() => plan()}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {rows ? '설계표 다시 만들기' : '설계표 만들기'}
          </button>
          {rows && <button type="button" disabled={running} className="text-xs text-neutral-500 underline" onClick={() => { setSeed(seed + 1); plan(seed + 1); }}>지문 배정 섞기</button>}
          <span className="text-xs text-neutral-500">범위 지문 {selected.length}개</span>
        </div>
        {message && <p className="text-sm font-medium text-emerald-700">{message}</p>}
      </div>

      {rows && (
        <div className={box}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">3. 설계표 · 문항 ({shown.length}/{rows.length})</h2>
            <div className="flex items-center gap-2">
              <button type="button" disabled={running || complete} onClick={fillAll}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
                {running ? `채우는 중… (${busy.length}건 진행)` : '빈 문항 채우기'}
              </button>
              {running && <button type="button" className="text-sm text-red-600" onClick={() => { stop.current = true; }}>진행 중인 것 끝나면 중지</button>}
              <button type="button" disabled={running || reviewRunning || shown.length === 0} onClick={reviewAll}
                className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
                {reviewRunning ? `감수 중… (${reviewing.length}건 진행)` : '전체 감수'}
              </button>
            </div>
          </div>
          <p className="text-xs text-neutral-500">
            초록 = 이미 만든 문항을 씀, 주황 = 새로 만듦. 지문을 바꾸면 그 문항만 다시 채웁니다. 새로 만든 변형문제·서술형은 비공개 초안으로 지문에도 남습니다.
          </p>
          {shown.length > 0 && (() => {
            const rs = shown.map(reviewOf);
            const n = (v: keyof typeof VERDICT) => rs.filter((r) => r?.verdict === v && !r.applied).length;
            const applied = rs.filter((r) => r?.applied).length;
            const done = rs.filter(Boolean).length;
            if (done === 0) return null;
            return (
              <p className="text-xs text-neutral-700">
                감수 {done}/{shown.length}: ✅ {n('ok')} · ⚠️ {n('warn')} · ❌ {n('bad')}{applied ? ` · 수정안 적용 ${applied}` : ''}
                <span className="text-neutral-400"> (수십 년 출제·검토 경험의 선생님 관점으로 정답·복수정답·오답 변별력·영어·해설을 봅니다)</span>
              </p>
            );
          })()}
          {shown.length > 0 && (
            <p className="text-xs text-neutral-600">
              정답 분포: {dist.map((c, i) => `${CIRCLED[i]} ${c}`).join(' · ')}
              <span className="text-neutral-400"> (밑줄 번호형·삽입은 위치를 못 옮기고, 나머지는 고르게 맞춥니다)</span>
            </p>
          )}

          <ol className="space-y-3">
            {rows.map((row, i) => {
              const item = shownBy.get(row.number);
              const isBusy = busy.includes(row.number);
              const spec = kindSpec(row.kind);
              return (
                <li key={row.number} className="rounded-lg border border-neutral-100 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="w-14 font-semibold">{row.label}</span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">{spec.label}</span>
                    <span className="text-xs text-neutral-500">{row.points}점</span>
                    <span className={`h-2 w-2 rounded-full ${row.fromPool ? 'bg-emerald-500' : 'bg-orange-400'}`} />
                    <select className="min-w-0 flex-1 rounded border border-neutral-200 px-1 py-0.5 text-xs" value={row.passageId ?? ''} disabled={running || isBusy}
                      onChange={(e) => changePassage(row.number, e.target.value)}>
                      {!row.passageId && <option value="">(지문 없음)</option>}
                      {rowPassages.map((pid) => (
                        <option key={pid} value={pid}>
                          {(pool[pid]?.[row.kind] ?? 0) > 0 ? '● ' : ''}{passageName(byId.get(pid))}{usage(pid) > 0 && pid !== row.passageId ? ` (사용 ${usage(pid)})` : ''}
                        </option>
                      ))}
                    </select>
                    <button type="button" disabled={running || isBusy || !row.passageId} className="text-xs text-emerald-700 underline disabled:opacity-40"
                      onClick={() => fillOne(row, i, item?.source.id ? [item.source.id] : [])}>
                      {isBusy ? '만드는 중…' : item ? '다른 문항으로' : '채우기'}
                    </button>
                  </div>
                  {row.warning && <p className="mt-1 text-xs text-amber-700">{row.warning}</p>}
                  {errors[row.number] && <p className="mt-1 text-xs text-red-600">{errors[row.number]}</p>}
                  {item && <ItemPreview item={item} />}
                  {item && (
                    <ReviewBox
                      review={reviewOf(item)}
                      busy={reviewing.includes(row.number)}
                      error={reviewErrors[row.number]}
                      onReview={() => reviewOne(item, !!reviewOf(item))}
                      onApply={() => applyReviewFix(item)}
                      disabled={running || isBusy}
                    />
                  )}
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-3 border-t border-neutral-100 pt-3">
            <button type="button" disabled={!complete || running || !!savedId} onClick={save}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
              시험으로 저장
            </button>
            {!complete && <span className="text-xs text-neutral-500">모든 문항을 채워야 저장할 수 있습니다.</span>}
            {savedId && (
              <Link href={`/teacher/exam-generator/saved/${savedId}`} className="text-sm font-semibold text-indigo-700 underline">
                저장된 시험 열기 (배정·인쇄) →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ItemPreview({ item }: { item: MockItem }) {
  return (
    <div className="mt-2 space-y-2 text-sm">
      <p className="text-xs font-medium text-neutral-700">
        {item.stem}
        <span className="ml-1 text-neutral-400">{item.source.table === 'made' ? '· 새로 만듦(저장 안 됨)' : item.source.table === 'variant' ? '· 변형문제' : '· 서술형'}</span>
      </p>
      {item.given && <p className="whitespace-pre-wrap rounded bg-amber-50 p-2 text-xs text-neutral-800">{item.given}</p>}
      <details>
        <summary className="cursor-pointer text-xs text-neutral-500">지문 보기</summary>
        <ExamPassage text={item.body} className="mt-1 max-h-64 overflow-y-auto whitespace-pre-wrap rounded bg-neutral-50 p-2 text-xs leading-relaxed text-neutral-800" />
      </details>
      {item.options && (
        <ul className="space-y-0.5 text-xs">
          {item.options.map((o, i) => (
            <li key={i} className={i === item.correct ? 'font-semibold text-emerald-700' : 'text-neutral-700'}>
              {CIRCLED[i]} {o.text}{i === item.correct ? '  ✓' : ''}
            </li>
          ))}
        </ul>
      )}
      {item.answerText && <p className="text-xs font-semibold text-emerald-700">정답: {item.answerText}</p>}
      {item.explanation && <p className="whitespace-pre-wrap text-xs text-neutral-500">{item.explanation}</p>}
    </div>
  );
}

function ReviewBox({ review, busy, error, onReview, onApply, disabled }: {
  review?: ItemReview; busy: boolean; error?: string; onReview: () => void; onApply: () => void; disabled: boolean;
}) {
  const v = review ? VERDICT[review.verdict] : null;
  return (
    <div className="mt-2 rounded border border-violet-100 bg-violet-50/40 p-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {busy ? <span className="text-violet-700">감수 중…</span>
          : review?.applied ? <span className="font-semibold text-violet-700">✏️ 수정안 적용함 (다시 감수해 확인하세요)</span>
          : v ? <span className={`font-semibold ${v.cls}`}>{v.mark} {v.label}</span>
          : <span className="text-neutral-400">감수 전</span>}
        <button type="button" disabled={busy || disabled} onClick={onReview} className="text-violet-700 underline disabled:opacity-40">
          {review ? '다시 감수' : '감수'}
        </button>
        {review?.fix && !review.applied && (
          <button type="button" disabled={busy || disabled} onClick={onApply}
            className="rounded bg-violet-600 px-2 py-0.5 font-semibold text-white disabled:opacity-40">수정안 적용</button>
        )}
      </div>
      {error && <p className="mt-1 text-red-600">{error}</p>}
      {review && !review.applied && review.issues.length > 0 && (
        <ul className="mt-1 space-y-0.5">
          {review.issues.map((x, i) => (
            <li key={i} className={x.level === 'bad' ? 'text-red-700' : 'text-amber-800'}>{x.level === 'bad' ? '❌' : '⚠️'} {x.text}</li>
          ))}
        </ul>
      )}
      {review?.fix && !review.applied && <FixPreview fix={review.fix} />}
    </div>
  );
}

function FixPreview({ fix }: { fix: NonNullable<ItemReview['fix']> }) {
  const lines: string[] = [];
  for (const e of fix.optionEdits ?? []) lines.push(`보기: ${e.old} → ${e.new}`);
  if (fix.correctText) lines.push(`정답: ${fix.correctText}`);
  if (fix.correctIndex != null) lines.push(`정답: ${CIRCLED[fix.correctIndex]}`);
  if (fix.summary) lines.push(`요약문: ${fix.summary}`);
  if (fix.answerText) lines.push(`모범 답: ${fix.answerText}`);
  if (fix.given) lines.push(`조건/보기: ${fix.given}`);
  if (fix.explanation) lines.push(`해설: ${fix.explanation}`);
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-violet-700">수정안 보기</summary>
      <p className="mt-1 whitespace-pre-wrap rounded bg-white p-2 text-neutral-700">{lines.join('\n')}</p>
    </details>
  );
}
