// lib/hi-naesin/idiomCandidates.ts
// 밑줄 의미 문제로 낼 만한 관용·비유·역설·격언 표현이 쓰인 문장 후보를 지문에서 뽑는다. 서버 전용.

import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { jsonrepair } from 'jsonrepair';
import { passageForQuestions } from './variant-generator';

const MODEL = 'claude-sonnet-4-6';

export type IdiomCandidate = { text: string; kind: string; expression: string; meaning: string; why: string; score: number };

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

아래 지문에서 관용적·비유적 표현이 쓰인 문장을 모두 찾아라. 다음이 모두 대상이다.
- 관용 표현(idiom): get more bang for your buck, step into someone's shoes, your mileage may vary, burst onto the scene, on a shoestring 처럼 단어 뜻을 더해서는 의미가 안 나오는 표현
- 비유(은유·직유·의인화): like a forest in which individual trees live and die, a rational message wrapped in emotion
- 역설·격언·함축: Plans are worthless, but planning is everything.
직설적인 사실 문장·주제문, 흔한 연어(make a decision 등)는 제외.

각 후보:
- "text": 밑줄로 칠 범위. 지문에서 그대로 복사한 연속 구간(3~25단어). 표현만 짧게 치는 게 자연스러우면 표현 부분만, 문장 전체의 함축을 묻는 게 좋으면 그 문장. 생략 부호(...)로 줄이지 말 것.
- "kind": "관용" | "비유" | "역설" | "격언·함축" 중 하나
- "expression": 그 안의 핵심 관용·비유 표현(영어, 짧게)
- "meaning": 문맥상 의미(한국어 한 문장)
- "why": 문제로 낼 때의 포인트(한국어 짧게. 문자 그대로 읽으면 어떻게 틀리는지)
- "score": 1~5 (5 = 기출에 나올 만큼 좋음)
최대 5개, 좋은 순서. 없으면 빈 배열.

지문:
"""
${passage}
"""

JSON만: {"candidates":[{"text":"...","kind":"관용","expression":"...","meaning":"...","why":"...","score":5}]}`;

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const msg = await client.messages.create({ model: MODEL, max_tokens: 2500, messages: [{ role: 'user', content: prompt }] });
  const block = msg.content.find((c) => c.type === 'text');
  const text = block?.type === 'text' ? block.text : '';
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return [];
  const raw = (JSON.parse(jsonrepair(json)) as { candidates?: unknown }).candidates;
  const list: IdiomCandidate[] = (Array.isArray(raw) ? raw : []).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return {
      text: typeof o.text === 'string' ? o.text.trim() : '',
      kind: typeof o.kind === 'string' ? o.kind.trim() : '',
      expression: typeof o.expression === 'string' ? o.expression.trim() : '',
      meaning: typeof o.meaning === 'string' ? o.meaning.trim() : '',
      why: typeof o.why === 'string' ? o.why.trim() : '',
      score: typeof o.score === 'number' ? Math.max(1, Math.min(5, Math.round(o.score))) : 3,
    };
  });
  return keepInPassage(passage, list);
}
