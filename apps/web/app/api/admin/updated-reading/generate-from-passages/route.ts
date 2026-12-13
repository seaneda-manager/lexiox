export const dynamic = 'force-dynamic';

// apps/web/app/api/admin/updated-reading/generate-from-passages/route.ts
import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { randomUUID } from "crypto";
import { findBlankCountIssues } from "@/lib/utils/ensureCompleteWordsBlanks";
import { shuffleAllChoicesInPayload } from "@/lib/utils/validateAnswerDistribution";
import { verifyQuestionsAndAttachEvidence } from "@/lib/reading/questionQA";

export const runtime = "nodejs";
export const maxDuration = 120;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

type PastedItem =
  | { taskKind: "complete_words"; passageText: string }
  | {
      taskKind: "daily_life";
      contextType: "email" | "notice" | "social_post" | "web_article" | "other";
      label: string;
      questionCount: number;
      passageText: string;
    }
  | { taskKind: "academic_passage"; passageText: string; title?: string };

export async function POST(req: Request) {
  try {
    const { stage, branch, items } = (await req.json()) as {
      stage: 1 | 2;
      branch?: "hard" | "easy";
      items: PastedItem[];
    };

    if (!stage || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ ok: false, error: "stage? items媛 ?꾩슂?⑸땲??" }, { status: 400 });
    }
    if (stage === 2 && branch !== "hard" && branch !== "easy") {
      return NextResponse.json({ ok: false, error: "stage 2??branch(hard|easy)媛 ?꾩슂?⑸땲??" }, { status: 400 });
    }
    for (const it of items) {
      if (!it.passageText?.trim()) {
        return NextResponse.json({ ok: false, error: "紐⑤뱺 吏臾?移몄쓣 梨꾩썙二쇱꽭??" }, { status: 400 });
      }
    }

    const difficulty = stage === 1 ? "core" : branch === "hard" ? "hard" : "easy";

    const sections = items.map((it, i) => {
      if (it.taskKind === "complete_words") {
        return `ITEM ${i} ??complete_words:
Given paragraph (keep this exact wording ??do not rewrite sentences, only insert blank markers):
"""
${it.passageText}
"""
Pick 10 suitable words across the paragraph (skip the first sentence). For each, keep the prefix and blank out the suffix (mark the blank position with __ right after the prefix, inside "paragraphHtml"). Output "paragraphHtml" (the full paragraph with __ markers inserted, wording otherwise unchanged) and "blanks" (exactly 10 items: id, order, correctToken = the removed suffix).`;
      }
      if (it.taskKind === "daily_life") {
        return `ITEM ${i} ??daily_life (${it.label}, contextType="${it.contextType}"):
Given content (already final ??do not repeat or rewrite it in your output):
"""
${it.passageText}
"""
Generate exactly ${it.questionCount} multiple-choice questions (detail/purpose type, 4 choices each) based on this content. Output ONLY "questions" ??do not include the content itself.`;
      }
      return `ITEM ${i} ??academic_passage${it.title ? ` ("${it.title}")` : ""}:
Given passage (already final ??do not repeat or rewrite it in your output):
"""
${it.passageText}
"""
Generate exactly 5 questions (mix of detail/vocab/inference/purpose/insertion types, 4 choices each). For insertion type add meta: {"insertion": {"anchors": ["after sentence 1", ...], "correctIndex": N}}. Output ONLY "questions" ??do not include the passage text itself.`;
    });

    const prompt = `You are an expert Updated TOEFL iBT 2026 content creator. The passages below were already finalized by a human editor ??your only job is to generate the missing quiz content (blanks or questions) for each one. Do not invent new passages, do not rewrite given wording (except inserting blank markers for complete_words), and do not repeat given content back in your JSON output.

${sections.join("\n\n")}

QUESTION format: { "id": "...", "number": N, "type": "detail|vocab|inference|purpose|insertion", "stem": "...", "choices": [{"id":"...","text":"...","isCorrect":bool}, ...4 choices] }

Return ONLY valid JSON, no markdown fences. "items" must have exactly ${items.length} entries, in the same order as the ITEMs above:
{
  "items": [
    // complete_words entries: { "paragraphHtml": "...", "blanks": [{"id":"b1","order":1,"correctToken":"..."}, ...10 total] }
    // daily_life / academic_passage entries: { "questions": [...] }
  ]
}`;

    // complete_words??諛섎뱶??blanks 10媛???Claude媛 媛???닿구 ??吏耳쒖꽌(?? 1媛쒕쭔 留뚮뱾怨??앸깂)
    // 寃利??놁씠 洹몃?濡???λ릺??寃?踰꾧렇??? 理쒕? 3踰덇퉴吏 ?ъ떆??
    let parsed: { items: any[] } | null = null;
    let lastIssues: string[] = [];
    for (let attempt = 1; attempt <= 3; attempt++) {
      const retryNote =
        attempt > 1
          ? `\n\n?좑툘 ?댁쟾 ?묐떟??寃利앹뿉 ?ㅽ뙣?덉뒿?덈떎: ${lastIssues.join("; ")}\ncomplete_words ??ぉ? 諛섎뱶??"blanks" 諛곗뿴???뺥솗??10媛쒖쓽 ??ぉ???덉뼱???⑸땲?? ?묐떟?섍린 ?꾩뿉 諛섎뱶??媛쒖닔瑜??몄뼱 ?뺤씤?섏꽭??`
          : "";

      const message = await client.messages.create({
        model: getPremiumModel(),
        max_tokens: 8000,
        messages: [{ role: "user", content: prompt + retryNote }],
      });

      const raw = (message.content[0] as any).text as string;
      const jsonStart = raw.indexOf("{");
      const jsonEnd = raw.lastIndexOf("}");
      const candidate = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as { items: any[] };

      if (!Array.isArray(candidate.items) || candidate.items.length !== items.length) {
        lastIssues = ["紐⑤뜽???덉긽怨??ㅻⅨ 媛쒖닔????ぉ??諛섑솚?덉뒿?덈떎."];
        parsed = null;
        continue;
      }

      parsed = candidate;
      lastIssues = findBlankCountIssues(candidate.items);
      if (lastIssues.length === 0) break;
    }

    if (!parsed) {
      return NextResponse.json({ ok: false, error: "紐⑤뜽???덉긽怨??ㅻⅨ 媛쒖닔????ぉ??諛섑솚?덉뒿?덈떎 (3???ъ떆???ㅽ뙣)." }, { status: 500 });
    }
    if (lastIssues.length > 0) {
      return NextResponse.json(
        { ok: false, error: `Complete Words 鍮덉뭏 媛쒖닔 寃利??ㅽ뙣 (3???ъ떆????: ${lastIssues.join("; ")}` },
        { status: 500 }
      );
    }

    // Merge: ?ъ슜?먭? 遺숈뿬?ｌ? 吏臾??먮Ц 洹몃?濡? + Claude媛 ?앹꽦??blanks/questions
    const merged = items.map((it, i) => {
      const gen = parsed.items[i] ?? {};
      const id = randomUUID();
      if (it.taskKind === "complete_words") {
        return {
          id,
          taskKind: "complete_words",
          stage,
          difficulty,
          paragraphHtml: gen.paragraphHtml ?? it.passageText,
          blanks: gen.blanks ?? [],
        };
      }
      if (it.taskKind === "daily_life") {
        return {
          id,
          taskKind: "daily_life",
          stage,
          difficulty,
          contextType: it.contextType,
          contentHtml: it.passageText,
          questions: gen.questions ?? [],
        };
      }
      return {
        id,
        taskKind: "academic_passage",
        stage,
        difficulty,
        title: it.title ?? "",
        passageHtml: it.passageText,
        questions: gen.questions ?? [],
      };
    });

    // ???뺣떟 ?꾩튂 臾댁옉?꾪솕 ??留?臾몄젣 choices瑜?臾댁“嫄??욎뼱??A/B/C/D ?좊┝ 諛⑹?
    shuffleAllChoicesInPayload(merged);

    // ???뺣떟 釉붾씪?몃뱶 寃利?+ 洹쇨굅 臾몄옣 珥덉븞 (?ㅽ뙣?대룄 ?앹꽦? ?깃났 泥섎━)
    let qa: unknown = null;
    try { qa = await verifyQuestionsAndAttachEvidence(merged, client); } catch (e) { console.error('[QA] verify failed', e); }

    return NextResponse.json({ ok: true, items: merged, qa });
  } catch (err: any) {
    console.error("GENERATE-FROM-PASSAGES ERROR", err);
    return NextResponse.json({ ok: false, error: err?.message ?? "Unknown error" }, { status: 500 });
  }
}


