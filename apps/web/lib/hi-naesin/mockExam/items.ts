// lib/hi-naesin/mockExam/items.ts
// 모의고사 문항(초안) 모델과 변환 (순수 함수).
// 변형문제·서술형 풀의 행 → MockItem → 저장용 ExamQuestion(generated_exams.questions).

import type { ExamQuestion } from '@/app/protected/teacher/exam-generator/_actions/generate';
import { hideStart, shuffledBank } from '../writingTargets';
import type { ExamPayload } from '../examWriting';
import { kindSpec, type KindKey } from './catalog';

export const CIRCLED = ['①', '②', '③', '④', '⑤'];

export type MockOption = { text: string; note?: string };

export type MockItem = {
  number: number;
  label: string;
  kind: KindKey;
  points: number;
  passageId: string;
  /** 어디서 온 문항인가. 같은 풀 문항을 한 시험에 두 번 쓰지 않으려고 id 를 남긴다. */
  source: { table: 'variant' | 'writing' | 'made'; id?: string };
  stem: string;
  /** 학생이 보는 지문. 밑줄은 ⟦번호|텍스트⟧ (번호 0 = 번호 없는 밑줄) */
  body: string;
  /** 발문 아래 덧붙는 것: 주어진 문장, <보기>, <조건> */
  given?: string;
  options: MockOption[] | null; // 서답형은 null
  correct: number | null;       // 0-based
  /** 보기 순서를 바꿔도 되는가 (밑줄 번호형은 지문과 묶여 있어 못 바꾼다) */
  movable: boolean;
  answerText?: string;          // 서답형 모범 답
  explanation: string;
  /** 감수 수정안을 적용해 풀 문항과 내용이 달라졌는가 */
  edited?: boolean;
};

// ── 변형문제 → MockItem ───────────────────────────────────
export type VariantRow = {
  id: string;
  question_type: string;
  payload: Record<string, unknown> | null;
  explanation: string | null;
  choices: Array<{ order_index: number; text: string; is_correct: boolean }>;
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function variantBody(type: string, p: Record<string, unknown>): string | null {
  switch (type) {
    case 'grammar_error':
    case 'awkward_word':
    case 'awkward_sentence':
    case 'pronoun_reference':
    case 'blank_sentence':
    case 'blank_word':
      return str(p.markedPassage) || null;
    case 'idiom_meaning':
      // 밑줄 하나는 번호 없이
      return str(p.markedPassage).replace(/⟦1\|/g, '⟦0|') || null;
    case 'irrelevant_sentence':
      return str(p.numberedPassage) || null;
    case 'summary_fill': {
      const passage = str(p.passage);
      const summary = str(p.summaryTemplate);
      return passage && summary ? `${passage}\n\n↓\n\n${summary}` : null;
    }
    case 'text_ordering': {
      const fixed = str((p.fixedSegment as { text?: unknown } | undefined)?.text);
      const segs = Array.isArray(p.segments) ? (p.segments as Array<{ id?: unknown; text?: unknown }>) : [];
      if (!fixed || segs.length !== 3) return null;
      const parts = [...segs].sort((a, b) => str(a.id).localeCompare(str(b.id))).map((s) => `(${str(s.id)}) ${str(s.text)}`);
      return [fixed, ...parts].join('\n\n');
    }
    default:
      return str(p.passage) || null;
  }
}

const STEM_OVERRIDE: Record<string, string> = {
  awkward_sentence: '다음 글의 밑줄 친 문장 중, 글의 흐름상 어색한 것은?',
};

export function itemFromVariant(
  row: VariantRow,
  slot: { number: number; label: string; kind: KindKey; points: number; passageId: string },
): MockItem | null {
  if (row.question_type === 'text_ordering' && row.choices.length === 0) {
    const fixed = orderingWithChoices(row);
    if (!fixed) return null;
    row = fixed;
  }
  const p = row.payload ?? {};
  const body = variantBody(row.question_type, p);
  const choices = [...row.choices].sort((a, b) => a.order_index - b.order_index);
  const correct = choices.findIndex((c) => c.is_correct);
  if (!body || choices.length !== 5 || correct < 0) return null;
  const notes = Array.isArray(p.choiceNotes) ? (p.choiceNotes as unknown[]).map(str) : [];
  const markOnly = choices.every((c) => CIRCLED.includes(c.text.trim()));
  return {
    ...slot,
    source: { table: 'variant', id: row.id },
    stem: STEM_OVERRIDE[row.question_type] ?? kindSpec(slot.kind).stem,
    body,
    options: choices.map((c, i) => ({ text: markOnly ? '' : c.text, note: notes[i] || undefined })),
    correct,
    movable: !markOnly && row.question_type !== 'irrelevant_sentence',
    explanation: row.explanation ?? '',
  };
}

const PERMS = [['A', 'B', 'C'], ['A', 'C', 'B'], ['B', 'A', 'C'], ['B', 'C', 'A'], ['C', 'A', 'B'], ['C', 'B', 'A']];

/**
 * 기본 드릴이 만든 순서 문제(드래그용)는 보기가 없고 단락이 원래 순서대로 A·B·C 로 붙어 있다.
 * 라벨을 다시 섞고 5지선다 보기를 만든다. 정답 위치는 나중에 balanceAnswers 가 맞춘다.
 */
export function orderingWithChoices(row: VariantRow): VariantRow | null {
  const p = row.payload ?? {};
  const segs = Array.isArray(p.segments) ? (p.segments as Array<{ id?: unknown; text?: unknown }>) : [];
  const order = Array.isArray(p.correctOrder) ? (p.correctOrder as unknown[]).map(str) : [];
  const fixed = str((p.fixedSegment as { text?: unknown } | undefined)?.text);
  const parts = order.map((id) => str(segs.find((s) => str(s.id) === id)?.text));
  if (!fixed || parts.length !== 3 || parts.some((t) => !t)) return null;

  let h = 0;
  for (const c of row.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const labels = PERMS.slice(1)[h % 5]; // 원래 순서의 단락에 붙일 라벨 (A-B-C 가 정답이 되지 않게)
  const segments = ['A', 'B', 'C'].map((l) => ({ id: l, text: parts[labels.indexOf(l)] }));
  const text = (perm: string[]) => perm.map((l) => `(${l})`).join(' - ');
  const wrong = PERMS.filter((x) => x.join() !== labels.join()).filter((_, i) => i !== h % 5).slice(0, 4);
  return {
    ...row,
    payload: { ...p, fixedSegment: { text: fixed }, segments, correctOrder: labels },
    choices: [labels, ...wrong].map((perm, i) => ({ order_index: i + 1, text: text(perm), is_correct: i === 0 })),
  };
}

// ── 시험형 서술형 → MockItem ──────────────────────────────
export type WritingRow = {
  id: string;
  kind: string;
  sentence_en: string;
  translation_ko: string;
  reason: string | null;
  payload: { exam?: ExamPayload } | null;
};

export const blankCount = (row: Pick<WritingRow, "payload">) => row.payload?.exam?.blanks?.length ?? 0;

const LINE = '________________';

export function itemFromWriting(
  row: WritingRow,
  slot: { number: number; label: string; kind: KindKey; points: number; passageId: string },
): MockItem | null {
  const exam = row.payload?.exam;
  if (!exam?.blanks?.length || !exam.context) return null;
  const base = {
    ...slot,
    source: { table: 'writing' as const, id: row.id },
    stem: kindSpec(slot.kind).stem,
    options: null,
    correct: null,
    movable: false,
  };

  if (row.kind === 'rewrite') {
    const b = exam.blanks[0];
    const bank = shuffledBank(hideStart(b.given), `${row.id}A`);
    return {
      ...base,
      body: exam.context,
      given: `<보기>  ${bank.join(' / ')}`,
      answerText: b.answer,
      explanation: [row.translation_ko, row.reason].filter(Boolean).join('\n'),
    };
  }

  if (row.kind === 'cond') {
    const frame = exam.blanks.reduce((s, b) => s.replace(`{${b.label}}`, `(${b.label}) ${LINE}`), exam.frame);
    const two = exam.blanks.length > 1;
    const conditions = [
      ...exam.blanks.map((b) => `· ${two ? `(${b.label})는 ` : ''}${b.wordCount}단어로 쓸 것`),
      '· 주어진 단어를 모두 사용하되, 필요하면 어형을 바꾸거나 접두어를 붙일 것',
      ...exam.blanks.map((b) => `${two ? `(${b.label}) ` : ''}제시어: ${b.given.join(', ')}`),
    ];
    const full = exam.blanks.reduce((s, b) => s.replace(`{${b.label}}`, b.answer), exam.frame);
    return {
      ...base,
      body: `${exam.context}\n\n[요약문]\n${frame}`,
      given: `<조건>\n${conditions.join('\n')}`,
      answerText: exam.blanks.map((b) => (two ? `(${b.label}) ${b.answer}` : b.answer)).join('  /  '),
      explanation: [full, row.translation_ko, row.reason].filter(Boolean).join('\n'),
    };
  }
  return null;
}

// ── 정답 위치 고르게 ──────────────────────────────────────
/** 위치를 바꿀 수 있는 객관식만 정답 위치를 옮겨 ①~⑤가 고르게 나오도록 한다. */
export function balanceAnswers(items: MockItem[], seed = 0): MockItem[] {
  const counts = [0, 0, 0, 0, 0];
  for (const it of items) if (it.options && it.correct != null && !it.movable) counts[it.correct] += 1;
  let s = seed + 17;
  const rand = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 0x100000000);

  return items.map((it) => {
    if (!it.options || it.correct == null || !it.movable) return it;
    const min = Math.min(...counts);
    const spots = counts.flatMap((c, i) => (c === min ? [i] : []));
    const target = spots[Math.floor(rand() * spots.length)];
    counts[target] += 1;
    if (target === it.correct) return it;
    const others = it.options.filter((_, i) => i !== it.correct);
    const options = [...others];
    options.splice(target, 0, it.options[it.correct]);
    return { ...it, options, correct: target };
  });
}

export function answerDistribution(items: MockItem[]): number[] {
  const counts = [0, 0, 0, 0, 0];
  for (const it of items) if (it.options && it.correct != null) counts[it.correct] += 1;
  return counts;
}

// ── 저장용 ExamQuestion ──────────────────────────────────
export function toExamQuestion(it: MockItem): ExamQuestion {
  const spec = kindSpec(it.kind);
  const written = spec.section === 'written';
  const prefix = written ? `[${it.label}] ` : '';
  const question = `${prefix}${it.stem} [${it.points}점]${it.given ? `\n\n${it.given}` : ''}`;
  const notes = (it.options ?? [])
    .map((o, i) => (o.note ? `${CIRCLED[i]} ${o.note}` : ''))
    .filter(Boolean);
  return {
    number: it.number,
    type: written ? '서술형' : spec.label,
    question,
    passageText: it.body,
    options: it.options ? it.options.map((o, i) => (o.text ? `${CIRCLED[i]} ${o.text}` : CIRCLED[i])) : undefined,
    answer: written ? it.answerText ?? '' : CIRCLED[it.correct ?? 0],
    explanation: [it.explanation, ...notes].filter(Boolean).join('\n'),
    points: it.points,
  };
}
