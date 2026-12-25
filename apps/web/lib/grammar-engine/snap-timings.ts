// 음성 합성이 알려 주는 문장 시간은 실제 소리와 0.3초 넘게 어긋날 때가 있다.
// 그대로 쉬면 낱말 중간에서 끊기므로, 파형에서 실제 무음 구간을 찾아 문장 경계를 맞춘다.

export type Timing = { text: string; start: number; end: number };
export type Silence = { start: number; end: number };
// pauseAt[k] 는 k번째 문장 뒤에서 쉬는 시각. 가까이에 무음이 없으면 null(쉬지 않음)
export type Snapped = { timings: Timing[]; pauseAt: (number | null)[] };

const STEP = 0.01; // 10ms 단위로 음량을 잰다
const QUIET = 0.012; // 약 -38dB
const MIN_SILENCE = 0.04;
const WINDOW = 0.6; // 알려 준 경계에서 이 안의 무음만 본다
const NEAR = 0.12; // 이보다 가까우면 짧은 무음도 경계로 본다
const LONG = 0.12; // 이보다 길면 조금 떨어져 있어도 경계로 본다

export function findSilences(samples: Float32Array, sampleRate: number): Silence[] {
  const size = Math.max(1, Math.round(sampleRate * STEP));
  const out: Silence[] = [];
  let from: number | null = null;
  for (let i = 0; i < samples.length; i += size) {
    const end = Math.min(samples.length, i + size);
    let sum = 0;
    for (let j = i; j < end; j++) sum += samples[j] * samples[j];
    const quiet = Math.sqrt(sum / (end - i)) < QUIET;
    if (quiet && from === null) from = i / sampleRate;
    else if (!quiet && from !== null) {
      if (i / sampleRate - from >= MIN_SILENCE) out.push({ start: from, end: i / sampleRate });
      from = null;
    }
  }
  return out; // 맨 끝의 무음은 문장 경계가 아니므로 넣지 않는다
}

export function snapTimings(timings: Timing[], silences: Silence[]): Snapped {
  const next = timings.map((x) => ({ ...x }));
  const pauseAt: (number | null)[] = [];
  let after = 0;
  for (let k = 0; k + 1 < timings.length; k++) {
    const at = (timings[k].end + timings[k + 1].start) / 2;
    let best: Silence | null = null;
    let score = -Infinity;
    for (const s of silences) {
      const mid = (s.start + s.end) / 2;
      const off = Math.abs(mid - at);
      if (mid <= after || off > WINDOW) continue;
      // 떨어져 있는 짧은 틈은 문장 안의 숨 고르기일 수 있어 고르지 않는다
      if (off > NEAR && s.end - s.start < LONG) continue;
      // 긴 무음일수록, 알려 준 경계에 가까울수록 문장 경계일 가능성이 높다
      const v = s.end - s.start - 0.2 * off;
      if (v > score) { score = v; best = s; }
    }
    if (!best) { pauseAt.push(null); continue; }
    after = (best.start + best.end) / 2;
    pauseAt.push(after);
    next[k].end = best.start;
    next[k + 1].start = best.end;
  }
  return { timings: next, pauseAt };
}
