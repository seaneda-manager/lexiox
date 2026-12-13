export const dynamic = 'force-dynamic';

import { Anthropic } from "@anthropic-ai/sdk";

const client = new Anthropic();

export async function POST(req: Request) {
  try {
    const { passage, question, choices } = await req.json();

    if (!passage || !question || !choices || choices.length === 0) {
      return Response.json(
        { error: "passage, question, choices are required" },
        { status: 400 }
      );
    }

    const prompt = `吏臾?passage)怨?臾몄젣(question), ?좏깮吏(choices)媛 二쇱뼱議뚯뒿?덈떎.
媛??좏깮吏??臾몃쾿 援ъ“? ?섎?瑜?"吏곷룆吏곹빐" ?ㅽ??쇰줈 遺꾩꽍?댁＜?몄슂.

吏臾?
${passage}

臾몄젣: ${question}

?좏깮吏:
${choices.map((c: any, i: number) => `${String.fromCharCode(65 + i)}. ${c.text}`).join("\n")}

媛??좏깮吏瑜?臾몃쾿 援ъ“???곕씪 吏곷룆吏곹빐?섍퀬, ?대떦 ?쒗쁽???섎?瑜?媛꾧껐?섍쾶 ?ㅻ챸?댁＜?몄슂.
- 臾몃쾿 援ъ“ ?대━湲?(二쇱뼱+?숈궗, ?섏떇????
- 吏곷룆吏곹빐 諛⑹떇?쇰줈 ?④퀎???댁꽍
- ?듭떖 ?섎?留?媛꾨떒??(1-2臾몄옣)
- ?좎깮??寃?섏슜?대?濡??뺥솗??以묒떆

?묐떟 ?뺤떇:
A. [吏곷룆吏곹빐 遺꾩꽍]
B. [吏곷룆吏곹빐 遺꾩꽍]
C. [吏곷룆吏곹빐 遺꾩꽍]
D. [吏곷룆吏곹빐 遺꾩꽍]`;

    const message = await client.messages.create({
      model: getPremiumModel(),
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const responseText =
      message.content[0].type === "text" ? message.content[0].text : "";

    // Parse response: "A. explanation\nB. explanation\nC. explanation\nD. explanation"
    const explanations: string[] = [];
    const lines = responseText.split("\n").filter((l) => l.trim());

    for (const line of lines) {
      const match = line.match(/^[A-Z]\.\s*(.+)/);
      if (match) {
        explanations.push(match[1].trim());
      }
    }

    // 留뚯빟 ?뚯떛 ?ㅽ뙣?덉쑝硫?媛??좏깮吏留덈떎 ?섎굹???좊떦
    if (explanations.length === 0) {
      return Response.json(
        { error: "Failed to parse AI response", response: responseText },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      explanations: explanations.slice(0, choices.length),
    });
  } catch (e: any) {
    console.error("Generate explanations error:", e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}


