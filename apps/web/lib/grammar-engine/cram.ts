// 깜지에서 반드시 직접 써야 다음 단계로 넘어갈 수 있는 것들.
// 깜지 원문에 ★로 시작하는 줄이 있으면 그 줄만, 없으면 설명의 영어 예문과 "■ 표현과 뜻" 목록이 대상이다.

import type { GrammarLesson } from "@/models/middle-naesin/grammar-lesson";

export type CramItem = { en: string; ko: string };

export const cramKey = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();

// "영어 — 뜻" 또는 "영어 (뜻)" 한 줄을 나눈다. 영어 쪽의 (that) 같은 괄호는 쓰지 않아도 된다.
function split(line: string): CramItem {
  const m = line.match(/^(.*?)\s*(?:—|\((?=[^)]*[가-힣]))\s*(.*?)\)?$/);
  const [en, ko] = m ? [m[1], m[2]] : [line, ""];
  return { en: en.replace(/\[\/?b\]/g, "").replace(/\([^)]*\)/g, "").replace(/\s*\+[^+]*[가-힣].*$/, "").trim(), ko: ko.trim() };
}

export function cramRequired(lesson: GrammarLesson): CramItem[] {
  const lines = lesson.cramText.split("\n").map((l) => l.trim());
  let items = lines.filter((l) => l.startsWith("★")).map((l) => split(l.slice(1).trim()));
  if (items.length === 0) {
    const from = lines.indexOf("■ 표현과 뜻");
    const rest = from < 0 ? [] : lines.slice(from + 1);
    const end = rest.findIndex((l) => !l || l.startsWith("■"));
    const terms = (end < 0 ? rest : rest.slice(0, end)).map(split).flatMap((x) => x.en.split(" · ").map((en) => ({ en, ko: x.ko })));
    items = [...lesson.explanation.examples.map((e) => ({ en: e.en.replace(/\[\/?b\]/g, ""), ko: e.ko })), ...terms];
  }
  return items.filter((x) => cramKey(x.en));
}
