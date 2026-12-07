import { describe, expect, it } from "vitest";
import seeds from "../topicPool/tpoSeeds.json";
import { KNOWLEDGE_FIELDS, SEED_FIELD_MAP, SEED_OTHER_MAP, fieldOfSeed } from "./tree";

const ids = new Set(KNOWLEDGE_FIELDS.map((x) => x.id));
const all = Object.values(seeds as Record<string, { f: string; s: string }[]>).flat();

describe("배경지식 분야 트리", () => {
  it("분야 id 는 겹치지 않는다", () => {
    expect(ids.size).toBe(KNOWLEDGE_FIELDS.length);
  });

  it("매핑 표는 존재하는 분야만 가리킨다", () => {
    for (const id of [...Object.values(SEED_FIELD_MAP), ...Object.values(SEED_OTHER_MAP)]) expect(ids.has(id)).toBe(true);
  });

  it("세부주제가 있는 기출 씨앗은 모두 분류된다", () => {
    expect(all.filter((s) => s.s && !fieldOfSeed(s)).map((s) => `${s.f}: ${s.s}`)).toEqual([]);
  });
});
