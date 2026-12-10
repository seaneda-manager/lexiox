// lib/hi-naesin/mockExam/generators.ts
// 변형문제 풀에 없는 유형의 AI 출제: 제목(영어 보기 5개), 첫 철자 한 단어 서답.
// AI 는 재료만 주고, 정답 위치·빈칸 조립·검증은 서버가 한다.

import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { jsonrepair } from 'jsonrepair';
import { placeCorrect } from '../variantMarks';
import { applyFirstLetter, hasRootClue } from './made';

const MODEL = 'claude-sonnet-4-6';

async function ask(prompt: string, maxTokens = 1500): Promise<Record<string, unknown> | null> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const msg = await client.messages.create({ model: MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }] });
  const text = msg.content[0]?.type === 'text' ? msg.content[0].text : '';
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  try { return JSON.parse(jsonrepair(json)) as Record<string, unknown>; } catch { return null; }
}

const strings = (v: unknown, n: number): string[] | null =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'string' && x.trim()) ? v.map((x) => (x as string).trim()) : null;

export type TitleResult = { texts: string[]; correct: number; notes: string[]; explanation: string };

/** 제목 고르기. 정답은 주제문을 압축한 영어 제목, 오답은 지문의 눈에 띄는 소재를 앞세운 부분 정보. */
export async function generateTitle(passage: string, position: number): Promise<TitleResult | null> {
  const prompt = `You write 제목 고르기 questions for a demanding Korean high school English exam.

Write 5 English title choices for the passage. The FIRST is the correct title: it compresses the main claim (usually the topic sentence) in fresh words, may be a phrase or a question, 4-10 words, and covers the whole passage.
The other four are wrong but tempting: a striking detail or example from the passage taken as the whole point, too broad, related but off the point, or the opposite claim. Similar length and style to the correct one. Never copy a whole sentence from the passage.
"notes": 5 Korean sentences in the same order, each saying why that title is right or wrong.
"explanation": 1-2 Korean sentences on the main idea.

Passage:
"""
${passage}
"""

Output ONLY JSON: {"choices":["correct","wrong","wrong","wrong","wrong"],"notes":["...","...","...","...","..."],"explanation":"..."}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await ask(prompt);
      const choices = strings(raw?.choices, 5);
      if (!choices || new Set(choices.map((c) => c.toLowerCase())).size !== 5) continue;
      const notes = strings(raw?.notes, 5) ?? [];
      const placed = placeCorrect(choices, position);
      return {
        texts: placed.texts,
        correct: placed.correctIndex - 1,
        notes: notes.length ? placeCorrect(notes, position).texts : [],
        explanation: typeof raw?.explanation === 'string' ? raw.explanation : '',
      };
    } catch (e) {
      console.error('[mockExam.generateTitle]', e);
    }
  }
  return null;
}

export type FirstLetterResult = { body: string; answer: string; explanation: string };

/** 첫 철자 한 단어. 같은 어근 단서는 다른 말로 바꿔 지운다(신송고 서답1 방식). */
export async function generateFirstLetter(passage: string): Promise<FirstLetterResult | null> {
  const prompt = `You write a 서술형 question for a demanding Korean high school: one word is removed from the passage and students write it, given only its first letter.

Pick ONE word from the passage that:
- is a content word (verb, noun, adjective or adverb) central to the meaning, 5+ letters, not a proper noun;
- can be inferred from the context, but is not trivially easy (a high-school-level academic word).
"word": copy it EXACTLY as it appears (same form). Prefer its first occurrence.
"swaps": if the same word or ANY word sharing its root (e.g. accumulation / accumulate for accumulated, repeated / repeat for repetition) appears ELSEWHERE in the passage, you MUST give replacements that remove every such clue: [{"from": exact text in the passage, "to": a natural synonym fitting the sentence}]. Otherwise [].
"explanation": 1-2 Korean sentences: the word's meaning and which context clue leads to it.

Passage:
"""
${passage}
"""

Output ONLY JSON: {"word":"...","swaps":[{"from":"...","to":"..."}],"explanation":"..."}`;

  // 같은 어근 단서가 남은 결과는 예비로만 두고 다시 시도한다
  let fallback: FirstLetterResult | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const raw = await ask(prompt, 800);
      if (typeof raw?.word !== 'string') continue;
      const swaps = Array.isArray(raw.swaps) ? (raw.swaps as Array<{ from: string; to: string }>) : [];
      const built = applyFirstLetter(passage, raw.word, swaps);
      if (!built) continue;
      const result = { ...built, explanation: typeof raw.explanation === 'string' ? raw.explanation : '' };
      if (!hasRootClue(built.body, built.answer)) return result;
      fallback ??= result;
    } catch (e) {
      console.error('[mockExam.generateFirstLetter]', e);
    }
  }
  return fallback;
}
