// lib/hi-naesin/writing-target-generator.ts
// 지문 1개에서 서술형 예상 문장 1~2개를 고르고, 부분별 해설 보기와 영작용 어구를 만든다.

import Anthropic from '@anthropic-ai/sdk';
import { jsonrepair } from 'jsonrepair';
import { draftPenalty, toDraft, type WritingTargetDraft } from './writingTargets';

const MODEL = 'claude-sonnet-4-6';

export type SentenceCandidate = {
  en: string;
  ko?: string | null;
  /** 기존 드릴·중요도에서 온 표시 (예: "작문 드릴", "중요도 high") */
  marks: string[];
};

function buildPrompt(passage: string, sentences: SentenceCandidate[]): string {
  const list = sentences
    .map((s, i) => `[${i}]${s.marks.length ? ` {${s.marks.join(', ')}}` : ''} ${s.en}${s.ko ? `\n     (기존 해석: ${s.ko})` : ''}`)
    .join('\n');

  return `You are a veteran Korean high-school English teacher who writes 내신 서술형 questions.
Typical 서술형 at this school: reordering given word chunks into a key sentence, and completing a summary sentence under conditions (given words, word count, inflection allowed).

From the passage below pick the 1 or 2 sentences most likely to be tested as 서술형.
- kind "original": a sentence from the numbered list (give "sentenceIndex"). Prefer sentences carrying the main claim or a testable structure (relative clause, participle, to-infinitive, it~that, 가정법, comparison, inversion, causative/5형식). Marks in {} show the sentence was already flagged in earlier drills; weigh them, but judge yourself. Do not pick a sentence over 35 words unless every suitable one is that long.
- kind "summary": ONE new English sentence (12-25 words) summarizing the passage in the way a summary 서술형 would (give "sentence").
The output MUST contain at least one "original" item. Add a second item only if it is genuinely likely.

For each item:
- "translationKo": natural, accurate Korean translation of the whole sentence.
- "tags": 1-3 short Korean grammar/role tags (e.g. "관계대명사", "분사구문", "주제문").
- "reason": one Korean sentence: why it is likely to be tested.
- "parts": split the sentence into 3-5 consecutive meaningful parts. Joined in order they must reproduce the sentence EXACTLY (no word added, dropped or changed). For each part give "options": exactly 3 Korean explanations of that part (its meaning in this sentence AND its grammatical role, 1 sentence each). The FIRST is correct. The other two are plausible mistakes students make (wrong modifier target, wrong antecedent, wrong structure, wrong word sense). LENGTH RULE: students must not be able to guess by length. Write the two wrong options with the same level of detail as the correct one; across the parts, the correct option should be the shortest about as often as the longest. Same style, and never mark which is correct inside the text.
- "bank": split the same sentence into 6-10 consecutive word chunks (1-4 words each) in the correct order, for a reordering task. Joined in order they must reproduce the sentence EXACTLY.
- "inflections": every word in the sentence that is an inflected form, with its dictionary form, for a task where students must restore the correct form: verbs (tense, 3rd person -s, past/present participle, gerund, be forms -> "be", has/had -> "have"), plural nouns, comparatives/superlatives. "word" is copied exactly from the sentence; "base" is one word and different from "word".

Passage:
"""
${passage}
"""

Numbered sentences:
${list}

Output ONLY JSON, no markdown:
{"targets":[{"kind":"original","sentenceIndex":0,"translationKo":"...","tags":["..."],"reason":"...","parts":[{"en":"...","options":["정답","오답","오답"]}],"bank":["...","..."],"inflections":[{"word":"feels","base":"feel"}]},{"kind":"summary","sentence":"...","translationKo":"...","tags":["요약문"],"reason":"...","parts":[...],"bank":[...],"inflections":[...]}]}`;
}

/** 품질 기준(원문 포함·원형 정보·보기 길이)을 채울 때까지 최대 3회 시도하고, 가장 나은 결과를 쓴다. */
export async function generateWritingTargets(
  passage: string,
  sentences: SentenceCandidate[],
): Promise<WritingTargetDraft[]> {
  if (sentences.length === 0) return [];
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const texts = sentences.map((s) => s.en);

  let best: WritingTargetDraft[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const msg = await client.messages.create({
        model: MODEL,
        max_tokens: 6000,
        messages: [{ role: 'user', content: buildPrompt(passage, sentences) }],
      });
      const text = msg.content[0]?.type === 'text' ? msg.content[0].text : '';
      const json = text.match(/\{[\s\S]*\}/)?.[0];
      if (!json) continue;
      const parsed = JSON.parse(jsonrepair(json)) as { targets?: unknown };
      if (!Array.isArray(parsed.targets)) continue;
      const drafts = parsed.targets
        .map((t) => toDraft(t as Parameters<typeof toDraft>[0], texts))
        .filter((d): d is WritingTargetDraft => d !== null)
        .slice(0, 2);
      if (draftPenalty(drafts) < draftPenalty(best)) best = drafts;
      if (draftPenalty(best) === 0) break;
    } catch (e) {
      console.error('[writing-target-generator]', e);
    }
  }
  return best;
}
