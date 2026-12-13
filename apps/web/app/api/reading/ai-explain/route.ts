export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { getServerSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

export async function POST(req: NextRequest) {
  try {
    const supabase = await getServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { mode, content, context } = await req.json();
    // mode: "translate" | "background" | "vocab"
    // content: string (passage HTML stripped, question+answer text, or a single word for "vocab")
    // context: string, optional ??surrounding sentence, only used by "vocab" for accuracy

    if (!mode || !content) return NextResponse.json({ error: "mode and content required" }, { status: 400 });

    let prompt = "";
    if (mode === "translate") {
      prompt = `?ㅼ쓬 ?곸뼱 吏臾몄쓣 ?쒓뎅?대줈 ?먯뿰?ㅻ읇寃?踰덉뿭?댁＜?몄슂. ?숈닠??臾몄껜瑜??좎??섍퀬, ?⑤씫 援щ텇??洹몃?濡??좎??섏꽭??\n\n${content}`;
    } else if (mode === "background") {
      prompt = `?ㅼ쓬 TOEFL Reading 臾몄젣? 吏臾??댁슜??????쒓뎅 ?숈깮???댄빐?섍린 ?쎈룄濡?諛곌꼍吏?앹쓣 ?ㅻ챸?댁＜?몄슂. 二쇱젣 愿???듭떖 媛쒕뀗, ??궗??留λ씫, 怨쇳븰???먮━ ?깆쓣 媛꾧껐?섍쾶 (3-5媛?bullet point) ?ㅻ챸?댁＜?몄슂.\n\n${content}`;
    } else if (mode === "vocab") {
      prompt = `?꾨옒 ?곸뼱 ?⑥뼱????臾몃㎘?먯꽌???살쓣 ?뚮젮二쇱꽭??

?⑥뼱: ${content}
臾몃㎘ 臾몄옣: ${context ?? "(臾몃㎘ ?놁쓬)"}

JSON留?諛섑솚?섏꽭??(?ㅻⅨ ?띿뒪???놁씠):
{"pos": "?덉궗 ?쎌뼱 (n./v./adj./adv. ??", "meaning": "?쒓뎅????(媛꾧껐?섍쾶, ??臾몃㎘??留욌뒗 ?섎?濡?"}`;
    } else {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }

    const message = await anthropic.messages.create({
      model: getPremiumModel(),
      max_tokens: mode === "vocab" ? 200 : 1500,
      thinking: { type: "adaptive" },
      messages: [{ role: "user", content: prompt }],
    });

    const result = message.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { type: "text"; text: string }).text)
      .join("\n");

    if (mode === "vocab") {
      let jsonStr = result.trim();
      if (jsonStr.includes("```")) {
        jsonStr = jsonStr.split("```").filter((s) => s.trim())[0].replace(/^json\s*/i, "").trim();
      }
      try {
        const parsed = JSON.parse(jsonStr);
        return NextResponse.json({ pos: parsed.pos ?? "", meaning: parsed.meaning ?? result });
      } catch {
        return NextResponse.json({ pos: "", meaning: result });
      }
    }

    return NextResponse.json({ result });
  } catch (err) {
    console.error("reading ai-explain error", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}


