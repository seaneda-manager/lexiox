export const dynamic = "force-dynamic";

// apps/web/app/api/admin/updated-listening/jrms/review-quality/route.ts
//
// app/api/admin/updated-reading/review-quality/route.ts??"AI ?숈깮 ?섎Ⅴ?뚮굹媛 ?뺣떟??紐⑤Ⅸ 梨?// ?ㅼ젣濡???대낫?? ?⑦꽩??Listening 以묓븰 ?명듃?⑹쑝濡??댁떇. ?ㅻ뵒?ㅻ뒗 ?쇰툝由ъ떆 ?댁쟾 ?④퀎??// ?꾩쭅 ?놁쑝誘濡?transcript ?띿뒪??+ 臾명빆??洹몃?濡?二쇨퀬 blind濡??寃??쒕떎.

import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { logAnthropicUsage } from "@/lib/ai/logAnthropicUsage";

export const runtime = "nodejs";
export const maxDuration = 180;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "placeholder" });

type Grade = "ms1" | "ms2" | "ms3";
type Level = "low" | "mid" | "high";

const GRADE_LABEL: Record<Grade, string> = { ms1: "以?", ms2: "以?", ms3: "以?" };
const LEVEL_LABEL: Record<Level, string> = { low: "?섏쐞沅?, mid: "?쒖?", high: "?곸쐞沅? };

function personaDescription(grade: Grade, level: Level): string {
  const gradeText = GRADE_LABEL[grade];
  if (level === "low") return `${gradeText} ${LEVEL_LABEL.low} ?숈깮. 湲곗큹 ?댄쐶? 吏㏃? 臾몄옣? ?뚯븘?ｌ?留? 臾몄옣??湲몄뼱吏嫄곕굹 ?⑥텞?곸씤 ?쒗쁽???섏삤硫??먯＜ ?볦묩?덈떎. ?ｊ린 ?띾룄瑜??곕씪媛湲?踰낆감?⑸땲??`;
  if (level === "high") return `${gradeText} ${LEVEL_LABEL.high} ?숈깮. ???숇뀈 ?댄쐶쨌臾몃쾿??嫄곗쓽 ???뺣땲?? ?몃??뺣낫??異붾줎 臾몄젣???遺遺?留욏엳吏留? ?꾩＜ 誘몃쵖???섏븰?ㅼ뿉?쒕뒗 媛???ㅼ닔?⑸땲??`;
  return `${gradeText} ${LEVEL_LABEL.mid} ?섏????쒖??곸씤 ?숈깮. ???숇뀈 援먯쑁怨쇱젙 ?댄쐶쨌臾몃쾿??臾대━ ?놁씠 ?곕씪媛吏留? ?⑥텞 ?섎?쨌異붾줎 臾몄젣??湲?臾몄옣?먯꽌??媛???룰컝由쎈땲??`;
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
      ? `\n??\n${q.tableData.headers.join(" | ")}\n${q.tableData.rows.map((r: string[]) => r.join(" | ")).join("\n")}`
      : "";
    return {
      trackId: tr.id,
      number: q?.number ?? i + 1,
      label: `${i + 1}踰?(${tr.taskKind})`,
      prompt: `?ㅽ겕由쏀듃:\n${tr.transcript}\n${tableText}\n\n吏덈Ц: ${q?.stem}\n${choicesText}`,
    };
  });
}

function buildPersonaPrompt(grade: Grade, level: Level, blindTracks: BlindTrack[]): string {
  const tracksText = blindTracks
    .map((bt) => `=== ${bt.label} (trackId="${bt.trackId}") ===\n${bt.prompt}`)
    .join("\n\n");

  return `?뱀떊? 吏湲??ㅼ쓬 ?섎Ⅴ?뚮굹???ㅼ젣 ?숈깮 ??븷??留≪뒿?덈떎: ${personaDescription(grade, level)}

?꾨옒??以묓븰 ?곸뼱?ｊ린?됯? 臾명빆?ㅼ쓽 ?ㅽ겕由쏀듃? 臾몄젣?낅땲???먮옒???ㅻ뵒?ㅻ줈 ?ｌ?留?吏湲덉? ?띿뒪?몃줈 ?쒓났?⑸땲?????ㅼ젣 ?ｊ린 ?곹솴?대씪 媛?뺥븯怨? ???숈깮???ㅻ젰?쇰줈 ?먯뿰?ㅻ읇寃???대낫?몄슂. ?뺣떟??誘몃━ ?꾨뒗 泥숉븯吏 留먭퀬, ???덈꺼 ?숈깮?대씪硫??룰컝由?留뚰븳 怨녹뿉?쒕뒗 ?ㅼ젣濡??由ъ꽭??.

?숈떆??異쒖젣??愿?먯뿉??臾몄젣 ?먯껜??寃고븿???녿뒗吏??愿李고븯?몄슂:
- ?뺣떟??2媛??댁긽 洹몃윺??븳 ?좏깮吏
- ?ㅽ겕由쏀듃???녿뒗 ?댁슜??臾삳뒗 臾몄젣
- 遺?먯뿰?ㅻ윭???곸뼱 ?쒗쁽
- ???숇뀈/?덈꺼(${GRADE_LABEL[grade]} ${LEVEL_LABEL[level]})??鍮꾪빐 吏?섏튂寃??쎄굅???대젮??臾명빆
- 14踰덈쪟 ??臾명빆?대㈃, ?쒖? ?ㅽ겕由쏀듃 遺덉씪移섍? ?ㅼ젣濡?1怨노쭔 ?덈뒗吏(2怨??댁긽?대㈃ 寃고븿)

${tracksText}

媛?臾명빆??????듯븯?몄슂(A/B/C/D). 臾몄젣媛 ?덉쑝硫?problems???쒓뎅?대줈 吏㏐쾶 ?곸쑝?몄슂(?놁쑝硫?鍮?諛곗뿴).

諛섎뱶????JSON ?뺤떇?쇰줈留??묐떟?섏꽭???ㅻⅨ ?띿뒪?맞룹퐫?쒕툝濡??놁씠):
{
  "answers": [
    {"trackId": "...", "choice": "A", "problems": ["..."]},
    ...
  ],
  "overallProblems": ["?꾩껜?곸쑝濡??먮? 臾몄젣??(?놁쑝硫?鍮?諛곗뿴)"]
}`;
}

function scoreTracks(tracks: any[], blindTracks: BlindTrack[], modelAnswers: any[]) {
  return blindTracks.map((bt) => {
    const orig = tracks.find((t) => t.id === bt.trackId);
    const q = orig?.questions?.[0];
    const modelAnswer = modelAnswers.find((a: any) => a.trackId === bt.trackId) ?? {};
    const picked = String(modelAnswer.choice ?? "").trim().toUpperCase();
    const pickedIdx = picked.charCodeAt(0) - 65;
    const choices = q?.choices ?? [];
    const isRight = choices[pickedIdx]?.correct === true;
    const correctIdx = choices.findIndex((c: any) => c.correct);
    return {
      trackId: bt.trackId,
      label: bt.label,
      picked: modelAnswer.choice ?? "(臾댁쓳??",
      correctLetter: correctIdx >= 0 ? String.fromCharCode(65 + correctIdx) : "?",
      isRight,
      problems: Array.isArray(modelAnswer.problems) ? modelAnswer.problems : [],
    };
  });
}

export async function POST(req: Request) {
  try {
    const { tracks, grade, level } = (await req.json()) as { tracks: any[]; grade: Grade; level: Level };
    if (!Array.isArray(tracks) || tracks.length === 0) {
      return NextResponse.json({ ok: false, error: "tracks媛 ?꾩슂?⑸땲??" }, { status: 400 });
    }
    if (!grade || !GRADE_LABEL[grade]) {
      return NextResponse.json({ ok: false, error: "grade must be ms1 | ms2 | ms3" }, { status: 400 });
    }

    const blindTracks = buildBlindTracks(tracks);

    async function runPersona(personaLevel: Level) {
      const prompt = buildPersonaPrompt(grade, personaLevel, blindTracks);
      const message = await client.messages.create({
        model: getPremiumModel(),
        max_tokens: 6000,
        messages: [{ role: "user", content: prompt }],
      });
      void logAnthropicUsage(`admin/updated-listening/jrms/review-quality:${grade}_${personaLevel}`, "claude-sonnet-4-6", message.usage);

      const raw = (message.content[0] as any).text as string;
      const jsonStart = raw.indexOf("{");
      const jsonEnd = raw.lastIndexOf("}");
      if (jsonStart === -1 || jsonEnd === -1) throw new Error(`${personaLevel} ?섎Ⅴ?뚮굹 ?묐떟?먯꽌 JSON??李얠쓣 ???놁뒿?덈떎.`);
      const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));

      return {
        results: scoreTracks(tracks, blindTracks, parsed.answers ?? []),
        overallProblems: Array.isArray(parsed.overallProblems) ? parsed.overallProblems : [],
      };
    }

    const [low, mid, high] = await Promise.all([runPersona("low"), runPersona("mid"), runPersona("high")]);

    const accuracy = (r: { results: { isRight: boolean }[] }) =>
      r.results.length === 0 ? 0 : r.results.filter((x) => x.isRight).length / r.results.length;

    return NextResponse.json({
      ok: true,
      grade,
      level,
      report: { low, mid, high },
      summary: {
        lowAccuracy: accuracy(low),
        midAccuracy: accuracy(mid),
        highAccuracy: accuracy(high),
      },
    });
  } catch (err: any) {
    console.error("LISTENING-JRMS-REVIEW-QUALITY ERROR", err);
    return NextResponse.json({ ok: false, error: err?.message ?? "Unknown error" }, { status: 500 });
  }
}


