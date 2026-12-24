// 판서의 "× 틀린 문장" 줄에서 어디가 틀렸는지 찾는다.
// 줄에 [b]…[/b] 가 있으면 그 부분을, 없으면 바른 문장과 단어 단위로 비교해 다른 부분을 표시한다.
// 바른 문장을 찾지 못하면 아무것도 표시하지 않는다.
import type { GrammarLesson } from "@/models/middle-naesin/grammar-lesson";

// fill 은 고친 뒤의 말: bad 조각이면 바꿀 말("" 이면 지움), gap 조각이면 넣을 말. right 는 비교에 쓴 바른 문장(첫 조각에만).
export type ChalkPart = { text: string; bad?: boolean; gap?: boolean; fill?: string; right?: string };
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

// 한 덩어리의 차이: 틀린 문장의 [from, to) 를 바른 문장의 add 번호 단어들로 바꾼다
type Hunk = { from: number; to: number; add: number[] };

// 공통 부분(LCS)을 뺀 나머지를 덩어리로 묶는다
function diff(a: string[], b: string[]) {
  const d = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  const hunks: Hunk[] = [];
  let cur: Hunk | null = null;
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; cur = null; continue; }
    if (!cur) { cur = { from: i, to: i, add: [] }; hunks.push(cur); }
    if (i < a.length && (j >= b.length || d[i + 1][j] >= d[i][j + 1])) cur.to = ++i;
    else cur.add.push(j++);
  }
  return { hunks, common: d[0][0] };
}

const PUNCT = /[.,!?;:]+$/;

export function markWrongLine(line: string, c: Corrections): ChalkPart[] | null {
  const m = line.match(WRONG_LINE);
  if (!m) return null;
  const [, mark, rest] = m;
  const cut = rest.search(/\s[—–→]\s|\s\(/);
  const body = cut < 0 ? rest : rest.slice(0, cut);
  const tail = cut < 0 ? "" : rest.slice(cut);
  const shown = words(body);
  const a = shown.map(norm);

  // 직접 표시해 둔 곳(자동 비교가 다른 곳을 짚으면 이것을 따른다)
  const marked = [...body.matchAll(/\[b\](.+?)\[\/b\]/g)].flatMap((x) => words(x[1]).map(norm)).filter(Boolean);
  const explicit = () =>
    /\[b\]/.test(rest)
      ? [{ text: mark }, ...rest.split(/\[b\](.+?)\[\/b\]/g).map((text, i) => ({ text, bad: i % 2 === 1 }))]
      : null;
  if (!a.some((w) => /[a-z]/.test(w))) return explicit();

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
  if (!right) return explicit();

  const rightWords = words(right).filter((w) => norm(w));
  let hunks = diff(a, rightWords.map(norm)).hunks
    .filter((h) => h.add.length > 0 || a.slice(h.from, h.to).some(Boolean)); // "..." 같은 기호는 표시하지 않는다
  const insert = (h: Hunk) => h.from === h.to;
  // 조각 문장을 온전한 문장과 견줄 때 생기는 앞뒤의 넣을 말은 뺀다
  const fragment = !/[.?!]["'”’]?$/.test(body.replace(/\[\/?b\]/g, "").trim()) || /^[a-z]/.test(body.trim());
  if (hunks.length > 1) hunks = hunks.filter((h) => !(insert(h) && h.from === 0));
  if (fragment) hunks = hunks.filter((h) => !(insert(h) && (h.from === 0 || h.from === a.length)));
  if (hunks.length === 0) return explicit();
  if (marked.length) {
    const found = new Set(hunks.flatMap((h) => a.slice(h.from, h.to)));
    if (marked.length !== [...found].filter(Boolean).length || !marked.every((w) => found.has(w))) return explicit();
  }

  const fill = (h: Hunk) => h.add.map((j) => rightWords[j]).join(" ").replace(PUNCT, "");
  const out: ChalkPart[] = [{ text: mark, right }];
  let i = 0;
  while (i <= shown.length) {
    const h = hunks.find((x) => x.from === i);
    if (h && insert(h)) {
      if (i === shown.length) {
        // 맨 끝에 넣는 말은 마침표 앞에 둔다
        const last = out[out.length - 1];
        const end = last.text.match(PUNCT)?.[0] ?? "";
        last.text = last.text.slice(0, last.text.length - end.length);
        out.push({ text: " " }, { text: "∨", gap: true, fill: fill(h) }, { text: end });
      } else out.push({ text: i ? " " : "" }, { text: "∨", gap: true, fill: fill(h) });
    }
    if (i === shown.length) break;
    if (i > 0 || (h && insert(h))) out.push({ text: " " });
    if (h && !insert(h)) {
      const old = shown.slice(h.from, h.to).join(" ");
      const end = old.match(PUNCT)?.[0] ?? "";
      out.push({ text: old.slice(0, old.length - end.length), bad: true, fill: fill(h) }, { text: end });
      i = h.to;
    } else out.push({ text: shown[i++] });
  }
  out.push({ text: tail });
  return out;
}
