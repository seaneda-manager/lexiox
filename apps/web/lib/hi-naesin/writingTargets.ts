// lib/hi-naesin/writingTargets.ts
// 서술형 예상 문장: 타입, AI 출력 검증, 보기 섞기, 영작 비교 (순수 함수)

export type WritingKind = 'original' | 'summary';

export type WritingPart = {
  en: string;
  options: string[]; // 부분 해설 보기
  correct: number;   // options 의 정답 index
};

/** 청크 한 조각: 영어 어구 + 그 어구를 만들 때 학생에게 보여 줄 한글 뜻 */
export type WritingChunk = { en: string; ko: string };

export type WritingTargetPayload = {
  parts: WritingPart[];
  bank: string[]; // 영작용 어구 (정답 순서)
  inflections?: Inflection[]; // 난이도 '상'에서 원형으로 바꿔 줄 단어
  // 5단계 연습용(있으면 해석 → 청크 배열 → 청크 빌딩 → 배열 논리 설명 → 전체 문장 building 흐름을 쓴다)
  chunks?: WritingChunk[]; // bank 와 같은 어구·같은 순서
  orderNote?: string;      // 왜 이 순서로 배열되는지 (한국어 설명)
};

export type Inflection = { word: string; base: string };

export const LEVELS = ['easy', 'mid', 'hard'] as const;
export type WritingLevel = (typeof LEVELS)[number];

export const LEVEL_INFO: Record<WritingLevel, { label: string; guide: string }> = {
  easy: { label: '하', guide: '생각 단위 어구를 순서에 맞게 배열해 문장을 완성하세요.' },
  mid:  { label: '중', guide: '주어진 단어를 모두 사용해 문장을 완성하세요. 어형은 바꾸지 않습니다.' },
  hard: { label: '상', guide: '주어진 단어를 모두 사용해 문장을 완성하세요. 필요한 단어는 어형을 바꿔야 합니다.' },
};

export type WritingTargetDraft = {
  kind: WritingKind;
  sentenceEn: string;
  translationKo: string;
  tags: string[];
  reason: string;
  payload: WritingTargetPayload;
};

export const PASS_SCORE = 70;

/** 대소문자·구두점·공백 차이를 무시한 비교용 문자열 */
export function normalizeSentence(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** 조각들을 순서대로 이으면 원래 문장이 되는가 */
export function coversSentence(pieces: string[], sentence: string): boolean {
  return pieces.every((p) => normalizeSentence(p).length > 0)
    && normalizeSentence(pieces.join(' ')) === normalizeSentence(sentence);
}

/** 문자열 seed 로 결정적 셔플 (새로고침해도 순서가 같다) */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let s = 0;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = (s >>> 16) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 학생에게 보여줄 어구: 섞되 정답 순서 그대로는 나오지 않게 */
export function shuffledBank(bank: string[], seed: string): string[] {
  const out = seededShuffle(bank, seed);
  return out.join('\u0000') === bank.join('\u0000') && out.length > 1 ? [...out.slice(1), out[0]] : out;
}

const WORD = /\$?[A-Za-z0-9]+(?:[’'.,-][A-Za-z0-9]+)*%?/g;

// 문장 첫 글자의 대문자가 위치 힌트가 되지 않도록 소문자로 바꿀 단어 (고유명사는 건드리지 않는다)
const COMMON_STARTERS = new Set(('a an the this that these those it its he she they we you his her their our my in on at by for from with without '
  + 'as if when while because although though since after before once however therefore thus but and or so yet not no all some many most each every '
  + 'one such what which who how why where there here to of during through despite instead rather even only also moreover furthermore similarly '
  + 'consequently unfortunately sometimes usually').split(' '));

export function sentenceWords(sentence: string): string[] {
  const words: string[] = sentence.match(WORD) ?? [];
  if (words.length && COMMON_STARTERS.has(words[0].toLowerCase())) words[0] = words[0].toLowerCase();
  return words;
}

const wordKey = (w: string) => w.toLowerCase().replace(/’/g, "'");

/** 문장에 필요한데 답안에 없는(또는 어형이 다른) 단어. 개수까지 센다. */
export function missingWords(answer: string, sentence: string): string[] {
  const have = new Map<string, number>();
  for (const w of sentenceWords(answer)) have.set(wordKey(w), (have.get(wordKey(w)) ?? 0) + 1);
  return sentenceWords(sentence).filter((w) => {
    const n = have.get(wordKey(w)) ?? 0;
    if (n === 0) return true;
    have.set(wordKey(w), n - 1);
    return false;
  });
}

/** 첫 어구의 대문자가 "여기가 문장 시작"이라는 힌트가 되지 않게 한다 (고유명사일 수 있으면 둔다) */
export function hideStart(chunks: string[]): string[] {
  const [first, ...rest] = chunks;
  const word = first?.match(/^[A-Za-z]+/)?.[0] ?? '';
  const safe = COMMON_STARTERS.has(word.toLowerCase()) || /^[A-Z][a-z]+(ing|ly)$/.test(word);
  return safe ? [first[0].toLowerCase() + first.slice(1), ...rest] : chunks;
}

/** 난이도별 제시어(섞은 상태). '상'은 원형 정보가 없으면 만들 수 없다(null). */
export function levelBank(
  payload: WritingTargetPayload,
  sentence: string,
  level: WritingLevel,
  seed: string,
): string[] | null {
  if (level === 'easy') return shuffledBank(hideStart(payload.bank), seed);
  const words = sentenceWords(sentence);
  if (level === 'mid') return shuffledBank(words, `${seed}:mid`);
  if (!payload.inflections?.length) return null;
  const bases = new Map(payload.inflections.map((i) => [wordKey(i.word), i.base]));
  return shuffledBank(words.map((w) => bases.get(wordKey(w)) ?? w), `${seed}:hard`);
}

function toInflections(raw: unknown, sentence: string): Inflection[] {
  if (!Array.isArray(raw)) return [];
  const words = new Set(sentenceWords(sentence).map(wordKey));
  const out = new Map<string, Inflection>();
  for (const r of raw as Array<{ word?: unknown; base?: unknown }>) {
    const word = str(r?.word);
    const base = str(r?.base);
    if (!word || !base || /\s/.test(base) || !words.has(wordKey(word)) || wordKey(word) === wordKey(base)) continue;
    out.set(wordKey(word), { word, base });
  }
  return [...out.values()];
}

/** 정답 보기가 오답보다 눈에 띄게 긴 부분의 비율 (길이만 보고 맞히는 것 방지) */
export function lengthBias(parts: WritingPart[]): number {
  if (parts.length === 0) return 0;
  const biased = parts.filter((p) => p.options.every((o, i) => i === p.correct || p.options[p.correct].length > o.length * 1.05));
  return biased.length / parts.length;
}

/** 생성 결과의 벌점. 0 이면 바로 채택한다. */
export function draftPenalty(drafts: WritingTargetDraft[]): number {
  if (drafts.length === 0) return 1000;
  const noOriginal = drafts.some((d) => d.kind === 'original') ? 0 : 100;
  const tooLong = drafts.filter((d) => d.kind === 'original' && d.sentenceEn.split(/\s+/).length > 35).length * 5;
  const noHard = drafts.filter((d) => !d.payload.inflections?.length).length * 20;
  const noChunks = drafts.filter((d) => !d.payload.chunks).length * 10;
  const bias = lengthBias(drafts.flatMap((d) => d.payload.parts));
  return noOriginal + tooLong + noHard + noChunks + (bias > 0.4 ? Math.round(bias * 20) : 0);
}

type RawPart = { en?: unknown; options?: unknown };
type RawTarget = {
  kind?: unknown; sentenceIndex?: unknown; sentence?: unknown; translationKo?: unknown;
  tags?: unknown; reason?: unknown; parts?: unknown; bank?: unknown; inflections?: unknown;
  chunkKo?: unknown; orderNote?: unknown;
};

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** 청크별 한글 뜻과 배열 설명을 검증한다. 둘 다 온전해야 5단계 연습에 쓴다(아니면 빈 객체). */
export function toChunkInfo(bank: string[], rawKo: unknown, rawNote: unknown): { chunks?: WritingChunk[]; orderNote?: string } {
  const ko = Array.isArray(rawKo) ? rawKo.map(str) : [];
  const note = str(rawNote);
  if (ko.length !== bank.length || ko.some((k) => !k) || note.length < 10) return {};
  return { chunks: bank.map((en, i) => ({ en, ko: ko[i] })), orderNote: note };
}

/**
 * AI 출력 1건 검증. 원문 문장은 index 로만 받는다(AI 가 문장을 바꾸지 못하게).
 * options 의 첫 번째가 정답이며, 여기서 위치를 섞는다.
 */
export function toDraft(raw: RawTarget, sentences: string[]): WritingTargetDraft | null {
  const kind: WritingKind = raw.kind === 'summary' ? 'summary' : 'original';
  const sentenceEn = kind === 'summary'
    ? str(raw.sentence)
    : (typeof raw.sentenceIndex === 'number' ? (sentences[raw.sentenceIndex] ?? '').trim() : '');
  const translationKo = str(raw.translationKo);
  if (!sentenceEn || !translationKo) return null;

  if (!Array.isArray(raw.parts) || raw.parts.length < 2 || raw.parts.length > 6) return null;
  const parts: WritingPart[] = [];
  for (const [i, p] of (raw.parts as RawPart[]).entries()) {
    const en = str(p?.en);
    const options = Array.isArray(p?.options) ? p.options.map(str).filter(Boolean) : [];
    if (!en || options.length !== 3 || new Set(options).size !== 3) return null;
    const mixed = seededShuffle(options, `${sentenceEn}#${i}`);
    parts.push({ en, options: mixed, correct: mixed.indexOf(options[0]) });
  }
  if (!coversSentence(parts.map((p) => p.en), sentenceEn)) return null;

  const bank = Array.isArray(raw.bank) ? raw.bank.map(str).filter(Boolean) : [];
  if (bank.length < 4 || !coversSentence(bank, sentenceEn)) return null;

  return {
    kind,
    sentenceEn,
    translationKo,
    tags: Array.isArray(raw.tags) ? raw.tags.map(str).filter(Boolean).slice(0, 4) : [],
    reason: str(raw.reason),
    payload: { parts, bank, inflections: toInflections(raw.inflections, sentenceEn), ...toChunkInfo(bank, raw.chunkKo, raw.orderNote) },
  };
}

export type AttemptSummary = {
  translation_score: number | null;
  part_answers: Array<number | null> | null;
  composition_score: number | null;
  passed_level?: WritingLevel | null;
  completed_at: string | null;
};

export type TargetStatus = 'new' | 'doing' | 'review' | 'done';

/** 끝낸 문장 중 하나라도 틀린 단계가 있으면 복습 대상 */
export function targetStatus(a: AttemptSummary | undefined, parts: WritingPart[], chunkFlow = false): TargetStatus {
  if (!a) return 'new';
  if (!a.completed_at) return 'doing';
  // 5단계(청크) 흐름은 부분 해설 선택이 없고, 해석 점수와 마지막 전체 문장 영작 점수로 본다
  const partWrong = !chunkFlow && parts.some((p, i) => a.part_answers?.[i] !== p.correct);
  const composed = !!a.passed_level || (a.composition_score ?? 0) >= PASS_SCORE;
  // 시험형 서답은 해석·부분 해설 단계가 없다
  const weak = ((parts.length > 0 || chunkFlow) && (a.translation_score ?? 0) < PASS_SCORE) || !composed;
  return partWrong || weak ? 'review' : 'done';
}
