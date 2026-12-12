/**
 * Complete Words ?먮룞 ?앹꽦 ?붿쭊
 * - 吏臾???10媛??⑥뼱 ?좏깮 ??blanks 諛곗뿴 ?앹꽦
 * - ETS ?⑦꽩 以??(70-120 ?⑥뼱, ?덉궗 鍮꾩쑉 70/30)
 */

import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';

interface BlankItem {
  order: number;
  word: string;
  visible: string;
  hidden: string;
  correctToken: string;
  partOfSpeech: string;
}

interface GenerateCompleteWordsRequest {
  passage: string; // ?먮Ц 吏臾?  topic: string;
  difficulty: "easy" | "core" | "hard";
}

interface GenerateCompleteWordsResponse {
  id: string;
  topic: string;
  difficulty: string;
  passage: string;
  blanks: BlankItem[];
  metadata?: {
    sentenceCount: number;
    wordCount: number;
    contentWordRatio: number;
  };
}

/**
 * Claude AI瑜??ъ슜??Complete Words 臾몄젣 ?앹꽦
 */
export async function generateCompleteWordsWithAI(
  req: GenerateCompleteWordsRequest
): Promise<GenerateCompleteWordsResponse> {
  const client = new Anthropic();

  const systemPrompt = `?뱀떊? TOEFL ?쒗뿕??"Complete Words" 臾몄젣 異쒖젣 ?꾨Ц媛?낅땲??

二쇱뼱吏?吏臾몄뿉???뺥솗??10媛쒖쓽 ?⑥뼱瑜??좏깮?섏뿬 ?ㅼ쓬 洹쒖튃???곕Ⅴ??JSON???앹꽦?섏꽭??

## COMPLETE WORDS 洹쒖튃 (?꾩닔):

1. **?뺥솗??10媛쒖쓽 blanks**
   - 媛蹂 媛쒖닔 湲덉? (諛섎뱶??10媛?

2. **吏臾??붽뎄?ы빆**
   - ?⑥뼱 ?? 70~120媛?   - 臾몄옣 ?? 3~4媛?
3. **?⑥뼱 ?좏깮**
   - ?댁슜??(70%): 紐낆궗 > ?숈궗 > ?뺤슜??> 遺??   - 湲곕뒫??(30%): is, the, from, to, by, in ??   - ?숈씪 ?⑥뼱 以묐났 ?놁쓬

4. **臾몄옣蹂?遺꾨같**
   - 泥?臾몄옣: 0~2媛?   - 以묎컙 臾몄옣: 媛곴컖 理쒕? 5媛?   - 留덉?留?臾몄옣: 2~5媛?   - 珥?理쒕? 5媛?臾몄옣

5. **?욌?遺??쒖떆 (visible) 洹쒖튃**
   - 2~3湲?? 1湲???쒖떆 (is ??i)
   - 4~6湲?? 2~3湲???쒖떆 (from ??fr, people ??peo)
   - 7~9湲?? 3湲???쒖떆 (record ??rec)
   - 10湲???댁긽: 3~4湲???쒖떆 (However ??How)

   **寃利?*: visible 湲?먮줈 ?쒖옉?섎뒗 媛숈? 湲몄씠 ?⑥뼱媛 3媛??댄븯?ъ빞 ??
## JSON ?뺤떇 (?꾩닔):

\`\`\`json
{
  "blanks": [
    {
      "order": 1,
      "word": "people",
      "visible": "peo",
      "hidden": "ple",
      "partOfSpeech": "noun"
    },
    ...
  ]
}
\`\`\`

## 泥댄겕由ъ뒪??
- [ ] ?뺥솗??10媛쒖쓽 blank
- [ ] 70~120?⑥뼱 吏臾?- [ ] 以묐났 ?⑥뼱 ?놁쓬
- [ ] ?댁슜??70%, 湲곕뒫??30%
- [ ] 媛?臾몄옣 ??媛?- [ ] visible ?꾨낫 ??媛?- [ ] 泥?臾몄옣 0~2媛?- [ ] 留덉?留?臾몄옣 2~5媛?;

  const userPrompt = `?ㅼ쓬 吏臾몄쑝濡?Complete Words 臾몄젣瑜??앹꽦?섏꽭??

吏臾?
"""
${req.passage}
"""

?쒖씠?? ${req.difficulty}
二쇱젣: ${req.topic}

JSON留?諛섑솚?섏꽭??(?ㅻ챸 ?놁쓬).`;

  try {
    const message = await client.messages.create({
      model: getPremiumModel(),
      max_tokens: 2000,
      system: [
        cachedSystemPrompt(systemPrompt),
      ],
      messages: [
        {
          role: "user",
          content: userPrompt,
        },
      ],
    });

    const content = message.content[0];
    if (content.type !== "text") {
      throw new Error("Unexpected response type");
    }

    // JSON 異붿텧
    const jsonMatch = content.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Failed to extract JSON from response");
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // 寃利?    if (!Array.isArray(parsed.blanks) || parsed.blanks.length !== 10) {
      throw new Error(`Expected 10 blanks, got ${parsed.blanks.length}`);
    }

    // ?묐떟 援ъ꽦
    return {
      id: `cw-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      topic: req.topic,
      difficulty: req.difficulty,
      passage: req.passage,
      blanks: parsed.blanks.map((b: any, idx: number) => ({
        order: idx + 1,
        word: b.word,
        visible: b.visible,
        hidden: b.hidden,
        correctToken: b.hidden, // hidden???뺣떟
        partOfSpeech: b.partOfSpeech || "unknown",
      })),
      metadata: {
        sentenceCount: (req.passage.match(/[.!?]/g) || []).length,
        wordCount: req.passage.split(/\s+/).length,
        contentWordRatio: 70,
      },
    };
  } catch (error) {
    console.error("[generateCompleteWordsWithAI] Error:", error);
    throw error;
  }
}

/**
 * ?⑥닚 寃利?(蹂꾨룄濡??꾩슂???ъ슜)
 */
export function validateCompleteWords(response: GenerateCompleteWordsResponse): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // ?뺥솗??10媛?  if (response.blanks.length !== 10) {
    errors.push(`Expected 10 blanks, got ${response.blanks.length}`);
  }

  // ?⑥뼱 ??  const wordCount = response.passage.split(/\s+/).length;
  if (wordCount < 70 || wordCount > 120) {
    errors.push(`Word count ${wordCount} not in range [70, 120]`);
  }

  // 以묐났 寃??  const words = new Set(response.blanks.map(b => b.word.toLowerCase()));
  if (words.size !== response.blanks.length) {
    errors.push("Duplicate words detected");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}


