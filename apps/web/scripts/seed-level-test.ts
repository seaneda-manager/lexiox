#!/usr/bin/env node

/**
 * ?덈꺼 ?뚯뒪??臾몄젣???珥덇린 ?쒕뵫 (?몃옓 吏??.
 * grammar/vocab/reading 횞 ?대떦 ?몃옓???꾩껜 ?④퀎 媛?1臾명빆 + speaking/writing(以묎툒) 媛?1臾명빆.
 *
 * lib/level-test/generateQuestion.ts, lib/supabase/service.ts??`import "server-only"`媛 ?덉뼱
 * ??standalone ?ㅽ겕由쏀듃?먯꽌 吏곸젒 import?????녿떎 (Next ?쒕쾭 而⑦뀓?ㅽ듃 諛뽰뿉?쒕뒗 臾댁“嫄?throw).
 * 洹몃옒??媛숈? ?꾨＼?꾪듃/?쎌엯 濡쒖쭅???ш린???몃씪?몄쑝濡?蹂듭젣?덈떎 ???먮낯 濡쒖쭅??諛붾뚮㈃ ???ㅽ겕由쏀듃??媛숈씠 遊먯빞 ??
 *
 * Usage:
 * npx tsx scripts/seed-level-test.ts toefl
 * npx tsx scripts/seed-level-test.ts jr
 */

import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { createClient } from "@supabase/supabase-js";
import { getSectionDescriptor, levelLabel, TRACK_LEVELS, type Track, type Section, type SubLevel } from "../lib/level-test/proficiencyLevels";

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, "utf-8");
    envContent.split("\n").forEach((line) => {
      const idx = line.indexOf("=");
      if (idx === -1) return;
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (key && !key.startsWith("#")) process.env[key] = value;
    });
  }
}

loadEnv();

const svc = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "",
);
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "" });

const CHOICE_IDS = ["a", "b", "c", "d", "e"];

// generate-speech.ts??ELEVENLABS_API_KEY瑜?紐⑤뱢 top-level?먯꽌 ?쎌쑝誘濡? loadEnv() ?댄썑
// ?숈쟻 import濡?遺덈윭????쒕떎 (?뺤쟻 import??loadEnv()蹂대떎 癒쇱? ?됯??섏뼱 鍮??ㅻ? 罹≪쿂??.
let generateSpeech: typeof import("../lib/elevenlabs/generate-speech").generateSpeech;

type GeneratedQuestion = {
  prompt: string;
  passageText: string | null;
  choices: { text: string }[] | null;
  correctIndex: number | null;
  audioUrl?: string | null;
  topicLabel: string | null;
};

// lib/level-test/generateQuestion.ts??buildPrompt/generateLevelTestQuestion??洹몃?濡?蹂듭젣.
function buildPrompt(track: Track, section: Section, subLevel: SubLevel, topic: string, avoidTopics: string[]): string {
  const level = levelLabel(track, subLevel);
  const descriptor = getSectionDescriptor(track, subLevel, section);
  const topicLine = topic.trim() ? `二쇱젣/?뚯옱: ${topic.trim()}` : "二쇱젣/?뚯옱???먯쑀濡?쾶 ?뺥븯???숈뒿?먯뿉寃??λ?濡쒖슫 寃껋쑝濡?";
  const avoidLine = avoidTopics.length > 0
    ? `\n?대? ?ъ슜??二쇱젣?ㅼ씠??諛섎뱶???쇳븯?몄슂 (媛숈? ?뚯옱???몃Ъ, ?대줎???ㅼ떆 ?곗? 留덉꽭??: ${avoidTopics.join(", ")}`
    : "";

  const common = `?뱀떊? ?곸뼱 ?덈꺼 ?뚯뒪??臾몄젣瑜?留뚮뱶???꾨Ц 異쒖젣?먯엯?덈떎.
????덈꺼: ${level}
???덈꺼??${section} ?곸뿭 湲곗?: ${descriptor}
${topicLine}${avoidLine}

諛섎뱶?????덈꺼 湲곗???留욌뒗 ?쒖씠?꾨줈 留뚮뱶?몄슂 ???덈Т ?쎄굅???대젮?곕㈃ ???⑸땲??
JSON ?뺤떇?쇰줈留??묐떟?섏꽭?? ?ㅻⅨ ?띿뒪?몃뒗 ?덈? ?ы븿?섏? 留덉꽭??
JSON?먮뒗 ??긽 "topicLabel" ?꾨뱶瑜??ы븿?섏꽭??????臾명빆???뚯옱/二쇱젣瑜?3~6?⑥뼱??吏㏃? ?쒓뎅???쇰꺼濡??붿빟??寃?`;

  switch (section) {
    case "grammar":
      return `${common}\n\n臾몃쾿 媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. 鍮덉뭏???덈뒗 ?곸뼱 臾몄옣怨?4媛쒖쓽 蹂닿린, ?뺣떟 ?몃뜳?? 媛꾨떒???쒓뎅???댁꽕??留뚮뱶?몄슂.\nJSON: {"prompt":"鍮덉뭏____???덈뒗 ?곸뼱 臾몄옣","choices":["蹂닿린1","蹂닿린2","蹂닿린3","蹂닿린4"],"correctIndex":0,"explanation":"?쒓뎅???댁꽕 1以?,"topicLabel":"吏㏃? ?쇰꺼"}`;
    case "vocab":
      return `${common}\n\n?댄쐶 媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. ?곸뼱 ?⑥뼱瑜??ㅼ젣 臾몃㎘(吏㏃? ?곸뼱 臾몄옣) ?띿뿉???쒖떆?섍퀬, 洹??⑥뼱???살쑝濡?媛???곸젅??寃껋쓣 怨좊Ⅴ寃??섏꽭?? 蹂닿린???쒓뎅????4媛?\nJSON: {"prompt":"諛묒쨪 移??⑥뼱???살쑝濡?媛???곸젅??寃껋?? \\"...臾몄옣 ??word...\\"","choices":["??","??","??","??"],"correctIndex":0,"topicLabel":"吏㏃? ?쇰꺼 (?뚯뒪?명븯???⑥뼱)"}`;
    case "reading":
      return `${common}\n\n吏㏃? ?곸뼱 吏臾멸낵 ?댄빐??媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. 吏臾?湲몄씠? 臾몄옣 蹂듭옟?꾨뒗 諛섎뱶?????덈꺼 湲곗???留욎텛?몄슂.\nJSON: {"passageText":"?곸뼱 吏臾?(?덈꺼??留욌뒗 湲몄씠)","prompt":"臾몄젣 (?? What is the main idea of the passage?)","choices":["蹂닿린1","蹂닿린2","蹂닿린3","蹂닿린4"],"correctIndex":0,"topicLabel":"吏㏃? ?쇰꺼"}`;
    case "listening":
      return `${common}\n\nTTS(?뚯꽦 ?⑹꽦)濡??쏀옄 ?곸뼱 ?蹂멸낵 ?댄빐??媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. ?蹂몄? ??紐낆쓽 ?붿옄媛 留먰븯???덈궡諛⑹넚/吏㏃? 媛뺤쓽/?댁빞湲??뺤떇?쇰줈, ?먯뿰?ㅻ윭??援ъ뼱泥대줈 ?곌퀬 ?ㅼ젣濡??뚮━ ?댁뼱 ?쎌뿀?????댁깋?섏? ?딆븘???⑸땲?? 湲몄씠? 臾몄옣 蹂듭옟?꾨뒗 諛섎뱶?????덈꺼 湲곗???留욎텛?몄슂.\nJSON: {"script":"TTS濡??쎌쓣 ?곸뼱 ?蹂?(?덈꺼??留욌뒗 湲몄씠, 援ъ뼱泥?","prompt":"臾몄젣 (?? What is the speaker mainly talking about?)","choices":["蹂닿린1","蹂닿린2","蹂닿린3","蹂닿린4"],"correctIndex":0,"topicLabel":"吏㏃? ?쇰꺼"}`;
    case "speaking":
      return `${common}\n\n留먰븯湲??꾨＼?꾪듃 1媛쒕? 留뚮뱶?몄슂 (媛앷????꾨떂 ???숈깮?????꾨＼?꾪듃瑜?蹂닿퀬 ?곸뼱濡?留먰븯硫??뱀쓬?⑸땲??. ???덈꺼 ?숈깮???꾩쟾??留뚰븳 二쇱젣?, 紐?珥??뺣룄 留먰븯硫??섎뒗吏 ?쒓뎅?대줈 ?덈궡?섏꽭??\nJSON: {"prompt":"?쒓뎅???덈궡臾?+ ?곸뼱濡??듯빐????吏덈Ц/二쇱젣. ?? 'oo?????20珥??숈븞 ?곸뼱濡??ㅻ챸??蹂댁꽭?? (English prompt)'","topicLabel":"吏㏃? ?쇰꺼"}`;
    case "writing":
      return `${common}\n\n?곌린 ?꾨＼?꾪듃 1媛쒕? 留뚮뱶?몄슂 (?쒖닠?????숈깮?????꾨＼?꾪듃瑜?蹂닿퀬 ?곸뼱濡?湲???곷땲??. ???덈꺼??留욌뒗 二쇱젣? 遺꾨웾(?⑥뼱 ?????쒓뎅?대줈 ?덈궡?섏꽭??\nJSON: {"prompt":"?쒓뎅???덈궡臾?+ ?곸뼱 ?묐Ц 二쇱젣. ?? '?ㅼ쓬 二쇱젣?????3~5臾몄옣?쇰줈 ?곸뼱濡???蹂댁꽭?? (English prompt)'","topicLabel":"吏㏃? ?쇰꺼"}`;
    default:
      throw new Error(`Unsupported section: ${section}`);
  }
}

async function generateLevelTestQuestion(track: Track, section: Section, subLevel: SubLevel, avoidTopics: string[]): Promise<GeneratedQuestion> {
  const prompt = buildPrompt(track, section, subLevel, "", avoidTopics);
  const message = await anthropic.messages.create({
    model: getPremiumModel(),
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });
  const raw = (message.content[0] as any).text as string;
  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd === -1) throw new Error("No JSON found in Claude response");
  const payload = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));

  const topicLabel: string | null = payload.topicLabel ?? null;

  if (section === "speaking" || section === "writing") {
    return { prompt: payload.prompt, passageText: null, choices: null, correctIndex: null, topicLabel };
  }

  const choices: { text: string }[] = (payload.choices ?? []).map((text: string) => ({ text }));
  const correctText = choices[payload.correctIndex]?.text;
  const shuffled = [...choices].sort(() => Math.random() - 0.5);
  const correctIndex = shuffled.findIndex((c) => c.text === correctText);

  if (section === "listening") {
    const { url } = await generateSpeech(payload.script, { voiceIndex: Math.floor(Math.random() * 8) });
    return { prompt: payload.prompt, passageText: null, choices: shuffled, correctIndex, audioUrl: url, topicLabel };
  }

  return { prompt: payload.prompt, passageText: payload.passageText ?? null, choices: shuffled, correctIndex, topicLabel };
}

async function main() {
  const track = process.argv[2] as Track | undefined;
  if (!track || !TRACK_LEVELS[track]) {
    throw new Error(`Usage: npx tsx scripts/seed-level-test.ts <jr|middle|high|toefl> (got: ${track ?? "(none)"})`);
  }
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Missing env: ANTHROPIC_API_KEY");
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("Missing env: NEXT_PUBLIC_SUPABASE_URL");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Missing env: SUPABASE_SERVICE_ROLE_KEY");
  if (!process.env.ELEVENLABS_API_KEY) throw new Error("Missing env: ELEVENLABS_API_KEY");
  ({ generateSpeech } = await import("../lib/elevenlabs/generate-speech"));

  const levels = TRACK_LEVELS[track];
  const scoredJobs: { section: "grammar" | "vocab" | "reading" | "listening"; subLevel: SubLevel }[] = [];
  for (const section of ["grammar", "vocab", "reading", "listening"] as const) {
    for (const subLevel of levels) {
      scoredJobs.push({ section, subLevel });
    }
  }
  const openJobs: { section: "speaking" | "writing"; subLevel: SubLevel }[] = [
    { section: "speaking", subLevel: "mid" },
    { section: "writing", subLevel: "mid" },
  ];

  let ok = 0;
  let failed = 0;
  let skipped = 0;

  for (const job of [...scoredJobs, ...openJobs]) {
    const label = `${track}/${job.subLevel}/${job.section}`;
    try {
      const { count } = await svc
        .from("level_test_questions")
        .select("id", { count: "exact", head: true })
        .eq("track", track)
        .eq("section", job.section)
        .eq("sub_level", job.subLevel)
        .eq("generated_by_ai", true);
      if (count && count > 0) {
        console.log(`??툘  ${label}: ?대? 議댁옱, 嫄대꼫?`);
        skipped += 1;
        continue;
      }

      const { data: avoidRows } = await svc
        .from("level_test_questions")
        .select("topic_label")
        .eq("track", track)
        .eq("section", job.section)
        .not("topic_label", "is", null)
        .order("created_at", { ascending: false })
        .limit(30);
      const avoidTopics = [...new Set((avoidRows ?? []).map((r) => r.topic_label as string))];

      const q = await generateLevelTestQuestion(track, job.section, job.subLevel, avoidTopics);

      const { data: existing } = await svc
        .from("level_test_questions")
        .select("order_index")
        .eq("section", job.section)
        .order("order_index", { ascending: false })
        .limit(1);
      const nextOrder = ((existing ?? [])[0]?.order_index ?? 0) + 1;

      const isOpenResponse = job.section === "speaking" || job.section === "writing";
      const choicesPayload = isOpenResponse || !q.choices ? null : q.choices.map((c, i) => ({ id: CHOICE_IDS[i], text: c.text }));
      const correctChoiceId = isOpenResponse || q.correctIndex == null ? null : CHOICE_IDS[q.correctIndex] ?? null;

      const { error } = await svc.from("level_test_questions").insert({
        section: job.section,
        order_index: nextOrder,
        prompt: q.prompt,
        passage_text: q.passageText,
        audio_url: q.audioUrl ?? null,
        choices: choicesPayload,
        correct_choice_id: correctChoiceId,
        track,
        sub_level: job.subLevel,
        generated_by_ai: true,
        topic_label: q.topicLabel,
        is_active: true,
      });
      if (error) throw new Error(error.message);

      console.log(`??${label} [${q.topicLabel ?? "-"}]: ${q.prompt.slice(0, 60)}${q.prompt.length > 60 ? "?? : ""}`);
      ok += 1;
    } catch (e: any) {
      console.error(`??${label}: ${e?.message ?? e}`);
      failed += 1;
    }
  }

  console.log(`\n?꾨즺: ${ok}媛??깃났, ${skipped}媛?嫄대꼫?, ${failed}媛??ㅽ뙣`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


