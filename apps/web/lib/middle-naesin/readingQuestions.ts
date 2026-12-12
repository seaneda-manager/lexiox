// More Reading 지문별 문제(5지선다 / 서술형).
// 출제는 하이내신 변형문제 출제기(lib/hi-naesin/variant-generator, exam-writing-generator)를 그대로 쓰고,
// 결과는 지문(more_reading 콘텐츠)의 extra_data.readingQuestions 에 저장한다(스키마 변경 없음).
// 관리자가 검수 후 '확정'해야 학생에게 보인다.
import type { GeneratedVariant } from '../hi-naesin/variant-generator';
import type { ExamDraft } from '../hi-naesin/examWriting';
import { shuffledBank } from '../hi-naesin/writingTargets';

export type ReadingQuestionStatus = 'draft' | 'final';

/** 5지선다 출제 유형(출제기 유형 + 코드로 만드는 순서 배열) */
export const READING_MCQ_TYPES = [
  { id: 'grammar_error', label: '문법 (틀린 어법 찾기)' },
  { id: 'awkward_word', label: '문맥상 어색한 단어' },
  { id: 'awkward_sentence', label: '어색한 문장' },
  { id: 'blank_sentence', label: '빈칸 추론' },
  { id: 'text_ordering', label: '글의 순서' },
  { id: 'topic_ko', label: '주제' },
  { id: 'summary_fill', label: '요약문 빈칸' },
  { id: 'pronoun_reference', label: '지칭 대상' },
  { id: 'idiom_meaning', label: '표현의 의미' },
  { id: 'mood_change', label: '분위기·심경 변화' },
  { id: 'fact', label: '내용 일치' },
  { id: 'negative_fact', label: '내용 불일치' },
] as const;
export type ReadingMcqTypeId = (typeof READING_MCQ_TYPES)[number]['id'];

export const READING_STEMS: Record<string, string> = {
  grammar_error: '다음 글의 밑줄 친 부분 중, 어법상 틀린 것을 고르시오.',
  awkward_word: '다음 글의 밑줄 친 부분 중, 문맥상 낱말의 쓰임이 적절하지 않은 것을 고르시오.',
  awkward_sentence: '다음 글의 밑줄 친 문장 중, 전체 흐름과 어울리지 않는 것을 고르시오.',
  pronoun_reference: '밑줄 친 대명사 중, 가리키는 대상이 나머지와 다른 것을 고르시오.',
  idiom_meaning: '밑줄 친 표현이 이 글에서 의미하는 바로 가장 적절한 것을 고르시오.',
  summary_fill: '다음 글의 내용을 한 문장으로 요약하고자 한다. 빈칸 (A), (B)에 들어갈 말로 가장 적절한 것을 고르시오.',
  topic_ko: '다음 글의 주제로 가장 적절한 것을 고르시오.',
  blank_sentence: '다음 빈칸에 들어갈 말로 가장 적절한 것을 고르시오.',
  mood_change: '다음 글에 나타난 분위기(심경)의 변화로 가장 적절한 것을 고르시오.',
  fact: '다음 글의 내용과 일치하는 것을 고르시오.',
  negative_fact: '다음 글의 내용과 일치하지 않는 것을 고르시오.',
  text_ordering: '주어진 글 다음에 이어질 글의 순서로 가장 적절한 것을 고르시오.',
  essay_rewrite: '다음 글의 빈칸에 들어갈 문장을 주어진 어구를 바르게 배열하여 쓰시오.',
  essay_cond: '주어진 단어를 활용하여 글의 내용을 요약하는 문장을 완성하시오.',
};

export type McqView = {
  markedPassage?: string;
  passage?: string;
  summaryTemplate?: string;
  fixedSegment?: { text: string };
  segments?: Array<{ id: string; text: string }>;
};

type Base = { id: string; type: string; label: string; stem: string; explanation: string };

export type McqQuestion = Base & {
  kind: 'mcq';
  view: McqView;
  choices: string[];
  answerIndex: number; // 0부터
  choiceNotes?: string[];
  reason?: { options: string[]; correct: number };
};

export type EssayQuestion = Base & {
  kind: 'essay';
  essayKind: 'rewrite' | 'cond';
  context: string; // 지문(rewrite 는 대상 문장이 빈칸)
  frame: string; // {A} {B} 를 포함한 문장
  blanks: Array<{ label: string; given: string[]; bank: string[]; answer: string }>;
  sentenceEn: string;
  translationKo: string;
};

export type ReadingQuestion = McqQuestion | EssayQuestion;

export type ReadingQuestionSet = {
  status: ReadingQuestionStatus;
  generatedAt: string;
  items: ReadingQuestion[];
};

const typeLabel = (t: string) => READING_MCQ_TYPES.find((x) => x.id === t)?.label ?? t;
const newId = () => Math.random().toString(36).slice(2, 10);

export function mcqFromVariant(g: GeneratedVariant): McqQuestion | null {
  const answerIndex = g.choices.findIndex((c) => c.isCorrect);
  if (answerIndex < 0) return null;
  const p = g.payload as Record<string, unknown>;
  const reason = p.reason as { options?: string[]; correct?: number } | undefined;
  const notes = p.choiceNotes;
  return {
    id: newId(),
    kind: 'mcq',
    type: g.questionType,
    label: typeLabel(g.questionType),
    stem: READING_STEMS[g.questionType] ?? '다음 문제를 푸시오.',
    explanation: g.explanation ?? '',
    view: {
      markedPassage: typeof p.markedPassage === 'string' ? p.markedPassage : undefined,
      passage: typeof p.passage === 'string' ? p.passage : undefined,
      summaryTemplate: typeof p.summaryTemplate === 'string' ? p.summaryTemplate : undefined,
      fixedSegment: p.fixedSegment as McqView['fixedSegment'],
      segments: p.segments as McqView['segments'],
    },
    choices: g.choices.map((c) => c.text),
    answerIndex,
    choiceNotes: Array.isArray(notes) && notes.length === g.choices.length ? (notes as string[]) : undefined,
    reason:
      Array.isArray(reason?.options) && typeof reason?.correct === 'number'
        ? { options: reason!.options!, correct: reason!.correct! }
        : undefined,
  };
}

export function essayFromDraft(d: ExamDraft): EssayQuestion {
  const id = newId();
  return {
    id,
    kind: 'essay',
    essayKind: d.kind,
    type: `essay_${d.kind}`,
    label: d.kind === 'rewrite' ? '서술형 · 어구 배열' : '서술형 · 조건 영작',
    stem: READING_STEMS[`essay_${d.kind}`],
    explanation: d.reason,
    context: d.exam.context,
    frame: d.exam.frame,
    blanks: d.exam.blanks.map((b) => ({
      label: b.label,
      given: b.given,
      // 어구 배열은 섞어서 보여 준다(정답 순서 노출 방지). 조건 영작은 제시어 그대로.
      bank: d.kind === 'rewrite' ? shuffledBank(b.given, `${id}${b.label}`) : b.given,
      answer: b.answer,
    })),
    sentenceEn: d.sentenceEn,
    translationKo: d.translationKo,
  };
}

/** 저장된 extra_data 에서 문제 세트를 읽는다(형식이 이상하면 null). */
export function readQuestionSet(extra: unknown): ReadingQuestionSet | null {
  const q = (extra as { readingQuestions?: Partial<ReadingQuestionSet> } | null)?.readingQuestions;
  if (!q || !Array.isArray(q.items)) return null;
  return {
    status: q.status === 'final' ? 'final' : 'draft',
    generatedAt: q.generatedAt ?? '',
    items: q.items as ReadingQuestion[],
  };
}
