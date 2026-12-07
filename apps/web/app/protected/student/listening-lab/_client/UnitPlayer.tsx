'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, useTransition } from 'react';
import type { ListeningUnit, QuizItem } from '@/lib/listening-lab/types';
import { CAUSES } from '@/lib/listening-lab/causes';
import { saveListeningAttemptAction } from '../actions';
import { speakKo, useClip } from './useClip';

type Stage = 'lecture' | 'drill' | 'quiz' | 'analysis' | 'done';
const STAGES: { id: Stage; label: string }[] = [
  { id: 'lecture', label: '① 강의' },
  { id: 'drill', label: '② Drill' },
  { id: 'quiz', label: '③ Quiz' },
  { id: 'analysis', label: '④ 분석' },
];

function Chalk({ text }: { text: string }) {
  const parts = text.split(/\[b\](.+?)\[\/b\]/g);
  return <>{parts.map((x, i) => (i % 2 ? <span key={i} className="rounded bg-yellow-300/90 px-1 font-bold text-emerald-950">{x}</span> : <span key={i}>{x}</span>))}</>;
}

function Highlight({ text, signals }: { text: string; signals: string[] }) {
  const re = useMemo(() => {
    const esc = signals.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length);
    return esc.length ? new RegExp(`(${esc.join('|')})`, 'gi') : null;
  }, [signals]);
  if (!re) return <>{text}</>;
  return <>{text.split(re).map((x, i) => (i % 2 ? <mark key={i} className="rounded bg-yellow-200 px-0.5">{x}</mark> : <span key={i}>{x}</span>))}</>;
}

// ── ① 강의 ──────────────────────────────────────────────
function Lecture({ unit, onDone }: { unit: ListeningUnit; onDone: () => void }) {
  const [c, setC] = useState(0);
  const [shown, setShown] = useState(0);
  const { play, stop, playing } = useClip();
  const scene = unit.lecture[c];
  const hear = () => (scene.audioUrl ? void play({ lines: [], audioUrl: scene.audioUrl }) : speakKo(scene.narration));

  useEffect(() => {
    setShown(0);
    let k = 0;
    const t = window.setInterval(() => {
      k += 1;
      setShown(k);
      if (k >= scene.lines.length) window.clearInterval(t);
    }, 700);
    // 합성 음성이 있으면 장면이 바뀔 때 자동 재생(브라우저가 막으면 버튼으로 듣는다)
    if (scene.audioUrl) void play({ lines: [], audioUrl: scene.audioUrl });
    return () => { window.clearInterval(t); stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, scene.lines.length]);

  return (
    <div className="space-y-3">
      <div className="min-h-[300px] rounded-2xl border-4 border-amber-900/70 bg-emerald-900 p-6 text-emerald-50">
        <div className="mb-4 border-b border-emerald-50/30 pb-3 text-lg font-bold text-yellow-200">{scene.title}</div>
        <ul className="space-y-3 text-[18px] font-medium leading-relaxed">
          {scene.lines.map((l, k) => (
            <li key={k} className={`transition-all duration-500 ${k < shown ? 'opacity-100' : 'opacity-0'}`}><Chalk text={l} /></li>
          ))}
        </ul>
      </div>
      <div className="rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">🔊 {scene.narration}</div>
      <div className="flex items-center gap-2">
        <button onClick={hear} className="rounded-full bg-violet-100 px-3 py-1.5 text-sm font-semibold text-violet-700">{playing ? '재생 중…' : '▶ 설명 듣기'}</button>
        <span className="text-xs text-neutral-400">장면 {c + 1} / {unit.lecture.length}</span>
        {c > 0 && <button onClick={() => setC(c - 1)} className="ml-auto text-sm text-neutral-500">← 이전</button>}
        <button
          onClick={() => (c + 1 < unit.lecture.length ? setC(c + 1) : onDone())}
          className={`${c > 0 ? '' : 'ml-auto'} rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white`}
        >
          {c + 1 < unit.lecture.length ? '다음 →' : 'Drill 시작 →'}
        </button>
      </div>
    </div>
  );
}

// ── ② Drill ────────────────────────────────────────────
type DrillStep = { kind: 'dict'; i: number } | { kind: 'pick'; i: number };

function Drill({ unit, onDone }: { unit: ListeningUnit; onDone: (correct: number) => void }) {
  const steps: DrillStep[] = useMemo(
    () => [...unit.drillDictation.map((_, i) => ({ kind: 'dict' as const, i })), ...unit.drillPick.map((_, i) => ({ kind: 'pick' as const, i }))],
    [unit],
  );
  const [s, setS] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [rate, setRate] = useState(1);
  const [v, setV] = useState('');
  const [result, setResult] = useState<null | 'ok' | 'miss'>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const { play, playing } = useClip();
  const step = steps[s];
  const dict = step.kind === 'dict' ? unit.drillDictation[step.i] : null;
  const pick = step.kind === 'pick' ? unit.drillPick[step.i] : null;
  const clip = (dict ?? pick)!.clip;

  function check() {
    if (!dict) return;
    const ok = dict.accept.some((a) => a.toLowerCase() === v.trim().toLowerCase());
    setResult(ok ? 'ok' : 'miss');
    if (ok) setCorrect((n) => n + 1);
  }
  function choose(n: number) {
    if (!pick || picked !== null) return;
    setPicked(n);
    const ok = n === pick.answer;
    setResult(ok ? 'ok' : 'miss');
    if (ok) setCorrect((x) => x + 1);
  }
  function next() {
    setV(''); setResult(null); setPicked(null);
    if (s + 1 < steps.length) setS(s + 1);
    else onDone(correct);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-neutral-500">
        <span>{dict ? '들리는 말을 빈칸에 쓰세요' : '들은 뒤 최종 정보를 고르세요'} · {s + 1} / {steps.length}</span>
        <span>반복해서 들어도 돼요</span>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={() => play(clip, rate)} className="rounded-full bg-violet-700 px-4 py-2 text-sm font-semibold text-white">{playing ? '재생 중…' : '▶ 듣기'}</button>
        {[0.8, 1, 1.2].map((r) => (
          <button key={r} onClick={() => setRate(r)} className={`rounded-full border px-3 py-1.5 text-xs ${rate === r ? 'border-violet-700 bg-violet-50 text-violet-700' : 'text-neutral-500'}`}>{r}x</button>
        ))}
      </div>

      {dict && (
        <div className="rounded-xl border bg-white p-4 text-lg leading-relaxed">
          {dict.before} <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !result && v && check()} disabled={!!result} className="mx-1 w-32 border-b-2 border-violet-500 text-center outline-none" placeholder="?" /> {dict.after}
          {dict.hint && <div className="mt-2 text-xs text-neutral-400">힌트: {dict.hint}</div>}
        </div>
      )}
      {pick && (
        <div className="space-y-2">
          <div className="font-medium">{pick.stem}</div>
          {pick.choices.map((c, n) => (
            <button key={n} onClick={() => choose(n)} disabled={picked !== null} className={`block w-full rounded-xl border px-4 py-2.5 text-left text-sm ${picked === null ? 'hover:bg-neutral-50' : n === pick.answer ? 'border-emerald-500 bg-emerald-50' : n === picked ? 'border-red-400 bg-red-50' : 'opacity-60'}`}>{c}</button>
          ))}
        </div>
      )}

      {result && (
        <div className={`rounded-xl px-4 py-2.5 text-sm ${result === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {result === 'ok' ? '맞았어요!' : '아쉬워요. 정답은 '}
          {result === 'miss' && <b>{dict ? dict.accept[0] : pick!.choices[pick!.answer]}</b>}
          <div className="mt-1 text-xs text-neutral-600">스크립트: {clip.lines.map((l) => l.text).join(' ')}</div>
        </div>
      )}
      <div className="flex justify-end">
        {dict && !result ? (
          <button onClick={check} disabled={!v.trim()} className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">확인</button>
        ) : result ? (
          <button onClick={next} className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white">{s + 1 < steps.length ? '다음 →' : 'Quiz 시작 →'}</button>
        ) : null}
      </div>
    </div>
  );
}

// ── ③ Quiz (1회 청취) ──────────────────────────────────
function Quiz({ unit, onDone }: { unit: ListeningUnit; onDone: (picks: Record<string, number>) => void }) {
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [played, setPlayed] = useState<Record<string, boolean>>({});
  const { play, playing } = useClip();
  const q = unit.quiz[i];
  const hasPlayed = !!played[q.id];

  function start() {
    if (hasPlayed) return;
    setPlayed((p) => ({ ...p, [q.id]: true }));
    void play(q.clip);
  }
  function choose(n: number) {
    if (!hasPlayed || playing || picks[q.id] !== undefined) return;
    setPicks((p) => ({ ...p, [q.id]: n }));
  }
  function next() {
    if (i + 1 < unit.quiz.length) setI(i + 1);
    else onDone(picks);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-neutral-500"><span>Quiz {i + 1} / {unit.quiz.length}</span><span>⚠ 음성은 한 번만 들려 줘요</span></div>
      <button onClick={start} disabled={hasPlayed} className="rounded-full bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white disabled:bg-neutral-300">
        {playing ? '재생 중…' : hasPlayed ? '들었어요 (다시 못 들어요)' : '▶ 듣기 시작'}
      </button>
      <div className="font-medium">{q.stem}</div>
      <div className="space-y-2">
        {q.choices.map((c, n) => (
          <button key={n} onClick={() => choose(n)} disabled={!hasPlayed || playing || picks[q.id] !== undefined} className={`block w-full rounded-xl border px-4 py-2.5 text-left text-sm ${picks[q.id] === n ? 'border-violet-600 bg-violet-50' : 'hover:bg-neutral-50'} disabled:opacity-70`}>
            {String.fromCharCode(65 + n)}. {c}
          </button>
        ))}
      </div>
      <div className="flex justify-end">
        <button onClick={next} disabled={picks[q.id] === undefined} className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{i + 1 < unit.quiz.length ? '다음 →' : '결과·분석 보기 →'}</button>
      </div>
    </div>
  );
}

// ── ④ 분석 ─────────────────────────────────────────────
function Analysis({ unit, picks, saving, error, onSave }: { unit: ListeningUnit; picks: Record<string, number>; saving: boolean; error: string; onSave: (causes: Record<string, string>) => void }) {
  const [causes, setCauses] = useState<Record<string, string>>({});
  const { play, playing } = useClip();
  const wrong = unit.quiz.filter((q) => picks[q.id] !== q.answer);
  const score = unit.quiz.length - wrong.length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-violet-50 p-4 text-center">
        <div className="text-3xl font-bold text-violet-700">{score} / {unit.quiz.length}</div>
        <div className="text-sm text-neutral-600">{wrong.length === 0 ? '모두 맞혔어요! 고쳐 말하기를 잘 잡았어요.' : '틀린 문제의 원인을 골라 주세요. 다음 학습에 반영돼요.'}</div>
      </div>
      {wrong.map((q: QuizItem) => (
        <div key={q.id} className="space-y-3 rounded-xl border bg-white p-4">
          <div className="text-sm font-medium">{q.stem}</div>
          <div className="text-sm"><span className="text-red-600">내 답: {q.choices[picks[q.id]]}</span> · <span className="text-emerald-700">정답: {q.choices[q.answer]}</span></div>
          <div className="space-y-1 rounded-lg bg-neutral-50 p-3 text-sm leading-relaxed">
            {q.clip.lines.map((l, k) => (<div key={k}><b>{l.speaker}:</b> <Highlight text={l.text} signals={q.signals} /></div>))}
          </div>
          <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">💡 {q.trap}</div>
          <button onClick={() => play(q.clip, 0.9)} className="rounded-full bg-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-700">{playing ? '재생 중…' : '▶ 다시 듣기 (0.9x)'}</button>
          <div>
            <div className="mb-1 text-xs text-neutral-500">왜 틀렸나요?</div>
            <div className="flex flex-wrap gap-1.5">
              {CAUSES.map((c) => (
                <button key={c.code} onClick={() => setCauses((x) => ({ ...x, [q.id]: c.code }))} title={c.hint} className={`rounded-full border px-3 py-1 text-xs ${causes[q.id] === c.code ? 'border-violet-700 bg-violet-700 text-white' : 'text-neutral-600 hover:bg-neutral-50'}`}>{c.label}</button>
              ))}
            </div>
          </div>
        </div>
      ))}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button onClick={() => onSave(causes)} disabled={saving} className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? '저장 중…' : '유닛 완료'}</button>
    </div>
  );
}

// ── 전체 ───────────────────────────────────────────────
export default function UnitPlayer({ unit }: { unit: ListeningUnit }) {
  const [stage, setStage] = useState<Stage>('lecture');
  const [drillCorrect, setDrillCorrect] = useState(0);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();

  function save(causes: Record<string, string>) {
    start(async () => {
      setErr('');
      const r = await saveListeningAttemptAction({
        unitKey: unit.key,
        drillCorrect,
        drillTotal: unit.drillDictation.length + unit.drillPick.length,
        items: unit.quiz.map((q) => ({ qid: q.id, picked: picks[q.id] ?? -1, correct: picks[q.id] === q.answer, cause: causes[q.id] ?? null })),
      });
      if ('error' in r) setErr(r.error);
      else setStage('done');
    });
  }

  return (
    <div className="space-y-4">
      <ol className="flex gap-1 text-xs">
        {STAGES.map((s) => (
          <li key={s.id} className={`flex-1 rounded-full py-1 text-center ${stage === s.id ? 'bg-violet-700 font-semibold text-white' : 'bg-neutral-100 text-neutral-400'}`}>{s.label}</li>
        ))}
      </ol>
      {stage === 'lecture' && <Lecture unit={unit} onDone={() => setStage('drill')} />}
      {stage === 'drill' && <Drill unit={unit} onDone={(c) => { setDrillCorrect(c); setStage('quiz'); }} />}
      {stage === 'quiz' && <Quiz unit={unit} onDone={(p) => { setPicks(p); setStage('analysis'); }} />}
      {stage === 'analysis' && <Analysis unit={unit} picks={picks} saving={pending} error={err} onSave={save} />}
      {stage === 'done' && (
        <div className="space-y-3 rounded-2xl bg-emerald-50 p-6 text-center">
          <div className="text-lg font-semibold text-emerald-700">✓ 유닛을 완료했어요</div>
          <Link href="/student/listening-lab" className="inline-block rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">유닛 목록으로</Link>
        </div>
      )}
    </div>
  );
}
