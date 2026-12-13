'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Clip } from '@/lib/listening-lab/types';

// 오디오 재생. audioUrl 이 있으면 그 파일을, 없으면 브라우저 음성(임시)으로 화자별로 읽는다.
// 파일럿 단계에서는 음성 파일 없이도 흐름을 확인할 수 있게 한 대체 수단이다.
export function useClip() {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tokenRef = useRef(0);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    audioRef.current?.pause();
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    setPlaying(false);
  }, []);

  useEffect(() => stop, [stop]);

  const play = useCallback(
    (clip: Clip, rate = 1): Promise<void> => {
      stop();
      const token = ++tokenRef.current;
      setPlaying(true);
      const done = () => { if (tokenRef.current === token) setPlaying(false); };

      if (clip.audioUrl) {
        return new Promise((resolve) => {
          const a = audioRef.current ?? (audioRef.current = new Audio());
          a.src = clip.audioUrl!;
          a.playbackRate = rate;
          a.onended = () => { done(); resolve(); };
          a.onerror = () => { done(); resolve(); };
          a.play().catch(() => { done(); resolve(); });
        });
      }

      const synth = window.speechSynthesis;
      if (!synth) { done(); return Promise.resolve(); }
      return new Promise((resolve) => {
        let i = 0;
        const next = () => {
          if (tokenRef.current !== token || i >= clip.lines.length) { done(); resolve(); return; }
          const line = clip.lines[i++];
          const u = new SpeechSynthesisUtterance(line.text);
          u.lang = 'en-US';
          u.rate = 0.95 * rate;
          u.pitch = line.speaker === 'M' ? 0.75 : line.speaker === 'W' ? 1.25 : 1;
          u.onend = () => setTimeout(next, 250);
          u.onerror = () => next();
          synth.speak(u);
        };
        next();
      });
    },
    [stop],
  );

  return { play, stop, playing };
}

export function speakKo(text: string) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  window.speechSynthesis.speak(u);
}
