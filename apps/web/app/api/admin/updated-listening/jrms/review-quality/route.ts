export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { logAnthropicUsage } from "@/lib/ai/logAnthropicUsage";

export const runtime = "nodejs";
export const maxDuration = 180;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "placeholder" });

type Grade = "ms1" | "ms2" | "ms3";
type Level = "low" | "mid" | "high";

const GRADE_LABEL: Record<Grade, string> = { ms1: "Grade 1", ms2: "Grade 2", ms3: "Grade 3" };
const LEVEL_LABEL: Record<Level, string> = { low: "Low", mid: "Mid", high: "High" };

function personaDescription(grade: Grade, level: Level): string {
  const gradeText = GRADE_LABEL[grade];
  if (level === "low") return `${gradeText} ${LEVEL_LABEL.low} student. Understands basic vocabulary and short sentences, but struggles with longer sentences and implicit expressions.`;
  if (level === "high") return `${gradeText} ${LEVEL_LABEL.high} student. Knows almost all vocabulary and grammar for this grade. Usually correct on detail and inference questions, but sometimes makes mistakes on subtle nuances.`;
  return `${gradeText} ${LEVEL_LABEL.mid} level student. Follows curriculum vocabulary/grammar without difficulty, but sometimes confused by implicit meaning or complex sentences.`;
}

interface BlindTrack {
  trackId: string;
  number: number;
  label: string;
  prompt: string;
}

function buildBlindTracks(tracks: any[]): BlindTrack[] {
  return tracks.map((tr, i) => {
    const q = tr.questions?.[0];
    const choicesText = (q?.choices ?? [])
      .map((c: any, ci: number) => `${String.fromCharCode(65 + ci)}. ${c.text}`)
      .join("\n");
    const tableText = q?.tableData
      ? `\nTable:\n${q.tableData.headers.join(" | ")}\n${q.tableData.rows.map((r: string[]) => r.join(" | ")).join("\n")}`
      : "";
    return {
      trackId: tr.id,
      number: q?.number ?? i + 1,
      label: `Q${i + 1} (${tr.taskKind})`,
      prompt: `Transcript:\n${tr.transcript}\n\nQuestion:\n${q?.stem}\n\nChoices:\n${choicesText}${tableText}`,
    };
  });
}

interface ReviewResult {
  trackId: string;
  studentAnswerIndex: number;
  isCorrect: boolean;
  confidence: number;
  reasoning: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      tracks: any[];
      grade?: Grade;
      level?: Level;
    };

    const { tracks, grade = "ms2", level = "mid" } = body;

    if (!Array.isArray(tracks) || tracks.length === 0) {
      return NextResponse.json({ ok: false, error: "tracks array required" }, { status: 400 });
    }

    const blindTracks = buildBlindTracks(tracks);
    const persona = personaDescription(grade as Grade, level as Level);

    const prompt = `You are an English middle school student at ${GRADE_LABEL[grade as Grade]} ${LEVEL_LABEL[level as Level]} level.
Your profile: ${persona}

Below are listening questions. Try to answer them as this student would, without looking at the answer key.
For each question, choose ONE answer (A, B, C, or D) based on what you understand.
Return JSON only:
{
  "results": [
    {
      "trackId": "id",
      "studentAnswerIndex": 0,
      "confidence": 0.8,
      "reasoning": "explanation"
    }
  ]
}

QUESTIONS:
${blindTracks.map((bt) => `${bt.label}\n${bt.prompt}`).join("\n\n---\n\n")}`;

    const stream = client.messages.stream({
      model: "claude-sonnet-4-6",
      max_tokens: 4000,
      messages: [{ role: "user", content: prompt }],
    });
    const message = await stream.finalMessage();

    if (message.usage) {
      logAnthropicUsage("review-quality-jrms", message.usage.input_tokens, message.usage.output_tokens);
    }

    const raw = (message.content[0] as { type: string; text: string }).text.trim();
    const jsonStart = raw.indexOf("{");
    const jsonEnd = raw.lastIndexOf("}");
    const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as { results: ReviewResult[] };

    const results = (parsed.results ?? []).map((r) => ({
      trackId: r.trackId,
      studentAnswerIndex: Math.max(0, Math.min(3, r.studentAnswerIndex ?? 0)),
      isCorrect:
        tracks
          .find((t) => t.id === r.trackId)
          ?.questions?.[0]?.correctIndices?.includes(
            tracks.find((t) => t.id === r.trackId)?.questions?.[0]?.correctIndices?.[0]
          ) ?? false,
      confidence: Math.max(0, Math.min(1, r.confidence ?? 0.5)),
      reasoning: (r.reasoning ?? "").slice(0, 500),
    }));

    return NextResponse.json({
      ok: true,
      grade,
      level,
      persona,
      results,
    });
  } catch (err: any) {
    console.error("REVIEW-QUALITY-JRMS ERROR", err);
    return NextResponse.json({ ok: false, error: err?.message ?? "Unknown error" }, { status: 500 });
  }
}
