// 판서의 문장 변환 줄: "⇄ It seems that [1]he[/1] [2]was[/2] sick. => [1]He[/1] seems [2]to have been[/2] sick."
// 같은 번호의 묶음은 앞 문장에서 뒤 문장의 자리로 움직이며 바뀐다.

export type MorphToken = { key: string; text: string; tag?: "1" | "2" };
export type Morph = { before: MorphToken[]; after: MorphToken[]; right: string };

const LINE = /^⇄\s*(.+?)\s*=>\s*(.+)$/;

function tokens(s: string): MorphToken[] {
  const seen = new Map<string, number>();
  const out: MorphToken[] = [];
  for (const m of s.matchAll(/\[([12])\](.+?)\[\/\1\]|([^\s[]+)/g)) {
    if (m[1]) out.push({ key: `t${m[1]}`, text: m[2], tag: m[1] as "1" | "2" });
    else {
      const w = m[3].toLowerCase().replace(/[^a-z0-9'가-힣]/g, "") || m[3];
      const n = seen.get(w) ?? 0;
      seen.set(w, n + 1);
      out.push({ key: `w-${w}-${n}`, text: m[3] });
    }
  }
  return out;
}

export function parseMorph(line: string): Morph | null {
  const m = line.match(LINE);
  if (!m) return null;
  return { before: tokens(m[1]), after: tokens(m[2]), right: m[2].replace(/\[\/?[12]\]/g, "") };
}
