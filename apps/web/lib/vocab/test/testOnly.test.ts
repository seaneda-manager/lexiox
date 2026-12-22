import { describe, it, expect } from "vitest";
import { composeTestOnly } from "./testOnly";

const day = Array.from({ length: 120 }, (_, i) => `w${i}`);

describe("composeTestOnly", () => {
  it("뜻 50 + 스펠링 25 (스펠링은 뜻 단어의 부분집합)", () => {
    const r = composeTestOnly(day, { meaning: 50, spelling: 25 }, { meaning: [], spelling: [] });
    expect(r.plan.meaning).toHaveLength(50);
    expect(r.plan.spelling).toHaveLength(25);
    expect(r.plan.spelling.every((id) => r.plan.meaning.includes(id))).toBe(true);
    expect(r.reviewWordCount).toBe(0);
  });

  it("전날 오답은 유형별로 붙고 단어 기준 최대 20개", () => {
    const prev = {
      meaning: Array.from({ length: 30 }, (_, i) => `p${i}`),
      spelling: ["p0", "p1", "q1"],
    };
    const r = composeTestOnly(day, { meaning: 50, spelling: 25 }, prev);
    expect(r.reviewWordCount).toBe(20);
    expect(r.wordIds.length).toBeLessThanOrEqual(50 + 20);
    // 복습 단어는 틀렸던 유형으로만 나간다
    const reviewMeaning = r.plan.meaning.slice(50);
    expect(reviewMeaning.every((id) => prev.meaning.includes(id))).toBe(true);
  });

  it("오답이 오늘 새 단어와 겹치면 복습에서 뺀다", () => {
    const r = composeTestOnly(["a", "b"], { meaning: 2, spelling: 1 }, { meaning: ["a", "z"], spelling: [] });
    expect(r.plan.meaning.filter((id) => id === "a")).toHaveLength(1);
    expect(r.plan.meaning).toContain("z");
  });
});
