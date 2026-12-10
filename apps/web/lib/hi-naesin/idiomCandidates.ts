// lib/hi-naesin/idiomCandidates.ts
// 밑줄 의미 문제로 낼 만한 표현(비유·역설·격언·함축) 후보를 지문에서 뽑는다. 서버 전용.

import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { jsonrepair } from 'jsonrepair';
import { passageForQuestions } from './variant-generator';

const MODEL = 'claude-sonnet-4-6';

export type IdiomCandidate = { text: string; meaning: string; why: string; score: number };

/** 지문 그대로인 후보만 남긴다 (공백 차이는 허용) */
export function keepInPassage(passage: string, list: IdiomCandidate[]): IdiomCandidate[] {
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
  const p = norm(passage);
  const seen = new Set<string>();
  return list.filter((c) => {
    const t = norm(c.text);
    if (!t || t.includes('...') || t.includes('…') || !p.includes(t) || seen.has(t.toLowerCase())) return false;
    seen.add(t.toLowerCase());
    return true;
  });
}

export async function findIdiomCandidates(rawPassage: string): Promise<IdiomCandidate[]> {
  const passage = passageForQuestions(rawPassage);
  const prompt = `한국 고등학교 영어 내신·수능의 "밑줄 친 부분이 다음 글에서 의미하는 바로 가장 적절한 것은?" 유형을 출제하려 한다.
예: "Plans are worthless, but planning is everything." 처럼 비유·역설·격언·함축이 있어 글 전체를 이해해야 뜻이 풀리는 표현.

아래 지문에서 이 유형의 밑줄로 쓸 만한 표현을 골라라.
- 문자 그대로 읽으면 뜻이 안 통하거나, 비유·역설·격언·관용·함축이라 문맥으로 풀어야 하는 것만. 직설적인 사실 문장·주제문은 제외.
- "text"는 지문에서 그대로 복사한 연속된 구간(3~20단어). 생략 부호(...)로 줄이지 말 것.
- 최대 3개, 좋은 순서. 없으면 빈 배열.
- "meaning": 문맥상 의미(한국어 한 문장), "why": 이 유형에 맞는 이유(한국어 짧게), "score": 1~5 (5 = 기출에 나올 만큼 좋음).

지문:
"""
${passage}
"""

JSON만: {"candidates":[{"text":"...","meaning":"...","why":"...","score":5}]}`;

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const msg = await client.messages.create({ model: MODEL, max_tokens: 1500, messages: [{ role: 'user', content: prompt }] });
  const block = msg.content.find((c) => c.type === 'text');
  const text = block?.type === 'text' ? block.text : '';
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return [];
  const raw = (JSON.parse(jsonrepair(json)) as { candidates?: unknown }).candidates;
  const list: IdiomCandidate[] = (Array.isArray(raw) ? raw : []).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return {
      text: typeof o.text === 'string' ? o.text.trim() : '',
      meaning: typeof o.meaning === 'string' ? o.meaning.trim() : '',
      why: typeof o.why === 'string' ? o.why.trim() : '',
      score: typeof o.score === 'number' ? Math.max(1, Math.min(5, Math.round(o.score))) : 3,
    };
  });
  return keepInPassage(passage, list);
}
