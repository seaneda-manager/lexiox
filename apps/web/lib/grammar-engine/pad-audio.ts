// 문장 사이의 쉼을 음성 파일 안에 무음으로 끼워 넣는다.
// 재생을 멈췄다 다시 켜면 브라우저·스피커가 앞뒤 소리를 잘라 먹어서 끊겨 들린다.

import type { Snapped, Timing } from "./snap-timings";

const FADE = 0.005;

export function padSamples(samples: Float32Array, sampleRate: number, snapped: Snapped, pauseSec: number): { samples: Float32Array; timings: Timing[] } {
  const cuts = snapped.pauseAt.flatMap((p) => (p === null ? [] : [Math.min(samples.length, Math.round(p * sampleRate))]));
  const gap = Math.round(pauseSec * sampleRate);
  const fade = Math.round(FADE * sampleRate);
  const out = new Float32Array(samples.length + gap * cuts.length);
  let from = 0;
  let to = 0;
  [...cuts, samples.length].forEach((cut, i) => {
    const part = samples.slice(from, cut);
    for (let j = 0; j < Math.min(fade, part.length); j++) {
      if (i > 0) part[j] *= j / fade;
      if (i < cuts.length) part[part.length - 1 - j] *= j / fade;
    }
    out.set(part, to);
    to += part.length + gap;
    from = cut;
  });
  let shift = 0;
  const timings = snapped.timings.map((x, k) => {
    const moved = { ...x, start: x.start + shift, end: x.end + shift };
    if (snapped.pauseAt[k] != null) shift += gap / sampleRate;
    return moved;
  });
  return { samples: out, timings };
}

// 16비트 모노 WAV
export function toWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
  text(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return buf;
}
