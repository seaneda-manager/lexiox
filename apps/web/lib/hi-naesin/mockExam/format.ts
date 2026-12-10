// lib/hi-naesin/mockExam/format.ts
// 학교별 모의고사 형식: 검증, 합계, 문항 번호로 펼치기 (순수 함수)

import { isKindKey, kindSpec, type KindKey } from './catalog';

export type FormatRow = { kind: KindKey; count: number; points: number };

export type ExamFormat = {
  id: string;            // DB id, 코드 기본값은 'builtin:...'
  schoolName: string;
  grade: string;         // H1 / H2 / H3 / ''
  name: string;
  rows: FormatRow[];
  onePassagePerQuestion: boolean;
  note?: string | null;
  builtin?: boolean;
};

export type Slot = {
  number: number;       // 시험지 번호 (서답형은 객관식 다음 번호로 이어진다)
  label: string;        // 화면 표시용 번호 ("12", "서답 1")
  kind: KindKey;
  points: number;
};

/** 코드에 들어 있는 기본 형식. DB 테이블이 없거나 비어 있어도 출제할 수 있게 한다. */
export const BUILTIN_FORMATS: ExamFormat[] = [
  {
    id: 'builtin:sinsong-h1',
    schoolName: '신송고등학교',
    grade: 'H1',
    name: '2학기 중간 (2026-09 기출 기준)',
    onePassagePerQuestion: true,
    builtin: true,
    note: '기출 분석: docs/exam-analysis/SINSONG_H1_2026_2MID.md',
    rows: [
      { kind: 'title', count: 1, points: 3.0 },
      { kind: 'title', count: 1, points: 3.1 },
      { kind: 'topic', count: 2, points: 3.2 },
      { kind: 'negative_fact', count: 1, points: 3.3 },
      { kind: 'negative_fact', count: 1, points: 3.0 },
      { kind: 'grammar', count: 2, points: 3.5 },
      { kind: 'blank', count: 4, points: 3.4 },
      { kind: 'vocab', count: 2, points: 3.3 },
      { kind: 'ordering', count: 3, points: 3.3 },
      { kind: 'idiom', count: 1, points: 3.1 },
      { kind: 'irrelevant', count: 2, points: 3.1 },
      { kind: 'fact', count: 1, points: 3.2 },
      { kind: 'insertion', count: 2, points: 3.3 },
      { kind: 'summary', count: 2, points: 3.5 },
      { kind: 'first_letter', count: 1, points: 3 },
      { kind: 'rewrite', count: 1, points: 4 },
      { kind: 'cond1', count: 1, points: 5 },
      { kind: 'cond2', count: 1, points: 6 },
    ],
  },
];

const round1 = (n: number) => Math.round(n * 10) / 10;

/** DB jsonb → FormatRow[]. 알 수 없는 종류나 잘못된 숫자는 버린다. */
export function parseRows(raw: unknown): FormatRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const o = r as { kind?: unknown; count?: unknown; points?: unknown };
    const count = Math.floor(Number(o?.count));
    const points = Number(o?.points);
    if (!isKindKey(o?.kind) || !(count >= 1 && count <= 40) || !(points >= 0 && points <= 100)) return [];
    return [{ kind: o.kind, count, points: round1(points) }];
  });
}

export function formatTotals(rows: FormatRow[]) {
  const sum = (section: 'mc' | 'written', f: (r: FormatRow) => number) =>
    round1(rows.filter((r) => kindSpec(r.kind).section === section).reduce((s, r) => s + f(r), 0));
  const mcCount = sum('mc', (r) => r.count);
  const writtenCount = sum('written', (r) => r.count);
  const mcPoints = sum('mc', (r) => r.count * r.points);
  const writtenPoints = sum('written', (r) => r.count * r.points);
  return { mcCount, writtenCount, mcPoints, writtenPoints, totalPoints: round1(mcPoints + writtenPoints) };
}

/** 저장 전 확인. 막을 문제(errors)와 알려 줄 점(warnings)을 나눈다. */
export function checkFormat(f: Pick<ExamFormat, 'schoolName' | 'name' | 'rows'>) {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!f.schoolName.trim()) errors.push('학교 이름을 입력하세요.');
  if (!f.name.trim()) errors.push('형식 이름을 입력하세요.');
  if (f.rows.length === 0) errors.push('문항을 하나 이상 넣으세요.');
  const t = formatTotals(f.rows);
  if (t.mcCount + t.writtenCount > 60) errors.push('문항이 60개를 넘습니다.');
  if (t.totalPoints !== 100) warnings.push(`총점이 ${t.totalPoints}점입니다 (100점이 아님).`);
  return { errors, warnings };
}

/**
 * 형식을 문항 번호 순서로 펼친다. 객관식을 먼저(형식에 적은 순서대로), 서답형은 그 뒤에 이어 붙인다.
 * 번호는 1부터 이어지고, 서답형 표시는 "서답 1"부터 다시 센다.
 */
export function expandSlots(rows: FormatRow[]): Slot[] {
  const out: Slot[] = [];
  let written = 0;
  for (const section of ['mc', 'written'] as const) {
    for (const r of rows) {
      if (kindSpec(r.kind).section !== section) continue;
      for (let i = 0; i < r.count; i++) {
        const number = out.length + 1;
        out.push({
          number,
          label: section === 'mc' ? String(number) : `서답 ${++written}`,
          kind: r.kind,
          points: r.points,
        });
      }
    }
  }
  return out;
}
