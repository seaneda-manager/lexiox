// 판서의 "× 틀린 문장" 줄에서 어디가 틀렸는지 찾는다.
// 줄에 [b]…[/b] 가 있으면 그 부분을, 없으면 바른 문장과 단어 단위로 비교해 다른 부분을 표시한다.
// 바른 문장을 찾지 못하면 아무것도 표시하지 않는다.
import type { GrammarLesson } from "@/models/middle-naesin/grammar-lesson";

export type ChalkPart = { text: string; bad?: boolean; gap?: boolean };
type Lecture = NonNullable<GrammarLesson["lecture"]>[number];
export type Corrections = { exact: Map<string, string>; pool: string[] };

const WRONG_LINE = /^(\s*[×✗]\s*)(.*)$/;
const words = (s: string) => s.replace(/\[\/?(?:b|en)\]/gi, "").trim().split(/\s+/).filter(Boolean);
const norm = (w: string) => w.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9'가-힣]/g, "");
const key = (s: string) => words(s).map(norm).filter(Boolean).join(" ");

export function buildCorrections(lesson: GrammarLesson, seg: Lecture): Corrections {
  const exact = new Map<string, string>();
  const pool: string[] = [];
  // 이 장면의 음성·판서에 있는 바른 문장을 먼저 본다
  const narration = seg.narration ?? "";
  for (const m of narration.matchAll(/\[en\](.+?)\[\/en\]/gi)) pool.push(m[1]);
  for (const l of seg.type === "board" ? seg.lines ?? [] : []) {
    if (!WRONG_LINE.test(l)) pool.push(l.replace(/^\s*[○✓→=]\s*/, "").split(/\s[—–]\s/)[0]);
  }
  for (const g of lesson.exampleGroups ?? []) {
    for (const e of g.examples) {
      const right = e.wrong ? e.note?.match(/바른 문장:\s*(.+)$/)?.[1] : undefined;
      if (right) exact.set(key(e.en), right);
      else if (!e.wrong) pool.push(e.en);
    }
  }
  for (const t of lesson.writtenTasks ?? []) if (t.kind === "fix_write" && t.answers[0]) exact.set(key(t.prompt), t.answers[0]);
  return { exact, pool };
}

// 공통 부분(LCS)에 들지 않는 틀린 쪽 단어를 찾는다
function diff(a: string[], b: string[]) {
  const d = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const bad = new Set<number>();
  const gaps = new Set<number>(); // 이 번호의 단어 앞에 빠진 말이 있다 (a.length 면 맨 끝)
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; }
    else if (i < a.length && (j >= b.length || d[i + 1][j] >= d[i][j + 1])) { bad.add(i); i++; }
    else { gaps.add(i); j++; }
  }
  return { bad, gaps, common: d[0][0] };
}

export function markWrongLine(line: string, c: Corrections): ChalkPart[] | null {
  const m = line.match(WRONG_LINE);
  if (!m) return null;
  const [, mark, rest] = m;
  const cut = rest.search(/\s[—–→]\s|\s\(/);
  const body = cut < 0 ? rest : rest.slice(0, cut);
  const tail = cut < 0 ? "" : rest.slice(cut);

  // 직접 표시해 둔 곳이 있으면 그것을 따른다
  if (/\[b\]/.test(rest)) {
    const parts = rest.split(/\[b\](.+?)\[\/b\]/g).map((text, i) => ({ text, bad: i % 2 === 1 }));
    return [{ text: mark }, ...parts];
  }

  const shown = words(body);
  const a = shown.map(norm);
  if (!a.some((w) => /[a-z]/.test(w))) return null;

  let right = c.exact.get(key(body)) ?? tail.match(/^\s*→\s*([^—–(]+)/)?.[1];
  if (!right) {
    let best = 0;
    for (const s of c.pool) {
      const b = words(s).map(norm);
      if (b.join(" ") === a.join(" ")) continue;
      const { common } = diff(a, b);
      const score = (2 * common) / (a.length + b.length);
      if (common >= Math.min(2, a.length) && score > best && score >= 0.6) { best = score; right = s; }
    }
  }
  if (!right) return null;

  const { bad, gaps } = diff(a, words(right).map(norm).filter(Boolean));
  a.forEach((w, i) => { if (!w) bad.delete(i); }); // "..." 같은 기호는 표시하지 않는다
  if (gaps.size > 1) gaps.delete(0); // 조각 문장을 온전한 문장과 견줄 때 생기는 앞자리는 뺀다
  if (bad.size === 0 && gaps.size === 0) return null;
  const out: ChalkPart[] = [{ text: mark }];
  shown.forEach((w, i) => {
    if (i > 0) out.push({ text: " ", bad: bad.has(i) && bad.has(i - 1) });
    // 지울 말·바꿀 말이 없을 때만 빠진 자리를 표시한다
    if (bad.size === 0 && gaps.has(i)) out.push({ text: "∨ ", gap: true });
    const end = w.match(/[.,!?;:]+$/)?.[0] ?? "";
    if (bad.has(i) && end) out.push({ text: w.slice(0, -end.length), bad: true }, { text: end });
    else out.push({ text: w, bad: bad.has(i) });
  });
  if (bad.size === 0 && gaps.has(shown.length)) out.push({ text: " ∨", gap: true });
  out.push({ text: tail });
  return out;
}
