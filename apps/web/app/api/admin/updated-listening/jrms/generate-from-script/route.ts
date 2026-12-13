export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { randomUUID } from "crypto";
import { shuffleAllChoicesInPayload } from "@/lib/utils/validateAnswerDistribution";

export const runtime = "nodejs";
export const maxDuration = 180;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "placeholder" });

type Grade = "ms1" | "ms2" | "ms3";
type Level = "low" | "mid" | "high";

const GRADE_LABEL: Record<Grade, string> = { ms1: "Grade 1", ms2: "Grade 2", ms3: "Grade 3" };

const LEVEL_GUIDANCE: Record<Grade, Record<Level, string>> = {
  ms1: {
    low: "Vocabulary 600-900, simple sentences 6-10 words, explicit clues, slow pace.",
    mid: "Vocabulary 900-1200, mixed simple/complex 8-14 words, standard difficulty.",
    high: "Vocabulary 1200-1500, complex sentences 10-16 words, requires inference.",
  },
  ms2: {
    low: "Vocabulary 1000-1300, sentences 10-14 words, varied tenses.",
    mid: "Vocabulary 1300-1600, complex 12-16 words, 50% complex sentences, good distractors.",
    high: "Vocabulary 1600-1900, 14-18 words, implicit meaning items.",
  },
  ms3: {
    low: "Vocabulary 1500-1800, 13-17 words, multiple complex sentences.",
    mid: "Vocabulary 1800-2100, 15-19 words, relative/participle phrases, more inference.",
    high: "Vocabulary 2100-2400, 16-20 words, high school entrance level.",
  },
};

interface GeneratedTrack {
  number: number;
  taskKind: "conversation" | "choose_response";
  title?: string;
  transcript: string;
  stem: string;
  choices: { text: string; correct: boolean }[];
  tableData?: { headers: string[]; rows: string[][] } | null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      referenceScript?: string;
      grade?: Grade;
      level?: Level;
      title?: string;
    };

    const referenceScript = body.referenceScript?.trim();
    const grade = body.grade;
    const level = body.level;

    if (!referenceScript) {
      return NextResponse.json({ ok: false, error: "referenceScript is required" }, { status: 400 });
    }
    if (!grade || !GRADE_LABEL[grade]) {
      return NextResponse.json({ ok: false, error: "grade must be ms1 | ms2 | ms3" }, { status: 400 });
    }
    if (!level || !LEVEL_GUIDANCE[grade][level]) {
      return NextResponse.json({ ok: false, error: "level must be low | mid | high" }, { status: 400 });
    }

    const prompt = `Generate 20 original English listening questions at middle school level.
Grade: ${GRADE_LABEL[grade]}, Level: ${level}
${LEVEL_GUIDANCE[grade][level]}

Reference script (do not reproduce):
"""
${referenceScript}
"""

Requirements:
- 20 questions, questions 1-18 as "conversation", 19-20 as "choose_response"
- Each question has exactly 4 choices with 1 correct answer
- Return JSON only, no markdown:
{
  "tracks": [
    {
      "number": 1,
      "taskKind": "conversation",
      "title": "Title",
      "transcript": "Dialogue text",
      "stem": "Question",
      "choices": [{"text": "...", "correct": true}, {"text": "...", "correct": false}, {"text": "...", "correct": false}, {"text": "...", "correct": false}],
      "tableData": null
    }
  ]
}`;

    const stream = client.messages.stream({
      model: "claude-sonnet-4-6",
      max_tokens: 16000,
      messages: [{ role: "user", content: prompt }],
    });
    const message = await stream.finalMessage();

    const raw = (message.content[0] as { type: string; text: string }).text.trim();
    const jsonStart = raw.indexOf("{");
    const jsonEnd = raw.lastIndexOf("}");
    const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as { tracks: GeneratedTrack[] };

    if (!Array.isArray(parsed.tracks) || parsed.tracks.length !== 20) {
      return NextResponse.json(
        { ok: false, error: `Expected 20 questions, got ${parsed.tracks?.length ?? 0}` },
        { status: 500 }
      );
    }

    const tracks = parsed.tracks
      .sort((a, b) => a.number - b.number)
      .map((t) => {
        const choices = (t.choices ?? []).map((c) => ({
          id: randomUUID(),
          text: c.text ?? "",
          correct: c.correct === true,
        }));
        return {
          id: randomUUID(),
          taskKind: t.taskKind,
          title: t.title ?? `Question ${t.number}`,
          audioUrl: "",
          transcript: t.transcript ?? "",
          questions: [
            {
              id: randomUUID(),
              number: t.number,
              type: "detail" as const,
              stem: t.stem ?? "",
              choices,
              correctIndices: [] as number[],
              ...(t.tableData ? { tableData: t.tableData } : {}),
            },
          ],
        };
      });

    let bucketCounts = [0, 0, 0, 0];
    for (let attempt = 0; attempt < 30; attempt++) {
      shuffleAllChoicesInPayload(tracks.map((tr) => ({ questions: tr.questions })));
      for (const tr of tracks) {
        for (const q of tr.questions) {
          q.correctIndices = q.choices
            .map((c, i) => (c.correct ? i : -1))
            .filter((i) => i >= 0);
        }
      }
      bucketCounts = [0, 0, 0, 0];
      for (const tr of tracks) {
        const idx = tr.questions[0]?.correctIndices?.[0];
        if (idx !== undefined && idx >= 0) bucketCounts[idx]++;
      }
      const spread = Math.max(...bucketCounts) - Math.min(...bucketCounts);
      if (spread <= 3) break;
    }

    return NextResponse.json({
      ok: true,
      grade,
      level,
      title: body.title ?? `${GRADE_LABEL[grade]} Listening (${level})`,
      tracks,
    });
  } catch (err: any) {
    console.error("LISTENING-JRMS-GENERATE ERROR", err);
    return NextResponse.json({ ok: false, error: err?.message ?? "Unknown error" }, { status: 500 });
  }
}
