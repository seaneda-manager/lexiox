// lib/hi-naesin/exam-writing-generator.ts
// 학교 기출의 서답 방식(바꿔 쓴 문장 배열 / 조건 요약 영작)으로 지문당 2문항을 만든다.

import Anthropic from '@anthropic-ai/sdk';
import { jsonrepair } from 'jsonrepair';
import { splitEnglish } from './sentence-splitter';
import { toExamDraft, type ExamDraft, type ExamKind } from './examWriting';

const MODEL = 'claude-sonnet-4-6';

export type ExamWritingWant = { kind: ExamKind; blanks?: 1 | 2 };

const REWRITE_RULES = `kind "rewrite" (reorder a REWRITTEN key sentence):
- Pick a key sentence from the numbered list ("sourceIndex"), preferably not the first one.
- Rewrite it with the same meaning but a different structure (e.g. passive -> gerund subject + active verb, clause -> phrase, 5형식) and some synonyms. 10-20 words. It must fit naturally where the original sentence was.
- The rewrite must be completely natural, grammatical English that a native writer would publish, with exactly the same meaning. Never force a transformation that produces an awkward or illogical sentence.
- blanks: exactly one {"answer": the rewritten sentence without final period, "given": 8-12 consecutive chunks of that answer in the correct order, mostly 1-2 words}.`;

function condRules(blanks?: 1 | 2): string {
  const frame = blanks === 1
    ? '- "frame": a one-sentence summary of the passage containing exactly ONE blank {A} (never {B}). The blank is the core of the summary (7-12 words). The frame outside the blank must help the student but not reveal the answer.'
    : blanks === 2
      ? '- "frame": a one-sentence summary of the passage containing exactly two blanks {A} and {B}. The frame outside the blanks must help the student but not reveal the answers.'
      : '- "frame": a one-sentence summary of the passage containing {A} (and optionally {B}) as blanks. The frame outside the blanks must help the student but not reveal the answers.';
  const len = blanks === 1 ? '7-12 words' : '5-11 words';
  return `kind "cond" (conditional summary writing):
${frame}
- The frame is an ENGLISH sentence (no Korean), and the completed sentence must be natural, grammatical English.
- blanks: for each blank {"answer": ${len}, "given": the words the student receives, in DICTIONARY form, as separate entries (phrasal items like "routine tasks" allowed)}.
- Students may change forms and add prefixes. At least two given words per blank must need a change: verb inflection, noun<->verb<->adjective derivation, or a negative prefix (effective -> ineffective, complicate -> complications).
- Every content word of an answer must come from "given". At most two function words (a, an, the, to, of, in, be, is, are, that, it) may be missing from "given".
- Do not use irregular forms that no longer resemble the base (e.g. take -> took).
- Each answer must have only one reasonable arrangement.`;
}

function buildPrompt(passage: string, sentences: string[], want?: ExamWritingWant): string {
  const head = 'You write 서술형 questions for a demanding Korean high school. The questions never ask students to reproduce a memorized sentence; they must transform it.';
  const tail = `Passage:
"""
${passage}
"""

Numbered sentences:
${sentences.map((s, i) => `[${i}] ${s}`).join('\n')}`;

  if (want) {
    // 한 종류만, 서로 다른 후보 2개 (검증을 하나라도 통과하게)
    const rules = want.kind === 'rewrite' ? REWRITE_RULES : condRules(want.blanks);
    const shape = want.kind === 'rewrite'
      ? '{"kind":"rewrite","sourceIndex":0,"blanks":[{"answer":"...","given":["...","..."]}],"translationKo":"...","reason":"..."}'
      : want.blanks === 1
        ? '{"kind":"cond","frame":"... {A} ...","blanks":[{"answer":"...","given":["..."]}],"translationKo":"...","reason":"..."}'
        : '{"kind":"cond","frame":"... {A} ... {B} ...","blanks":[{"answer":"...","given":["..."]},{"answer":"...","given":["..."]}],"translationKo":"...","reason":"..."}';
    return `${head}

Make exactly two DIFFERENT candidate items of this kind from the passage (different target sentences or different summaries).

${rules}

Each item needs "translationKo" (Korean meaning of the completed sentence) and "reason" (one Korean sentence: which transformation it trains).

${tail}

Output ONLY JSON:
{"items":[${shape},${shape}]}`;
  }

  return `${head}

Make exactly two items from the passage.

Item 1, ${REWRITE_RULES}

Item 2, ${condRules()}

Both items need "translationKo" (Korean meaning of the completed sentence) and "reason" (one Korean sentence: which transformation it trains).

${tail}

Output ONLY JSON:
{"items":[{"kind":"rewrite","sourceIndex":0,"blanks":[{"answer":"...","given":["...","..."]}],"translationKo":"...","reason":"..."},{"kind":"cond","frame":"... {A} ... {B} ...","blanks":[{"answer":"...","given":["..."]},{"answer":"...","given":["..."]}],"translationKo":"...","reason":"..."}]}`;
}

const matches = (d: ExamDraft, want?: ExamWritingWant) =>
  !want || (d.kind === want.kind && (want.kind === 'rewrite' || !want.blanks || d.exam.blanks.length === want.blanks));

/**
 * 검증을 통과한 문항을 종류별로 하나씩 모은다 (최대 3회 시도).
 * want 를 주면 그 종류(조건영작은 빈칸 수까지)만 만들어 하나를 돌려준다.
 */
export async function generateExamWriting(passage: string, want?: ExamWritingWant): Promise<ExamDraft[]> {
  const sentences = splitEnglish(passage);
  if (sentences.length < 3) return [];
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const found = new Map<string, ExamDraft>();
  const need = want ? 1 : 2;

  for (let attempt = 0; attempt < 3 && found.size < need; attempt++) {
    try {
      const msg = await client.messages.create({
        model: MODEL,
        max_tokens: 2500,
        messages: [{ role: 'user', content: buildPrompt(passage, sentences, want) }],
      });
      const text = msg.content[0]?.type === 'text' ? msg.content[0].text : '';
      const json = text.match(/\{[\s\S]*\}/)?.[0];
      if (!json) continue;
      const parsed = JSON.parse(jsonrepair(json)) as { items?: unknown };
      if (!Array.isArray(parsed.items)) continue;
      for (const item of parsed.items) {
        const draft = toExamDraft(item as Parameters<typeof toExamDraft>[0], passage, sentences);
        if (draft && matches(draft, want) && !found.has(draft.kind)) found.set(draft.kind, draft);
      }
    } catch (e) {
      console.error('[exam-writing-generator]', e);
    }
  }
  return [...found.values()];
}
