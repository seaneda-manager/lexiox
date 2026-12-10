// lib/hi-naesin/mockExam/catalog.ts
// 모의고사 형식에서 고를 수 있는 문항 종류. 각 종류가 어디서 문항을 가져오는지(변형문제 / 서술형 / 그 자리에서 생성)를 정한다.

import type { HiNaesinVariantType } from '@/models/hi-naesin/variant';

export type Section = 'mc' | 'written';

export type KindSpec = {
  label: string;
  section: Section;
  /** 이미 만들어 둔 변형문제에서 가져올 수 있는 유형 (앞쪽 우선) */
  variantTypes?: HiNaesinVariantType[];
  /** 이미 만들어 둔 시험형 서술형에서 가져올 수 있는 종류 */
  writing?: { kind: 'rewrite' | 'cond'; blanks: 1 | 2 };
  /** 풀에 없을 때 새로 만드는 방법 */
  make: 'variant' | 'ordering' | 'title' | 'insertion' | 'first_letter' | 'writing';
  /** 객관식 발문 / 서술형 지시문 */
  stem: string;
  /** 순서·삽입처럼 문장이 많아야 만들 수 있는 종류 */
  minSentences?: number;
};

export const KINDS = {
  title:         { label: '제목', section: 'mc', make: 'title', stem: '다음 글의 제목으로 가장 적절한 것은?' },
  topic:         { label: '주제', section: 'mc', variantTypes: ['topic_ko'], make: 'variant', stem: '다음 글의 주제로 가장 적절한 것은?' },
  negative_fact: { label: '내용 불일치', section: 'mc', variantTypes: ['negative_fact'], make: 'variant', stem: '다음 글의 내용과 일치하지 않는 것은?' },
  fact:          { label: '내용 일치', section: 'mc', variantTypes: ['fact'], make: 'variant', stem: '다음 글의 내용과 일치하는 것은?' },
  grammar:       { label: '어법', section: 'mc', variantTypes: ['grammar_error'], make: 'variant', stem: '다음 글의 밑줄 친 부분 중, 어법상 틀린 것은?' },
  blank:         { label: '빈칸', section: 'mc', variantTypes: ['blank_sentence', 'blank_word'], make: 'variant', stem: '다음 빈칸에 들어갈 말로 가장 적절한 것은?' },
  vocab:         { label: '어휘', section: 'mc', variantTypes: ['awkward_word'], make: 'variant', stem: '다음 글의 밑줄 친 부분 중, 문맥상 낱말의 쓰임이 적절하지 않은 것은?' },
  ordering:      { label: '순서', section: 'mc', variantTypes: ['text_ordering'], make: 'ordering', stem: '주어진 글 다음에 이어질 글의 순서로 가장 적절한 것은?', minSentences: 7 },
  idiom:         { label: '밑줄 의미', section: 'mc', variantTypes: ['idiom_meaning'], make: 'variant', stem: '밑줄 친 부분이 다음 글에서 의미하는 바로 가장 적절한 것은?' },
  irrelevant:    { label: '무관한 문장', section: 'mc', variantTypes: ['irrelevant_sentence', 'awkward_sentence'], make: 'variant', stem: '다음 글에서 전체 흐름과 관계 없는 문장은?' },
  insertion:     { label: '문장 삽입', section: 'mc', make: 'insertion', stem: '글의 흐름으로 보아, 주어진 문장이 들어가기에 가장 적절한 곳은?', minSentences: 6 },
  summary:       { label: '요약 (A)(B)', section: 'mc', variantTypes: ['summary_fill'], make: 'variant', stem: '다음 글의 내용을 한 문장으로 요약하고자 한다. 빈칸 (A), (B)에 들어갈 말로 가장 적절한 것은?' },
  pronoun:       { label: '지칭 대상', section: 'mc', variantTypes: ['pronoun_reference'], make: 'variant', stem: '밑줄 친 부분이 가리키는 대상이 나머지 넷과 다른 것은?' },
  mood:          { label: '분위기·심경 변화', section: 'mc', variantTypes: ['mood_change'], make: 'variant', stem: '다음 글에 드러난 분위기(심경)의 변화로 가장 적절한 것은?' },

  first_letter:  { label: '첫 철자 한 단어', section: 'written', make: 'first_letter', stem: '다음 글의 빈칸에 들어갈 말을 주어진 철자로 시작하여 한 단어로 쓰시오. (필요하면 어형을 바꿀 것)' },
  rewrite:       { label: '어구 재배열', section: 'written', writing: { kind: 'rewrite', blanks: 1 }, make: 'writing', stem: '다음 글의 빈칸에 들어갈 문장을 <보기>의 어구를 모두 한 번씩만 사용하여 배열하시오. (어형 변화 없음)' },
  cond1:         { label: '요약 조건영작', section: 'written', writing: { kind: 'cond', blanks: 1 }, make: 'writing', stem: '다음 글의 내용을 요약한 문장을 <조건>에 맞게 완성하시오.' },
  cond2:         { label: '요약 조건영작 (A)(B)', section: 'written', writing: { kind: 'cond', blanks: 2 }, make: 'writing', stem: '다음 글의 내용을 요약한 문장의 빈칸 (A), (B)를 <조건>에 맞게 완성하시오.' },
} as const satisfies Record<string, KindSpec>;

export type KindKey = keyof typeof KINDS;
export const KIND_KEYS = Object.keys(KINDS) as KindKey[];
export const isKindKey = (v: unknown): v is KindKey => typeof v === 'string' && v in KINDS;
export const kindSpec = (k: KindKey): KindSpec => KINDS[k];

/** 변형문제 유형 → 이 유형을 쓰는 모의고사 종류 */
export function kindsForVariant(t: string): KindKey[] {
  return KIND_KEYS.filter((k) => (kindSpec(k).variantTypes as readonly string[] | undefined)?.includes(t));
}
