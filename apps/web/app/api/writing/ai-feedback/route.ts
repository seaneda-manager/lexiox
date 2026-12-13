export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { getServerSupabase } from "@/lib/supabase/server";
import { logAnthropicUsage } from "@/lib/ai/logAnthropicUsage";
import type { WWritingTest2026 } from "@/models/writing";
import { TASK1_RUBRIC, TASK2_RUBRIC, TASK3_RUBRIC, calculateTotalScore } from "@/lib/writing/scoring-rubric";

export const runtime = "nodejs";
export const maxDuration = 60;

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

export async function POST(req: NextRequest) {
  try {
    const supabase = await getServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { sessionId } = await req.json();
    if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });

    const { data: session, error } = await supabase
      .from("writing_2026_sessions")
      .select("id, user_id, test_id, raw_answers")
      .eq("id", sessionId)
      .maybeSingle();

    if (error || !session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    if (session.user_id !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const answers = session.raw_answers as Record<string, string>;
    const allText = Object.entries(answers)
      .map(([k, v]) => `[${k}]\n${v}`)
      .join("\n\n");

    if (!allText.trim()) return NextResponse.json({ error: "No answers to analyze" }, { status: 400 });

    // ?뚯뒪??援ъ“ 媛?몄삤湲?(?덉쑝硫??꾨＼?꾪듃 而⑦뀓?ㅽ듃???ы븿)
    let testContext = "";
    const { data: testRow } = await supabase
      .from("writing_tests")
      .select("label, payload")
      .eq("id", session.test_id)
      .maybeSingle();

    if (testRow?.payload) {
      const test = testRow.payload as WWritingTest2026;
      testContext = `## Test: ${testRow.label ?? session.test_id}\n` +
        test.items.map((item) => {
          if (item.taskKind === "email") {
            return `Task [${item.id}] Email Writing\nSituation: ${item.situation}\nPrompt: ${item.prompt}`;
          }
          if (item.taskKind === "academic_discussion") {
            return `Task [${item.id}] Academic Discussion\nContext: ${item.context}\nProfessor: ${item.professorPrompt}`;
          }
          if (item.taskKind === "micro_writing") {
            return `Task [${item.id}] Micro Writing\n` + item.prompts.map((p) => `  [${item.id}::${p.id}] ${p.prompt}`).join("\n");
          }
          return `Task [${item.id}] ${item.taskKind}`;
        }).join("\n\n");
    }

    const prompt = `You are an expert TOEFL Writing tutor providing detailed feedback and scoring to a Korean student.

${testContext}

## Student's Answers
${allText}

## Rubric & Scoring Guidelines

### Task 1: Build a Sentence (Max 10 points)
- Each of 10 items is 1 point (correct/incorrect)
- Score out of 10

### Task 2: Email Writing (Max 30 points)
Criteria:
- Word Count (0-5 pts): 100-120 words = 5pts, 80-99 or 121-150 = 3pts, <79 or >150 = 1pt
- Format & Structure (0-10 pts): Perfect format = 10, mostly correct = 7, basic but lacking = 4, inappropriate = 1
- Content & Coherence (0-10 pts): Reflects situation perfectly = 10, mostly matches = 7, basic with inconsistency = 4, inappropriate = 1
- Grammar & Expression (0-5 pts): No errors = 5, 2-3 minor errors = 3, multiple errors = 1

### Task 3: Academic Discussion (Max 30 points)
Criteria:
- Word Count (0-5 pts): 120+ = 5, 100-119 = 3, <100 = 1
- Thesis Clarity (0-10 pts): Clear & strong = 10, mostly clear = 7, unclear = 4, absent = 1
- Evidence & Development (0-10 pts): 2+ strong evidences = 10, has evidence = 7, lacks evidence = 4, none = 1
- Grammar & Expression (0-5 pts): No errors, academic = 5, 2-3 minor errors = 3, multiple errors = 1

## Output Format

Please provide feedback in Korean with the following JSON-compatible structure:

### SCORES (JSON)
{
  "task1_score": <number 0-10>,
  "task2_score": <number 0-30>,
  "task3_score": <number 0-30>,
  "total_score": <auto-calculated>
}

### 1. ?꾩껜 ?됯? (Overall Assessment)
?꾨컲?곸씤 Writing ?섏?怨?媛뺤젏/?쎌젏??2-3臾몄옣?쇰줈 ?됯??섏꽭??

### 2. Email Writing ?쇰뱶諛?(Task 2)
- ?⑥뼱 ?? [count] ?⑥뼱 ??[?먯닔] ??- ?뺤떇 & 援ъ“: [?쇰뱶諛? ??[?먯닔] ??- ?댁슜 & ?쇨??? [?쇰뱶諛? ??[?먯닔] ??- 臾몃쾿 & ?쒗쁽: [?쇰뱶諛? ??[?먯닔] ??
### 3. Academic Discussion ?쇰뱶諛?(Task 3)
- ?⑥뼱 ?? [count] ?⑥뼱 ??[?먯닔] ??- ?쇱젏 紐낇솗?? [?쇰뱶諛? ??[?먯닔] ??- 洹쇨굅 & 諛쒖쟾: [?쇰뱶諛? ??[?먯닔] ??- 臾몃쾿 & ?쒗쁽: [?쇰뱶諛? ??[?먯닔] ??
### 4. 臾몃쾿 & ?쒗쁽 ?ㅻ쪟 (Grammar & Expression Errors)
二쇱슂 臾몃쾿 ?ㅻ쪟瑜??섏뿴?섏꽭??
- ?ㅻ쪟: [wrong] ???섏젙: [correct] (?ㅻ챸)

### 5. ?댄쐶 & ?쒗쁽 媛쒖꽑 (Vocabulary & Expression Improvements)
???먯뿰?ㅻ읇嫄곕굹 ?숈닠?곸씤 ?쒗쁽?쇰줈 媛쒖꽑??遺遺꾩쓣 ?쒖븞?섏꽭??

### 6. ?듭떖 媛쒖꽑 ?ъ씤??(Key Improvement Points)
?ㅼ쓬 踰?Writing???꾪븳 3媛吏 ?듭떖 媛쒖꽑 ?ы빆??援ъ껜?곸쑝濡??쒖떆?섏꽭??

Be specific, encouraging, and practical. Keep English examples in English.`;

    const message = await anthropic.messages.create({
      model: getPremiumModel(),
      max_tokens: 2048,
      thinking: { type: "adaptive" },
      messages: [{ role: "user", content: prompt }],
    });
    void logAnthropicUsage("writing/ai-feedback", "claude-opus-4-8", message.usage);

    const feedbackText = message.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { type: "text"; text: string }).text)
      .join("\n");

    // ?먯닔 ?뚯떛
    let scores = { task1_score: 0, task2_score: 0, task3_score: 0, total_score: 0 };
    const jsonMatch = feedbackText.match(/\{[\s\S]*?"task1_score"[\s\S]*?\}/);
    if (jsonMatch) {
      try {
        scores = JSON.parse(jsonMatch[0]);
      } catch (e) {
        console.warn("Failed to parse scores from feedback");
      }
    }

    await supabase
      .from("writing_2026_sessions")
      .update({
        meta: {
          ai_feedback: feedbackText,
          ai_feedback_at: new Date().toISOString(),
          scores: {
            task1: scores.task1_score,
            task2: scores.task2_score,
            task3: scores.task3_score,
            total: scores.total_score,
          },
        },
      })
      .eq("id", sessionId);

    return NextResponse.json({
      feedback: feedbackText,
      scores: {
        task1: scores.task1_score,
        task2: scores.task2_score,
        task3: scores.task3_score,
        total: scores.total_score,
      },
    });
  } catch (err) {
    console.error("writing ai-feedback error", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}


