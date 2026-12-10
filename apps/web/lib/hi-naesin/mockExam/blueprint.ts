// lib/hi-naesin/mockExam/blueprint.ts
// 설계표: 형식의 문항 칸마다 범위 지문을 하나씩 배정한다 (순수 함수).
// 이미 만들어 둔 문항(풀)이 있는 지문을 먼저 쓰고, 지문 하나에 한 문항 규칙을 지킨다.

import { kindSpec, type KindKey } from './catalog';
import type { Slot } from './format';

export type PlanPassage = {
  id: string;
  label: string;           // 화면 표시 ("9대 변별 Ch.2 QN 30 · 4번 제목")
  sentenceCount: number;
  /** 이 지문에 이미 있는 문항 수 (종류별) */
  pool: Partial<Record<KindKey, number>>;
};

export type PlanRow = Slot & {
  passageId: string | null;
  fromPool: boolean;       // 이미 만든 문항을 쓸 수 있는가 (아니면 새로 만든다)
  warning?: string;
};

function rng(seed: number) {
  let s = (seed >>> 0) + 101;
  return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 0x100000000);
}

export const canUse = (p: PlanPassage, kind: KindKey) => p.sentenceCount >= (kindSpec(kind).minSentences ?? 3);

export function planBlueprint(
  slots: Slot[],
  passages: PlanPassage[],
  opts: { onePassagePerQuestion: boolean; seed?: number },
): PlanRow[] {
  const rand = rng(opts.seed ?? 0);
  const pool = new Map(passages.map((p) => [p.id, { ...p.pool }]));
  const used = new Map<string, KindKey[]>(); // 지문 → 이미 배정된 종류
  const poolCount = (kind: KindKey) => passages.filter((p) => canUse(p, kind) && (p.pool[kind] ?? 0) > 0).length;

  // 쓸 수 있는 지문이 적은 칸부터 채운다
  const order = [...slots].sort((a, b) => poolCount(a.kind) - poolCount(b.kind) || a.number - b.number);
  const result = new Map<number, PlanRow>();

  for (const slot of order) {
    const usable = passages.filter((p) => canUse(p, slot.kind) && !(used.get(p.id) ?? []).includes(slot.kind));
    const fresh = usable.filter((p) => !used.has(p.id));
    let candidates = opts.onePassagePerQuestion ? fresh : usable;
    let warning: string | undefined;
    if (candidates.length === 0 && usable.length > 0) {
      candidates = usable;
      warning = '지문이 모자라 이미 쓴 지문을 다시 씁니다';
    }
    if (candidates.length === 0) {
      result.set(slot.number, { ...slot, passageId: null, fromPool: false, warning: '이 유형을 낼 수 있는 지문이 없습니다' });
      continue;
    }
    // 덜 쓴 지문 → 풀에 문항이 있는 지문 순으로 좁힌다
    const minUse = Math.min(...candidates.map((p) => (used.get(p.id) ?? []).length));
    candidates = candidates.filter((p) => (used.get(p.id) ?? []).length === minUse);
    const withPool = candidates.filter((p) => (pool.get(p.id)?.[slot.kind] ?? 0) > 0);
    const pickFrom = withPool.length > 0 ? withPool : candidates;
    const pick = pickFrom[Math.floor(rand() * pickFrom.length)];

    const left = pool.get(pick.id)!;
    const fromPool = (left[slot.kind] ?? 0) > 0;
    if (fromPool) left[slot.kind] = (left[slot.kind] ?? 0) - 1;
    used.set(pick.id, [...(used.get(pick.id) ?? []), slot.kind]);
    result.set(slot.number, { ...slot, passageId: pick.id, fromPool, warning });
  }

  return slots.map((s) => result.get(s.number)!);
}
