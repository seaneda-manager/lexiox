export const dynamic = "force-dynamic";

// apps/web/app/api/admin/updated-listening/jrms/publish/route.ts
//
// QA瑜??듦낵??以묓븰 Listening draft 20?몃옓??諛쏆븘??
// 1) ?몃옓蹂??ㅻ뵒??TTS) ?앹꽦 ??"M:"/"W:" ?쇰꺼??洹몃?濡??쎌? ?딅룄濡???щ? ?붿옄蹂꾨줈 履쇨컻??//    媛곴컖 ?ㅻⅨ 紐⑹냼由щ줈 ?⑹꽦?????섎굹濡??댁뼱遺숈씤??(generateDialogueSpeech)
// 2) ?몃옓蹂??명듃?뚯씠?뱀슜 modelNotes + 由ы뀗?섏슜 recallQuestion????踰덉쓽 AI ?몄텧濡?媛숈씠 ?앹꽦
// 3) listening_tests_2026??program='jr', grade, level濡????(湲곗〈 save/route.ts ?⑦꽩 ?뺤옣)

import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { randomUUID } from "crypto";
import { getServiceSupabase } from "@/lib/supabase/service";
import { generateDialogueSpeech, getGenderedVoiceId, type DialogueSegment } from "@/lib/elevenlabs/generate-speech";
import { logAnthropicUsage } from "@/lib/ai/logAnthropicUsage";

export const runtime = "nodejs";
export const maxDuration = 300;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "placeholder" });

type Grade = "ms1" | "ms2" | "ms3";
type Level = "low" | "mid" | "high";

/** "M: ...\nW: ...\n..." ?뺥깭??transcript瑜??붿옄蹂?????멸렇癒쇳듃濡?履쇨컿?? ?쇰꺼 ?녿뒗
 * 以?以꾨컮轅덈쭔 ?먯쓣 肉??댁뼱吏??諛쒗솕)? 吏곸쟾 ?멸렇癒쇳듃??遺숈씤?? */
function parseDialogue(transcript: string): DialogueSegment[] {
  const lines = (transcript ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const segments: DialogueSegment[] = [];
  for (const line of lines) {
    const m = line.match(/^([MW]):\s*(.+)$/);
    if (m) {
      segments.push({ speaker: m[1] as "M" | "W", text: m[2] });
    } else if (segments.length > 0) {
      segments[segments.length - 1].text += " " + line;
    } else {
      segments.push({ speaker: "M", text: line });
    }
  }
  return segments;
}

function buildNotesAndRecallPrompt(tracks: any[]): string {
  const itemsText = tracks
    .map((t) => {
      const q = t.questions[0];
      return `=== ${q.number}踰?(trackId="${t.id}") ===\n${t.transcript}`;
    })
    .join("\n\n");

  return `?꾨옒??以묓븰 ?곸뼱?ｊ린 20媛??몃옓???ㅽ겕由쏀듃?낅땲?? 媛??몃옓留덈떎 2媛吏瑜?留뚮뱾?댁＜?몄슂.

1) modelNotes: ?명듃?뚯씠???곗뒿??紐⑤쾾 ?명듃 2~4媛???ぉ(吏㏃? 援??ㅼ썙???꾩＜, ?꾩쟾??臾몄옣 ?꾨떂). ?? ["cheese+tomato pizza ?쒖븞諛쏆쓬", "?꾩묠 留롮씠 癒뱀뼱??諛곕?由?, "嫄곗젅??]
2) recallQuestion: ?ㅻ뵒?ㅻ? ???ㅼ? 吏곹썑 ?ъ껌痍??놁씠 諛붾줈 ?듯븯??"利됱떆 ?뚯긽" 臾몄젣 ???먮옒 臾몄젣(stem)????ㅻⅨ 愿???? ?몃??ы빆, ?붿옄 愿怨? ?곹솴)??臾삳뒗 ??吏덈Ц 1媛?+ ?좏깮吏 4媛??뺣떟 1媛?. ?먮옒 臾몄젣? ?묎컳??留뚮뱾吏 留덉꽭??

${itemsText}

諛섎뱶????JSON ?뺤떇?쇰줈留??묐떟?섏꽭???ㅻⅨ ?띿뒪?맞룹퐫?쒕툝濡??놁씠):
{
  "items": [
    {
      "trackId": "...",
      "modelNotes": ["...", "..."],
      "recallQuestion": {"stem": "...(?쒓뎅??", "choices": [{"text":"...","correct":true}, ...?뺥솗??4媛?}
    }
  ]
}`;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      tracks: any[];
      grade: Grade;
      level: Level;
      title?: string;
      testId?: string;
    };
    const { tracks, grade, level } = body;

    if (!Array.isArray(tracks) || tracks.length === 0) {
      return NextResponse.json({ ok: false, error: "tracks媛 ?꾩슂?⑸땲??" }, { status: 400 });
    }
    if (!grade || !level) {
      return NextResponse.json({ ok: false, error: "grade/level???꾩슂?⑸땲??" }, { status: 400 });
    }

    // 1) ?명듃?뚯씠??由ы뀗???꾨뱶瑜??ㅻ뵒???앹꽦怨?蹂묐젹濡?癒쇱? ?붿껌 (?띿뒪???몄텧?대씪 鍮좊쫫)
    const notesPromise = (async () => {
      const message = await client.messages.create({
        model: getPremiumModel(),
        max_tokens: 8000,
        messages: [{ role: "user", content: buildNotesAndRecallPrompt(tracks) }],
      });
      void logAnthropicUsage("admin/updated-listening/jrms/publish:notes-recall", "claude-sonnet-4-6", message.usage);
      const raw = (message.content[0] as any).text as string;
      const jsonStart = raw.indexOf("{");
      const jsonEnd = raw.lastIndexOf("}");
      const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as { items: any[] };
      return parsed.items ?? [];
    })();

    // 2) ?ㅻ뵒???앹꽦 ???몃옓留덈떎 ??щ? ?붿옄(M/W)蹂꾨줈 履쇨컻???쒕줈 ?ㅻⅨ 紐⑹냼由щ줈 ?⑹꽦 ???댁뼱遺숈씤??
    //    (?몃옓?쇰━???쒖감 泥섎━ ???멸렇癒쇳듃 ?몄텧源뚯? ?⑹튂硫??꾩껜 ?붿껌 ?섍? 留롮븘 ?덉씠?몃━諛뗭쓣 ?섍린 ?ъ?)
    const audioById = new Map<string, string>();
    const failedTrackIds: string[] = [];
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      const segments = parseDialogue(t.transcript);
      if (segments.length === 0) {
        failedTrackIds.push(t.id);
        continue;
      }
      const voiceIdBySpeaker = {
        M: getGenderedVoiceId("M", i),
        W: getGenderedVoiceId("W", i),
      };
      try {
        const { url } = await generateDialogueSpeech(segments, voiceIdBySpeaker, { modelId: "eleven_multilingual_v2" });
        audioById.set(t.id, url);
      } catch (err) {
        console.error(`[jrms/publish] audio generation failed for track ${t.id}:`, err);
        failedTrackIds.push(t.id);
      }
    }

    const notesItems = await notesPromise;
    const notesById = new Map(notesItems.map((it: any) => [it.trackId, it]));

    if (failedTrackIds.length > 0) {
      return NextResponse.json(
        { ok: false, error: `${failedTrackIds.length}媛??몃옓 ?ㅻ뵒???앹꽦 ?ㅽ뙣`, failedTrackIds },
        { status: 500 }
      );
    }

    const publishedTracks = tracks.map((t) => {
      const notes = notesById.get(t.id) as any;
      const choices = (notes?.recallQuestion?.choices ?? []).map((c: any) => ({
        id: randomUUID(),
        text: c.text ?? "",
        correct: c.correct === true,
      }));
      const audioUrl = audioById.get(t.id) ?? "";
      // choose_response 臾명빆? Task1QuestionScreen??question.audioUrl???쎈뒗???몃옓 ?섎굹??      // 臾명빆 ?섎굹肉먯씤 ???뚯씠?꾨씪?몄뿉?쒕뒗 ?몃옓 ?ㅻ뵒?ㅼ? ?숈씪???뚯씪??媛由ы궎硫??쒕떎).
      const questions =
        t.taskKind === "choose_response"
          ? t.questions.map((q: any) => ({ ...q, audioUrl }))
          : t.questions;
      return {
        ...t,
        audioUrl,
        questions,
        modelNotes: Array.isArray(notes?.modelNotes) ? notes.modelNotes : [],
        recallQuestion: notes?.recallQuestion
          ? { stem: notes.recallQuestion.stem ?? "", choices }
          : undefined,
      };
    });

    const testId = body.testId || randomUUID();
    const label = body.title || `LexiOX ${grade.toUpperCase()} ?ｊ린 (${level})`;

    const payload = {
      meta: {
        id: testId,
        label,
        examEra: "ibt_2026" as const,
        program: "jr" as const,
        grade,
        level,
      },
      modules: [
        { stage: 1 as const, items: publishedTracks },
        { stage: 2 as const, items: [] },
      ],
    };

    const sb = getServiceSupabase();
    const { data: existing } = await sb.from("listening_tests_2026").select("id").eq("id", testId).maybeSingle();

    const row = {
      id: testId,
      label,
      exam_era: "ibt_2026",
      program: "jr",
      grade,
      level,
      payload,
    };

    const { error } = existing
      ? await sb.from("listening_tests_2026").update(row).eq("id", testId)
      : await sb.from("listening_tests_2026").insert(row);

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

    // test_assignments.listening_test_id??(援?listening_tests瑜?李몄“?섎뒗 FK?쇱꽌
    // 諛곗젙???섎젮硫????뚯씠釉붿뿉??媛숈? id濡??됱씠 ?덉뼱???쒕떎 (save/route.ts? ?숈씪 愿濡).
    const { error: legacyError } = await sb.from("listening_tests").upsert(
      {
        id: testId,
        label,
        exam_era: "ibt_2026",
        content: payload,
        status: "active",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (legacyError) console.warn("listening_tests (legacy) upsert failed:", legacyError.message);

    return NextResponse.json({ ok: true, testId, grade, level, trackCount: publishedTracks.length });
  } catch (err: any) {
    console.error("LISTENING-JRMS-PUBLISH ERROR", err);
    return NextResponse.json({ ok: false, error: err?.message ?? "Unknown error" }, { status: 500 });
  }
}


