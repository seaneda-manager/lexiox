// lib/hi-naesin/examRange.ts
// 시험 범위: 교재/교과서/모의고사 → 단원 → 번호(전체·홀수·짝수·지정)로 지문을 고른다.
// 등록 데이터의 번호는 question_number 가 비어 있는 경우가 많아, 단원명·제목 표기에서 읽고 "추정"으로 표시한다.

import { passageGroup, type PassageSourceMeta } from './passageLabel';

export type RangePassage = PassageSourceMeta & { id: string; title?: string | null };

export type LocatedPassage = {
  id: string;
  title: string;
  groupKey: string;
  groupTitle: string;
  groupSort: string;
  unit: string;
  number: number | null;
  /** 번호를 question_number 가 아니라 단원명·제목에서 읽었는가 */
  estimated: boolean;
};

export type NumberMode = 'all' | 'odd' | 'even' | 'list';

export type RangeItem = {
  groupKey: string;
  units: string[]; // 비어 있으면 그 교재의 모든 단원
  mode: NumberMode;
  list: string;    // mode === 'list' 일 때 "1,3,5-8"
};

function parseUnit(text: string): string {
  const week = text.match(/w(?:eek)?\s*(\d+)\s*-\s*d(?:ay)?\s*(\d+)/i);
  if (week) return `Week${+week[1]}-Day${+week[2]}`;
  const qn = text.match(/ch\.?\s*(\d+)\s*qn\s*([\d~]+)/i);
  if (qn) return `Ch.${+qn[1]} QN ${qn[2]}`;
  const unit = text.match(/\bu(?:nit)?\s*0*(\d+)/i);
  if (unit) return `Unit ${+unit[1]}`;
  const lesson = text.match(/lesson\s*0*(\d+)/i);
  if (lesson) return `Lesson ${+lesson[1]}`;
  const section = text.match(/section\s*(\d+)/i);
  if (section) return `Section ${+section[1]}`;
  return '';
}

const NUMBER_PATTERNS = [
  /(\d{1,2})\s*번/,
  /^\s*\[(\d{1,2})\]/,
  /^\s*P(\d{1,2})\b/,
  /^\s*(\d{1,2})\.\s/,
  /(?:practice|example|exercises?|유형연습)\s*(\d{1,2})\b/i,
  /w(?:eek)?\s*\d+\s*-\s*d(?:ay)?\s*\d+\s+(\d{1,2})\b/i,
  /\bu(?:nit)?\s*\d+\s*-\s*(\d{1,2})\b/i,
  /고[123]\s*-?\s*(\d{2})\b/,
  /\bQ(\d{1,2})\b/,
];

function parseNumber(...texts: string[]): number | null {
  for (const re of NUMBER_PATTERNS) {
    for (const t of texts) {
      const m = t.match(re);
      if (m) return Number(m[1]);
    }
  }
  return null;
}

export function locatePassage(p: RangePassage): LocatedPassage {
  const group = passageGroup(p);
  const isMock = p.source_type === 'mock_exam';
  const rawUnit = ((p.source_type === 'textbook' ? p.unit_label : p.book_unit) ?? '').trim();
  const title = (p.title ?? '').trim();
  const unit = isMock ? '' : parseUnit(rawUnit) || parseUnit(title) || rawUnit || '단원 미지정';
  // "Unit6-11" 처럼 단원 묶음을 뜻하는 표기는 번호가 아니다: 제목에 번호가 있으면 그것을 먼저 쓴다.
  const parsed = p.question_number ?? parseNumber(rawUnit, title);
  return {
    id: p.id,
    title: title || rawUnit || '(제목 없음)',
    groupKey: group.key,
    groupTitle: group.title,
    groupSort: group.sortKey,
    unit,
    number: parsed,
    estimated: p.question_number == null && parsed != null,
  };
}

/** "1, 3, 5-8" → {1,3,5,6,7,8} */
export function parseNumberList(input: string): Set<number> {
  const out = new Set<number>();
  for (const token of input.split(/[,\s]+/).filter(Boolean)) {
    const m = token.match(/^(\d{1,3})(?:[-~](\d{1,3}))?번?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let n = Math.min(a, b); n <= Math.max(a, b); n++) out.add(n);
  }
  return out;
}

export function matchRange(passages: LocatedPassage[], items: RangeItem[]) {
  const matched = new Map<string, LocatedPassage>();
  const unnumbered = new Map<string, LocatedPassage>();
  for (const item of items) {
    const wanted = item.mode === 'list' ? parseNumberList(item.list) : null;
    for (const p of passages) {
      if (p.groupKey !== item.groupKey) continue;
      if (item.units.length > 0 && !item.units.includes(p.unit)) continue;
      if (item.mode === 'all') { matched.set(p.id, p); continue; }
      if (p.number == null) { unnumbered.set(p.id, p); continue; }
      const ok = item.mode === 'odd' ? p.number % 2 === 1
        : item.mode === 'even' ? p.number % 2 === 0
        : wanted!.has(p.number);
      if (ok) matched.set(p.id, p);
    }
  }
  for (const id of matched.keys()) unnumbered.delete(id);
  const collator = new Intl.Collator('ko', { numeric: true });
  const sort = (m: Map<string, LocatedPassage>) => [...m.values()].sort((a, b) =>
    a.groupSort.localeCompare(b.groupSort) || collator.compare(a.unit, b.unit)
    || (a.number ?? 999) - (b.number ?? 999) || collator.compare(a.title, b.title));
  return { matched: sort(matched), unnumbered: sort(unnumbered) };
}
