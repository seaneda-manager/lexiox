import { describe, expect, it } from "vitest";
import type { GrammarWrittenTask } from "@/models/middle-naesin/grammar-lesson";
import { conditionProblems, hasConditions, isForm } from "./written-check";

const task = (extra: Partial<GrammarWrittenTask>): GrammarWrittenTask => ({
  level: "basic", kind: "rewrite", prompt: "", promptKo: "", answers: [], ...extra,
});

describe("isForm", () => {
  it("규칙·불규칙 어형을 같은 단어로 본다", () => {
    for (const [w, b] of [["spoken", "speak"], ["left", "leave"], ["could", "can"], ["had", "have"], ["shocking", "shock"], ["making", "make"], ["tried", "try"], ["stopped", "stop"]]) {
      expect(isForm(w, b), `${b} → ${w}`).toBe(true);
    }
  });
  it("앞글자만 같은 다른 단어는 거른다", () => {
    expect(isForm("there", "the")).toBe(false);
    expect(isForm("center", "can")).toBe(false);
  });
});

describe("conditionProblems", () => {
  it("단어 수와 빠진 제시어를 알려 준다", () => {
    const t = task({ wordCount: 7, given: ["the language", "speak", "in Mexico", "be", "Spanish"] });
    expect(conditionProblems(t, "The language spoken in Mexico is Spanish.")).toEqual([]);
    expect(conditionProblems(t, "The language in Mexico is Spanish")).toEqual(["단어 수 6개 (조건 7개)", "쓰지 않은 제시어: speak"]);
  });

  it("배열 문항은 빠진 말과 더한 말을 알려 준다", () => {
    const t = task({ kind: "order", words: ["made", "I", "in Germany", "bought", "a car"] });
    expect(conditionProblems(t, "I bought a car made in Germany.")).toEqual([]);
    expect(conditionProblems(t, "I bought the car made in Germany.")).toEqual(["쓰지 않았거나 바꾼 말: a", "주어진 말에 없는 단어: the"]);
  });

  it("시작어·완료형·접속사·축약형 조건", () => {
    const t = task({ startsWith: "It", perfect: true, noConjunction: true, noContraction: true });
    expect(conditionProblems(t, "Because he didn't go")).toEqual([
      "It로 시작해야 합니다.", "완료형(having + p.p.)을 써야 합니다.", "접속사를 쓰지 않아야 합니다: because", "축약형은 풀어 쓰세요.",
    ]);
  });

  it("소유격 's 는 축약형으로 보지 않는다", () => {
    expect(conditionProblems(task({ noContraction: true }), "Tom's car is red.")).toEqual([]);
  });

  it("빈 답은 먼저 쓰라고 한다", () => {
    expect(conditionProblems(task({ wordCount: 3 }), "  ")).toEqual(["문장을 먼저 쓰세요."]);
  });

  it("조건 없는 다시 쓰기는 검사 대상이 아니다", () => {
    expect(hasConditions(task({}))).toBe(false);
    expect(hasConditions(task({ kind: "order" }))).toBe(true);
  });
});
