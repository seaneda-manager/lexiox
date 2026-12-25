"use client";

import { useLayoutEffect, useRef } from "react";
import type { Morph, MorphToken } from "@/lib/grammar-engine/morph";

const COLOR = { "1": "rounded bg-yellow-300 px-1 font-bold text-emerald-950", "2": "rounded bg-sky-300 px-1 font-bold text-emerald-950" };

// 윗줄은 원래 문장으로 남기고, 아랫줄이 원래 문장에서 바뀐 문장으로 움직인다.
export default function MorphLine({ morph, done }: { morph: Morph; done: boolean }) {
  const refs = useRef(new Map<string, HTMLSpanElement>());
  const last = useRef(new Map<string, { x: number; y: number }>());
  const shown = done ? morph.after : morph.before;

  useLayoutEffect(() => {
    const now = new Map<string, { x: number; y: number }>();
    for (const [k, el] of refs.current) {
      const p = { x: el.offsetLeft, y: el.offsetTop };
      now.set(k, p);
      const from = last.current.get(k);
      if (!done) continue;
      if (from && (from.x !== p.x || from.y !== p.y)) {
        el.animate([{ transform: `translate(${from.x - p.x}px, ${from.y - p.y}px)` }, { transform: "none" }], { duration: 1400, easing: "ease-in-out" });
      } else if (!from) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1400 });
    }
    last.current = now;
  }, [done, morph]);

  const token = (t: MorphToken, ref?: (el: HTMLSpanElement | null) => void) => (
    <span key={t.key} ref={ref} className={`inline-block ${t.tag ? COLOR[t.tag] : ""}`}>{t.text}</span>
  );

  return (
    <span className="block space-y-2">
      <span className="flex flex-wrap items-baseline gap-x-2 opacity-70">{morph.before.map((t) => token(t))}</span>
      <span className="relative flex flex-wrap items-baseline gap-x-2">
        <span className="font-bold text-yellow-200">→</span>
        {shown.map((t) => token(t, (el) => { if (el) refs.current.set(t.key, el); else refs.current.delete(t.key); }))}
      </span>
    </span>
  );
}
