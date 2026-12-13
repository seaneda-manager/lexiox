export const dynamic = 'force-dynamic';

import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

export async function POST(req: Request) {
  try {
    const { testId } = await req.json();

    if (!testId) {
      return NextResponse.json(
        { ok: false, error: "Missing testId" },
        { status: 400 }
      );
    }

    const supabase = await getServerSupabase();

    // 1. ?뚯뒪??議고쉶
    const { data: testData, error: testError } = await supabase
      .from("reading_tests_2026")
      .select("payload")
      .eq("id", testId)
      .single();

    if (testError || !testData) {
      return NextResponse.json(
        { ok: false, error: "Test not found" },
        { status: 404 }
      );
    }

    const testPayload = testData.payload as any;
    const allItems = [
      ...testPayload.modules[0].items,
      ...testPayload.modules[1].items,
    ];

    console.log("[GENERATE] Test ID:", testId);
    console.log("[GENERATE] All items count:", allItems.length);
    console.log(
      "[GENERATE] Item taskKinds:",
      allItems.map((i: any) => i.taskKind)
    );

    // 2. 紐⑤뱺 questions 異붿텧
    const questions: Array<{
      id: string;
      stem: string;
      choices: Array<{ id: string; text: string; isCorrect?: boolean }>;
      passageHtml?: string;
    }> = [];

    for (const item of allItems) {
      if (item.taskKind === "complete_words") {
        // complete_words???ㅽ궢
        continue;
      } else {
        const qs = item.questions || [];
        console.log(
          `[GENERATE] Item ${item.id} (${item.taskKind}): ${qs.length} questions`
        );
        for (const q of qs) {
          questions.push({
            id: q.id,
            stem: q.stem,
            choices: q.choices,
            passageHtml: item.passageHtml || item.contentHtml,
          });
        }
      }
    }

    console.log("[GENERATE] Total questions found:", questions.length);

    // 3. Claude API濡?媛?question???ㅻ챸 ?앹꽦
    const explanations: Array<{
      question_id: string;
      question_interpretation: string;
      evidence_interpretation: string;
      correct_choice_explanation: string;
      incorrect_choices: Array<{
        choiceId: string;
        interpretation: string;
        whyWrong: string;
      }>;
      vocabulary_notes: Record<string, string>;
      key_point_summary: string | null;
      key_point_distractors: string[];
    }> = [];

    for (let qIdx = 0; qIdx < questions.length; qIdx++) {
      const q = questions[qIdx];
      console.log(
        `[GENERATE] Generating explanation ${qIdx + 1}/${questions.length} for ${q.id}`
      );

      const correctChoice = q.choices.find((c) => c.isCorrect);
      const incorrectChoices = q.choices.filter((c) => !c.isCorrect);

      const prompt = `?뱀떊? TOEFL Reading 臾몄젣???댁꽕???묒꽦?섎뒗 ?꾨Ц媛?낅땲??

臾몄젣:
臾명빆: ${q.stem}

?좏깮吏:
${q.choices.map((c, i) => `${String.fromCharCode(65 + i)}. ${c.text}`).join("\n")}

?뺣떟: ${correctChoice?.text || "Unknown"}

?ㅼ쓬??JSON ?뺤떇?쇰줈 ?묒꽦?댁＜?몄슂 (?쒓뎅??:
{
  "questionInterpretation": "??臾몄젣媛 臾댁뾿??臾삳뒗媛?",
  "evidenceInterpretation": "吏臾몄뿉???뺣떟怨?愿?⑤맂 遺遺꾩쓽 ?댁꽍",
  "correctChoiceExplanation": "?뺣떟??留욌뒗 ?댁쑀",
  "incorrectChoices": [
    {"choiceId": "B", "interpretation": "?좏깮吏 ?댁꽍", "whyWrong": "?由??댁쑀"}
  ],
  "vocabularyNotes": {"?⑥뼱": "?뺤쓽"},
  "keyPointSummary": "??臾몄젣???듭떖 洹쇨굅瑜???臾몄옣?쇰줈 ?붿빟 (?숈깮??由щ럭 ?붾㈃ ?앹뾽 ?댁쫰?먯꽌 ?뺣떟 蹂닿린濡?怨좊? 臾몄옣)",
  "keyPointDistractors": ["?듭떖 洹쇨굅泥섎읆 蹂댁씠吏留??ㅼ젣濡쒕뒗 ?由?臾몄옣 1", "?듭떖 洹쇨굅泥섎읆 蹂댁씠吏留??ㅼ젣濡쒕뒗 ?由?臾몄옣 2"]
}

keyPointSummary/keyPointDistractors??????鍮꾩듂??湲몄씠? 臾몄껜濡??묒꽦?댁꽌, ?ㅼ젣濡?洹쇨굅瑜??댄빐?섏? 紐삵븯硫??룰컝由????덇쾶 留뚮뱾?댁＜?몄슂 (?덈Т 六뷀븯寃??由?蹂닿린 湲덉?).

JSON留?諛섑솚?섏꽭??`;

      try {
        console.log(`[GENERATE] Calling Claude API for ${q.id}...`);
        const message = await client.messages.create({
          model: getPremiumModel(),
          max_tokens: 2000,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        });

        const content = message.content[0];
        if (content.type !== "text") {
          console.error(`[GENERATE] Invalid content type for ${q.id}`);
          continue;
        }

        console.log(
          `[GENERATE] Claude response for ${q.id}:`,
          content.text.substring(0, 100)
        );

        // JSON ?뚯떛 (留덊겕?ㅼ슫 ?щ㎎ 泥섎━)
        let jsonStr = content.text.trim();

        // ```json ... ``` ?뺤떇 ?쒓굅
        if (jsonStr.includes("```json")) {
          jsonStr = jsonStr.split("```json")[1].split("```")[0].trim();
        } else if (jsonStr.includes("```")) {
          jsonStr = jsonStr.split("```")[1].split("```")[0].trim();
        }

        const parsed = JSON.parse(jsonStr);

        explanations.push({
          question_id: q.id,
          question_interpretation: parsed.questionInterpretation || "",
          evidence_interpretation: parsed.evidenceInterpretation || "",
          correct_choice_explanation: parsed.correctChoiceExplanation || "",
          incorrect_choices: parsed.incorrectChoices || [],
          vocabulary_notes: parsed.vocabularyNotes || {},
          key_point_summary: parsed.keyPointSummary || null,
          key_point_distractors: Array.isArray(parsed.keyPointDistractors)
            ? parsed.keyPointDistractors.slice(0, 2)
            : [],
        });
        console.log(
          `[GENERATE] Successfully added explanation for ${q.id}`
        );
      } catch (e: any) {
        console.error(
          `[GENERATE] Failed to generate explanation for ${q.id}:`,
          e.message
        );
      }
    }

    console.log(`[GENERATE] Total explanations generated: ${explanations.length}`);

    // 4. DB?????(upsert)
    const { error: insertError } = await supabase
      .from("reading_question_explanations")
      .upsert(
        explanations.map((exp) => ({
          question_id: exp.question_id,
          test_id: testId,
          question_interpretation: exp.question_interpretation,
          evidence_interpretation: exp.evidence_interpretation,
          correct_choice_explanation: exp.correct_choice_explanation,
          incorrect_choices: exp.incorrect_choices,
          vocabulary_notes: exp.vocabulary_notes,
          key_point_summary: exp.key_point_summary,
          key_point_distractors: exp.key_point_distractors,
        })),
        { onConflict: "question_id" }
      );

    if (insertError) {
      console.error("Insert error:", insertError);
      return NextResponse.json(
        { ok: false, error: insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      generated: explanations.length,
      message: `${explanations.length}媛??ㅻ챸 ?앹꽦 ?꾨즺`,
    });
  } catch (err: any) {
    console.error("[admin/reading/generate-explanations] error:", err);
    return NextResponse.json(
      { ok: false, error: err?.message ?? "Unknown error" },
      { status: 500 }
    );
  }
}


