export const dynamic = "force-dynamic";
export const maxDuration = 300;

// apps/web/app/api/admin/updated-reading/evidence/route.ts
//
// ?뺣떟 洹쇨굅 臾몄옣: AI媛 珥덉븞(draft)??留뚮뱾怨??좎깮?섏씠 寃??approved)?쒕떎.
// - 洹쇨굅???쒗뿕 payload ??question.explanation.evidence ????ν븳???ㅽ궎留?蹂寃??놁쓬).
// - 梨꾩젏怨?臾닿????댁꽕 ?꾨뱶留??섏젙?섎?濡? ???API??"諛곗젙???쒗뿕 ?섏젙 遺덇?" ?좉툑? ?곸슜?섏? ?딅뒗??
// - AI媛 ?뚮젮以 ?몄슜臾몄? 吏臾??먮Ц???ㅼ젣濡??덈뒗吏 寃利앺븯怨? ?놁쑝硫?踰꾨┛???섍컖 諛⑹?).

import { NextResponse } from "next/server";
import { Anthropic } from "@anthropic-ai/sdk";
import { getServerSupabase } from "@/lib/supabase/server";
import { requireTeacherOrAdmin } from "@/lib/auth/requireTeacherOrAdmin";
import { htmlToPlain, quoteExistsInPassage } from "@/lib/reading/evidence";
import type { REvidence } from "@/models/reading/types";

type QRef = { q: any; passagePlain: string };

/** payload ?덉쓽 紐⑤뱺 吏臾명삎 臾명빆(Complete the Words ?쒖쇅)??紐⑥??? */
function collectQuestions(test: any): QRef[] {
  const out: QRef[] = [];
  const modules: any[] = [
    ...(test?.modules ?? []),
    test?.stage2Pool?.easy,
    test?.stage2Pool?.hard,
  ].filter(Boolean);
  for (const mod of modules) {
    for (const item of mod?.items ?? []) {
      if (item.taskKind !== "academic_passage" && item.taskKind !== "daily_life") continue;
      const html = item.taskKind === "academic_passage" ? item.passageHtml : item.contentHtml;
      const passagePlain = htmlToPlain(html ?? "");
      for (const q of item.questions ?? []) out.push({ q, passagePlain });
    }
  }
  return out;
}

const isCorrect = (c: any) => c?.isCorrect === true || c?.is_correct === true;

function extractJson(text: string): any | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

async function generateForQuestion(client: Anthropic, ref: QRef): Promise<string[]> {
  const { q, passagePlain } = ref;
  const choices = (q.choices ?? []) as any[];
  const correct = choices.find(isCorrect);
  const prompt = `You are helping a TOEFL teacher. Find the sentence(s) in the passage that give the evidence for the correct answer.

PASSAGE:
${passagePlain}

QUESTION (${q.type ?? "detail"}): ${q.stem}

CHOICES:
${choices.map((c, i) => `${String.fromCharCode(65 + i)}. ${c.text}${isCorrect(c) ? "   <-- CORRECT" : ""}`).join("\n")}

Rules:
- Return 1 or 2 quotes. Each quote must be copied EXACTLY, word for word, from the PASSAGE (one sentence or one clause; no ellipses, no paraphrase).
- Choose the text that a student must read to confirm the correct answer ("${correct?.text ?? ""}").
- Reply with JSON only: {"evidence":[{"quote":"..."}]}`;

  const msg = await client.messages.create({
    model: getPremiumModel(),
    max_tokens: 600,
    messages: [{ role: "user", content: prompt }],
  });
  const text = msg.content[0]?.type === "text" ? msg.content[0].text : "";
  const parsed = extractJson(text);
  const quotes: string[] = (parsed?.evidence ?? [])
    .map((e: any) => String(e?.quote ?? "").trim())
    .filter(Boolean);
  // 吏臾몄뿉 ?ㅼ젣濡??덈뒗 ?몄슜留??듦낵
  return quotes.filter((qt) => quoteExistsInPassage(passagePlain, qt)).slice(0, 2);
}

async function runPool<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

export async function POST(req: Request) {
  try {
    const { user } = await requireTeacherOrAdmin();
    const body = (await req.json().catch(() => null)) as any;
    const action = body?.action as "generate" | "review" | "set_correct" | undefined;
    const testId = body?.testId as string | undefined;
    if (!action || !testId) return NextResponse.json({ ok: false, error: "action, testId required" }, { status: 400 });

    const supabase = await getServerSupabase();
    const { data: row, error: loadErr } = await supabase
      .from("reading_tests_2026")
      .select("payload")
      .eq("id", testId)
      .maybeSingle();
    if (loadErr || !row?.payload) return NextResponse.json({ ok: false, error: "?쒗뿕??李얠쓣 ???놁뒿?덈떎." }, { status: 404 });

    const test = row.payload as any;
    const refs = collectQuestions(test);

    if (action === "generate") {
      const onlyMissing = body?.onlyMissing !== false;
      const targets = refs.filter(({ q }) => {
        if (q.type === "insertion" || q.type === "summary") return false; // 吏臾??꾩껜/?쎌엯 ?꾩튂 臾몄젣???⑥씪 洹쇨굅媛 ?녿떎
        const ev: REvidence[] = q.explanation?.evidence ?? [];
        return onlyMissing ? ev.length === 0 : !ev.some((e) => e.status === "approved");
      });

      const client = new Anthropic();
      let generated = 0;
      let failed = 0;
      await runPool(targets, 4, async (ref) => {
        try {
          const quotes = await generateForQuestion(client, ref);
          if (quotes.length === 0) { failed++; return; }
          ref.q.explanation = {
            ...(ref.q.explanation ?? {}),
            evidence: quotes.map((quote) => ({ quote, status: "draft", source: "ai" } as REvidence)),
          };
          generated++;
        } catch {
          failed++;
        }
      });

      if (generated > 0) {
        const { error } = await supabase
          .from("reading_tests_2026")
          .update({ payload: test, updated_at: new Date().toISOString() })
          .eq("id", testId);
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, generated, failed, total: targets.length });
    }

    if (action === "set_correct") {
      // ?뺣떟 ?ㅻ쪟 ?섏젙(愿由ъ옄 ?꾩슜). 洹쇨굅 寃??以??뺣떟怨?吏臾몄씠 異⑸룎?????대떎.
      // ?덉쟾?μ튂: ?꾩옱 ?뺣떟 ?꾩튂(expectedCurrentIndex)媛 留욎쓣 ?뚮쭔 諛붽씀怨? 蹂寃??대젰??meta.keyFix???④릿??
      const { role } = await requireTeacherOrAdmin();
      if (role !== "admin") return NextResponse.json({ ok: false, error: "?뺣떟 ?섏젙? 愿由ъ옄留??????덉뒿?덈떎." }, { status: 403 });
      const stemPrefix = String(body?.stemPrefix ?? "");
      const matches = refs.filter((r) => (body?.questionId ? r.q.id === body.questionId : stemPrefix && String(r.q.stem ?? "").startsWith(stemPrefix)));
      if (matches.length > 1) return NextResponse.json({ ok: false, error: "臾명빆???щ윭 媛??쇱튂?⑸땲?? questionId濡?吏?뺥빐 二쇱꽭??" }, { status: 409 });
      const target = matches[0];
      if (!target) return NextResponse.json({ ok: false, error: "臾명빆??李얠쓣 ???놁뒿?덈떎." }, { status: 404 });
      const choices = (target.q.choices ?? []) as any[];
      const newIdx = Number(body?.choiceIndex);
      const expectedIdx = Number(body?.expectedCurrentIndex);
      const curIdx = choices.findIndex(isCorrect);
      if (!Number.isInteger(newIdx) || newIdx < 0 || newIdx >= choices.length) {
        return NextResponse.json({ ok: false, error: "choiceIndex媛 ?щ컮瑜댁? ?딆뒿?덈떎." }, { status: 400 });
      }
      if (choices.filter(isCorrect).length !== 1 || curIdx !== expectedIdx) {
        return NextResponse.json({ ok: false, error: `?꾩옱 ?뺣떟???덉긽(${expectedIdx})怨??ㅻ쫭?덈떎(${curIdx}). 蹂寃쏀븯吏 ?딆븯?듬땲??` }, { status: 409 });
      }
      choices.forEach((c, i) => {
        if ("isCorrect" in c || !("is_correct" in c)) c.isCorrect = i === newIdx;
        if ("is_correct" in c) c.is_correct = i === newIdx;
      });
      target.q.meta = {
        ...(target.q.meta ?? {}),
        keyFix: { from: curIdx, to: newIdx, by: user.id, at: new Date().toISOString(), reason: String(body?.reason ?? "") },
      };
      const { error } = await supabase
        .from("reading_tests_2026")
        .update({ payload: test, updated_at: new Date().toISOString() })
        .eq("id", testId);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, from: curIdx, to: newIdx });
    }

    // action === "review": ?좎깮?섏씠 洹쇨굅瑜??섏젙/?뱀씤/諛섎젮
    const questionId = body?.questionId as string | undefined;
    const incoming = (body?.evidence ?? []) as { quote: string; status: REvidence["status"] }[];
    const ref = refs.find((r) => r.q.id === questionId);
    if (!ref) return NextResponse.json({ ok: false, error: "臾명빆??李얠쓣 ???놁뒿?덈떎." }, { status: 404 });

    const now = new Date().toISOString();
    const next: REvidence[] = [];
    for (const e of incoming) {
      const quote = String(e.quote ?? "").trim();
      if (!quote) continue;
      if (e.status === "approved" && !quoteExistsInPassage(ref.passagePlain, quote)) {
        return NextResponse.json({ ok: false, error: "吏臾몄뿉 ?녿뒗 臾몄옣? ?뱀씤?????놁뒿?덈떎. 吏臾몄뿉??洹몃?濡?蹂듭궗??二쇱꽭??" }, { status: 422 });
      }
      next.push({ quote, status: e.status, source: "teacher", reviewedAt: now, reviewedBy: user.id });
    }
    ref.q.explanation = { ...(ref.q.explanation ?? {}), evidence: next };
    const { error } = await supabase
      .from("reading_tests_2026")
      .update({ payload: test, updated_at: now })
      .eq("id", testId);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    const status = msg.startsWith("401") ? 401 : msg.startsWith("403") ? 403 : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}


