// lib/hi-naesin/examWriting.ts
// 시험형 서답: 바꿔 쓴 문장 어구 배열(rewrite) / 제시어·단어 수 조건 요약 영작(cond)
// AI 출력 검증과 답안의 조건 검사 (순수 함수)

import { hideStart, missingWords, normalizeSentence, seededShuffle, sentenceWords, shuffledBank } from './writingTargets';

export type ExamKind = 'rewrite' | 'cond';
export const isExamKind = (kind: string): kind is ExamKind => kind === 'rewrite' || kind === 'cond';

export type ExamBlank = {
  label: 'A' | 'B';
  answer: string;
  given: string[];   // 제시어 (rewrite: 섞기 전 정답 순서의 어구)
  wordCount: number; // 서버가 정답에서 센다
};

export type ExamPayload = {
  context: string;  // 학생에게 보여줄 지문 (rewrite 는 대상 문장이 빈칸)
  frame: string;    // 빈칸 {A} {B} 를 포함한 문장
  blanks: ExamBlank[];
};

export type ExamDraft = {
  kind: ExamKind;
  sentenceEn: string;    // 빈칸을 채운 완성 문장
  translationKo: string; // 채점 기준이 되는 완성 문장의 뜻
  reason: string;
  exam: ExamPayload;
};

const BLANK = '________';
// 기능어: 최대 2개까지는 제시어 없이 학생이 채우고(실제 시험의 "to"), 나머지는 제시어에 더해 준다
const FILLERS = new Set(('a an the to of in on at for from with by as and or that it its be is are was were been being '
  + 'has have had can could will would may might should').split(' '));
const OMITTED_MAX = 2;
const PREFIX = /^(in|un|im|il|ir|dis|non|mis)/;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const low = (w: string) => w.toLowerCase().replace(/’/g, "'");

/** 어형 변화·접두어·파생을 허용하는 느슨한 대응 (generate → generating, effective → ineffective) */
export function derivedFrom(word: string, base: string): boolean {
  const w = low(word);
  const b = low(base);
  if (w === b) return true;
  if (b.length <= 3) return w.startsWith(b) && w.length <= b.length + 4;
  if (w.includes(b)) return true;
  return [w, w.replace(PREFIX, '')].some((x) => {
    let n = 0;
    while (n < x.length && x[n] === b[n]) n += 1;
    return n >= Math.max(4, Math.ceil(Math.min(x.length, b.length) * 0.65));
  });
}

/** 제시어를 하나씩 답의 단어에 대응시킨다. 못 쓴 제시어와 남은 답 단어를 돌려준다. */
export function matchGiven(answer: string, given: string[]) {
  const rest = sentenceWords(answer);
  const unused: string[] = [];
  const tokens = given.flatMap((g) => sentenceWords(g));
  // 똑같은 단어를 먼저 짝지어야 파생형 대응이 빼앗지 않는다
  const pending = tokens.filter((t) => {
    const i = rest.findIndex((w) => low(w) === low(t));
    if (i < 0) return true;
    rest.splice(i, 1);
    return false;
  });
  for (const t of pending) {
    const i = rest.findIndex((w) => derivedFrom(w, t));
    if (i < 0) unused.push(t);
    else rest.splice(i, 1);
  }
  return { unused, extra: rest };
}

type RawBlank = { answer?: unknown; given?: unknown };
type RawExam = {
  kind?: unknown; sourceIndex?: unknown; frame?: unknown; blanks?: unknown;
  translationKo?: unknown; reason?: unknown;
};

export function toExamDraft(raw: RawExam, passage: string, sentences: string[]): ExamDraft | null {
  const kind = raw.kind === 'rewrite' || raw.kind === 'cond' ? raw.kind : null;
  const translationKo = str(raw.translationKo);
  if (!kind || !translationKo || !Array.isArray(raw.blanks)) return null;
  const rawBlanks = raw.blanks as RawBlank[];

  if (kind === 'rewrite') {
    const source = typeof raw.sourceIndex === 'number' ? (sentences[raw.sourceIndex] ?? '').trim() : '';
    if (!source || !passage.includes(source) || rawBlanks.length !== 1) return null;
    const answer = str(rawBlanks[0]?.answer);
    const chunks = strings(rawBlanks[0]?.given);
    const count = sentenceWords(answer).length;
    if (count < 8 || count > 24) return null;
    if (normalizeSentence(answer) === normalizeSentence(source)) return null; // 바꿔 쓰지 않음
    if (chunks.length < 6 || chunks.length > 14) return null;
    if (normalizeSentence(chunks.join(' ')) !== normalizeSentence(answer)) return null;
    return {
      kind, sentenceEn: answer, translationKo, reason: str(raw.reason),
      exam: {
        context: passage.replace(source, BLANK),
        frame: '{A}',
        blanks: [{ label: 'A', answer, given: chunks, wordCount: count }],
      },
    };
  }

  const frame = str(raw.frame);
  if (rawBlanks.length < 1 || rawBlanks.length > 2) return null;
  if (/[가-힣]/.test(frame)) return null; // 요약문은 영어여야 한다
  const blanks: ExamBlank[] = [];
  for (const [i, b] of rawBlanks.entries()) {
    const label = i === 0 ? 'A' : 'B';
    const answer = str(b?.answer).replace(/[.]+$/, '');
    const given = strings(b?.given);
    const count = sentenceWords(answer).length;
    if (!frame.includes(`{${label}}`) || count < 4 || count > 14 || given.length < 3) return null;
    const { unused, extra } = matchGiven(answer, given);
    if (unused.length > 0 || extra.some((w) => !FILLERS.has(low(w)))) return null;
    given.push(...extra.slice(OMITTED_MAX).map(low));
    // 제시어를 그대로 늘어놓은 것이 정답이면 문제가 되지 않는다
    if (normalizeSentence(given.join(' ')) === normalizeSentence(answer)) return null;
    blanks.push({ label, answer, given, wordCount: count });
  }
  if (blanks.length === 1 && frame.includes('{B}')) return null;
  const sentenceEn = blanks.reduce((s, b) => s.replace(`{${b.label}}`, b.answer), frame);
  return { kind, sentenceEn, translationKo, reason: str(raw.reason), exam: { context: passage, frame, blanks } };
}

/** 학생에게 내려보낼 형태 (정답 제외, 제시어는 섞는다) */
export function publicBlanks(kind: ExamKind, exam: ExamPayload, seed: string) {
  return exam.blanks.map((b) => ({
    label: b.label,
    wordCount: b.wordCount,
    given: kind === 'rewrite' ? shuffledBank(hideStart(b.given), `${seed}${b.label}`) : seededShuffle(b.given, `${seed}${b.label}`),
  }));
}

/** 조건 위반 목록. 비어 있으면 조건은 모두 지킨 것 (정답 단어는 알려주지 않는다) */
export function conditionProblems(kind: ExamKind, blank: ExamBlank, answer: string): string[] {
  const out: string[] = [];
  const label = kind === 'cond' ? `(${blank.label}) ` : '';
  const count = sentenceWords(answer).length;
  if (count !== blank.wordCount) out.push(`${label}단어 수 ${count}개 (조건 ${blank.wordCount}개)`);
  if (kind === 'rewrite') {
    const missing = missingWords(answer, blank.given.join(' '));
    if (missing.length) out.push(`${label}쓰지 않았거나 바꾼 제시어: ${missing.join(', ')}`);
  } else {
    const { unused } = matchGiven(answer, blank.given);
    if (unused.length) out.push(`${label}쓰지 않은 제시어: ${unused.join(', ')}`);
  }
  return out;
}

export function fillFrame(frame: string, answers: Array<{ label: string; text: string }>): string {
  return answers.reduce((s, a) => s.replace(`{${a.label}}`, a.text.replace(/[.]+$/, '')), frame);
}
