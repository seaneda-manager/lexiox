// 서술형 조건 검사 (순수 함수). 모범답안과 비교하기 전에 "어떤 조건을 어겼는지" 알려 준다.
// 안내 문구에는 조건에 이미 적힌 말만 쓴다(정답 단어를 새로 알려 주지 않는다).

import type { GrammarWrittenTask } from "@/models/middle-naesin/grammar-lesson";

const words = (s: string): string[] =>
  (s.replace(/\[\/?b\]/g, "").replace(/[’‘]/g, "'").match(/[A-Za-z0-9]+(?:['.,-][A-Za-z0-9]+)*/g) ?? []);
const lower = (s: string) => words(s).map((w) => w.toLowerCase());

// 어형 변화 조건에서 같은 단어로 보는 불규칙형
const IRREGULAR: Record<string, string> = {
  be: "am is are was were been being", have: "has had having", do: "does did done doing",
  can: "could", will: "would", may: "might", shall: "should",
  begin: "began begun", build: "built", buy: "bought", come: "came", feel: "felt", find: "found",
  get: "got gotten", give: "gave given", go: "went gone", hear: "heard", hold: "held", keep: "kept",
  know: "knew known", leave: "left", lie: "lay lain lying", lose: "lost", make: "made", meet: "met",
  say: "said", see: "saw seen", send: "sent", sit: "sat", sleep: "slept", speak: "spoke spoken",
  stand: "stood", take: "took taken", tell: "told", think: "thought", write: "wrote written",
};

/** word 가 base 의 어형(3인칭·과거·p.p.·-ing)인가 */
export function isForm(word: string, base: string): boolean {
  const w = word.toLowerCase();
  const b = base.toLowerCase();
  if (w === b || IRREGULAR[b]?.split(" ").includes(w)) return true;
  const last = b.slice(-1);
  const stems = [b, b + last]; // 자음 겹치기: stop → stopped
  if (last === "e") stems.push(b.slice(0, -1)); // make → making
  if (last === "y") stems.push(b.slice(0, -1) + "i"); // try → tried
  if (b.endsWith("ie")) stems.push(b.slice(0, -2) + "y"); // die → dying
  return stems.some((s) => ["s", "es", "d", "ed", "ing"].some((end) => w === s + end));
}

/** need 의 단어를 answer 에서 하나씩 지워 간다. 못 찾은 것과 남은 것을 돌려준다. */
function match(answer: string[], need: string[], inflect: boolean) {
  const rest = [...answer];
  const take = (test: (w: string) => boolean) => {
    const i = rest.findIndex(test);
    if (i >= 0) rest.splice(i, 1);
    return i >= 0;
  };
  // 똑같은 단어를 먼저 짝지어야 어형 대응이 빼앗지 않는다
  const pending = need.filter((n) => !take((w) => w === n));
  const missing = inflect ? pending.filter((n) => !take((w) => isForm(w, n))) : pending;
  return { missing, rest };
}

const CONJUNCTIONS = new Set("because as since when while if though although after before until".split(" "));
const CONTRACTION = /[A-Za-z](n't|'(m|re|ve|ll|d))\b/i;
// "cannot" 은 "can not" 으로 본다
const split = (list: string[]) => list.flatMap((w) => (w === "cannot" ? ["can", "not"] : [w]));

export function hasConditions(t: GrammarWrittenTask): boolean {
  return t.kind === "order" || !!(t.wordCount || t.given?.length || t.startsWith || t.perfect || t.noConjunction || t.noContraction);
}

/** 어긴 조건 목록. 비어 있으면 검사할 수 있는 조건은 모두 지킨 것 */
export function conditionProblems(t: GrammarWrittenTask, answer: string): string[] {
  const got = lower(answer);
  if (got.length === 0) return ["문장을 먼저 쓰세요."];
  const out: string[] = [];

  if (t.kind === "order") {
    const { missing, rest } = match(got, (t.words ?? []).flatMap(lower), false);
    if (missing.length) out.push(`쓰지 않았거나 바꾼 말: ${missing.join(", ")}`);
    if (rest.length) out.push(`주어진 말에 없는 단어: ${rest.join(", ")}`);
    return out;
  }

  if (t.startsWith) {
    const head = lower(t.startsWith);
    if (head.some((w, i) => got[i] !== w)) out.push(`${t.startsWith}로 시작해야 합니다.`);
  }
  if (t.wordCount && words(answer).length !== t.wordCount) out.push(`단어 수 ${words(answer).length}개 (조건 ${t.wordCount}개)`);
  if (t.given?.length) {
    const { missing } = match(split(got), split(t.given.flatMap(lower)), true);
    if (missing.length) out.push(`쓰지 않은 제시어: ${missing.join(", ")}`);
  }
  if (t.perfect && !got.includes("having")) out.push("완료형(having + p.p.)을 써야 합니다.");
  if (t.noConjunction) {
    const used = got.filter((w) => CONJUNCTIONS.has(w));
    if (used.length) out.push(`접속사를 쓰지 않아야 합니다: ${[...new Set(used)].join(", ")}`);
  }
  if (t.noContraction && CONTRACTION.test(answer.replace(/[’‘]/g, "'"))) out.push("축약형은 풀어 쓰세요.");
  return out;
}
