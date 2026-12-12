// lib/hi-naesin/passage-analyzer.ts
// Claude Sonnet???댁슜??吏臾?遺꾩꽍 (臾몃쾿, ?⑥뼱, ?곌껐?? 鍮덉뭏異붾줎)

import Anthropic from '@anthropic-ai/sdk';
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';

// 異쒖젣 媛?μ꽦 (?좏깮). 湲곗〈 ????곗씠?곗뿉???놁쓣 ???덈떎.
export type Likelihood = 'high' | 'mid';
export type ExamMeta = {
  likelihood?: Likelihood; // ?쒗뿕???섏삱 媛?μ꽦
  examNote?: string;       // ???섏삱 寃?媛숈?吏 (?쒓뎅??1臾몄옣)
};

export type GrammarItem = ExamMeta & {
  highlight: string;   // 吏臾몄뿉???대떦 援щЦ
  label: string;       // 臾몃쾿 ?붿냼 ?대쫫 (e.g. "愿怨꾨?紐낆궗 that")
  explanation: string; // ?쒓뎅???ㅻ챸
};

export type VocabItem = ExamMeta & {
  word: string;
  pos: string;         // ?덉궗
  meaning: string;     // ?쒓뎅????
  explanation: string; // 臾몃㎘ ?ㅻ챸
};

export type ConnectorItem = ExamMeta & {
  highlight: string;   // ?곌껐???먮Ц
  type: string;        // ?좏삎 (e.g. "??젒", "?멸낵", "?덉떆")
  reason: string;      // ?????곌껐?댁씤吏 ?ㅻ챸
};

export type BlankItem = ExamMeta & {
  highlight: string;   // 鍮덉뭏?쇰줈 ?섏삱 ???덈뒗 援щЦ
  why: string;         // ??鍮덉뭏異붾줎 ?ъ씤?몄씤吏
  hint: string;        // ????뚰듃
};

export type PassageAnalysis = {
  grammar: GrammarItem[];
  vocab: VocabItem[];
  connectors: ConnectorItem[];
  blanks: BlankItem[];
};

const getClient = () =>
  new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function parseJson<T>(text: string): T | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try { return JSON.parse(match[0]) as T; } catch { return null; }
}

export async function analyzePassage(passageText: string): Promise<PassageAnalysis | null> {
  const client = getClient();

  const prompt = `You are an expert Korean high school English teacher. Analyze the following English passage and return a JSON object with exactly these 4 keys:

"grammar": array of grammar points students should study. For each:
  - highlight: the exact phrase from the passage (keep it short, 2-10 words)
  - label: grammar element name in Korean (e.g. "遺꾩궗援щЦ", "愿怨꾨?紐낆궗 which", "媛?뺣쾿 怨쇨굅")
  - explanation: clear Korean explanation of why/how this grammar works here (2-3 sentences)

"vocab": array of 5-8 key vocabulary words. For each:
  - word: the word as it appears in the passage
  - pos: part of speech in Korean (紐낆궗/?숈궗/?뺤슜??遺??etc)
  - meaning: Korean definition
  - explanation: how it's used in this context (1-2 sentences in Korean)

"connectors": array of ALL connective words/phrases (however, therefore, for example, in addition, etc). For each:
  - highlight: exact connective word/phrase from passage
  - type: connector type in Korean (??젒/?멸낵/?덉떆/泥④?/?議?寃곕줎/etc)
  - reason: Korean explanation of why this connector is used here and what it connects (2 sentences)

"blanks": array of 3-5 phrases most likely to appear as blank inference (鍮덉뭏異붾줎) questions in Korean exams. For each:
  - highlight: exact phrase from the passage that could become a blank
  - why: Korean explanation of why this is a likely blank inference target
  - hint: how a student should approach finding the answer (Korean, 2 sentences)

For EVERY item in grammar, vocab, connectors and blanks, also include:
  - likelihood: "high" if this is very likely to be tested in a school exam (?대쾿 ?좏깮, ?쒖닠?? 鍮덉뭏, ?쒖꽌 ??, otherwise "mid". Mark at most 3 items "high" across the whole answer.
  - examNote: one short Korean sentence on why it is likely tested (e.g. "二쇱뼱-?숈궗 嫄곕━媛 硫???섏씪移??대쾿 臾몄젣濡??먯＜ 異쒖젣")

Respond ONLY with valid JSON. No markdown, no explanation outside the JSON.

PASSAGE:
${passageText}`;

  try {
    const response = await client.messages.create({
      model: getPremiumModel(),
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    const parsed = parseJson<PassageAnalysis>(text);
    if (!parsed) return null;

    return {
      grammar: parsed.grammar ?? [],
      vocab: parsed.vocab ?? [],
      connectors: parsed.connectors ?? [],
      blanks: parsed.blanks ?? [],
    };
  } catch {
    return null;
  }
}


