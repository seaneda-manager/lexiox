export const dynamic = 'force-dynamic';

import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { logAnthropicUsage } from "@/lib/ai/logAnthropicUsage";

export const runtime = "nodejs";
export const maxDuration = 180;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "placeholder" });

type PersonaKey = "beginner" | "advanced";

const PERSONA_LABEL: Record<PersonaKey, string> = {
  beginner: "珥덇툒",
  advanced: "怨좉툒",
};

const PERSONA_DESCRIPTION: Record<PersonaKey, string> = {
  beginner:
    "湲곗큹 臾몃쾿怨??댄쐶留??꾨뒗 珥덇툒 ?숈뒿?? ?대젮???⑥뼱??蹂듭옟??臾몄옣 援ъ“???먯＜ ?룰컝?ㅽ븯怨? 臾몃㎘ 異붾줎???쒗댙?덈떎.",
  advanced:
    "?곷떦???ㅻ젰??媛뽰텣 怨좉툒 ?숈뒿?먯씠吏留?理쒓퀬湲??먯뼱誘??섏?)? ?꾨떃?덈떎. ?遺遺꾩쓽 臾몄젣瑜?? ???덉?留?誘몃쵖???섏븰?ㅻ굹 ?꾩＜ ?대젮???댄쐶?먯꽌???ㅼ닔?????덉뒿?덈떎.",
};

interface BlindItem {
  itemId: string;
  taskKind: string;
  label: string;
  prompt: string;
  answerKind: "blanks" | "choices";
  expectedCount: number;
}

function buildBlindItems(items: any[]): BlindItem[] {
  return items.map((item, i) => {
    if (item.taskKind === "complete_words") {
      return {
        itemId: item.id,
        taskKind: item.taskKind,
        label: `Complete the Words #${i + 1}`,
        prompt: `?⑤씫 (鍮덉뭏? __ 濡??쒖떆?? order ?쒖꽌?濡?珥?${item.blanks?.length ?? 0}媛?:\n${item.paragraphHtml}`,
        answerKind: "blanks",
        expectedCount: item.blanks?.length ?? 0,
      };
    }
    const questions = item.questions ?? [];
    const passageText = item.taskKind === "academic_passage" ? item.passageHtml : item.contentHtml;
    const qText = questions
      .map(
        (q: any, qi: number) =>
          `Q${qi + 1}. ${q.stem}\n${(q.choices ?? [])
            .map((c: any, ci: number) => `${String.fromCharCode(65 + ci)}. ${c.text}`)
            .join("\n")}`
      )
      .join("\n\n");
    return {
      itemId: item.id,
      taskKind: item.taskKind,
      label: `${item.taskKind === "academic_passage" ? "Academic Passage" : "Daily Life"} #${i + 1}`,
      prompt: `吏臾?\n${passageText}\n\n臾몄젣:\n${qText}`,
      answerKind: "choices",
      expectedCount: questions.length,
    };
  });
}

function buildPersonaPrompt(persona: PersonaKey, blindItems: BlindItem[]): string {
  const itemsText = blindItems
    .map((bi, i) => `=== ITEM ${i} (${bi.label}, id="${bi.itemId}") ===\n${bi.prompt}`)
    .join("\n\n");

  return `?뱀떊? 吏湲?${PERSONA_LABEL[persona]} ?섏????ㅼ젣 ?숈깮 ??븷??留≪뒿?덈떎: ${PERSONA_DESCRIPTION[persona]}

?꾨옒 由щ뵫 臾몄젣?ㅼ쓣 ???숈깮???ㅻ젰?쇰줈 ?ㅼ젣濡???대낫?몄슂. ?뺣떟??誘몃━ ?꾨뒗 泥숉븯吏 留먭퀬, ???덈꺼 ?숈깮?대씪硫??먯뿰?ㅻ읇寃??由?留뚰븳 怨녹뿉?쒕뒗 ?ㅼ젣濡??由ъ꽭??

?숈떆??異쒖젣??愿?먯뿉??臾몄젣 ?먯껜???댁긽???녿뒗吏??愿李고븯?몄슂. ??
- complete_words: 臾몃㎘留뚯쑝濡쒕뒗 ?뺣떟???뺤떊?????녿뒗 鍮덉뭏, 遺?먯뿰?ㅻ윭???⑥뼱 ?좏깮
- daily_life/academic: ?뺣떟??2媛??댁긽 洹몃윺??븳 ?좏깮吏, 吏臾몄뿉 ?녿뒗 ?댁슜??臾삳뒗 臾몄젣, 遺?먯뿰?ㅻ윭???곸뼱, ???덈꺼??鍮꾪빐 ?덈Т ?쎄굅???대젮??臾몄젣

${itemsText}

媛?ITEM??????듯븯?몄슂. complete_words??blankGuesses(鍮덉뭏 order ?쒖꽌?濡? 媛?鍮덉뭏???섎㉧吏 遺遺?異붿륫), 洹??몃뒗 choiceAnswers(臾몄젣 ?쒖꽌?濡?A/B/C/D)瑜?梨꾩슦?몄슂. 臾몄젣媛 ?덉쑝硫?problems???쒓뎅?대줈 吏㏐쾶 ?곸쑝?몄슂 (?놁쑝硫?鍮?諛곗뿴).

諛섎뱶????JSON ?뺤떇?쇰줈留??묐떟?섏꽭??(?ㅻⅨ ?띿뒪???놁씠, 肄붾뱶釉붾줉 ?놁씠):
{
  "items": [
    {"itemId": "...", "blankGuesses": ["?⑥뼱議곌컖1", "..."], "choiceAnswers": [], "problems": ["..."]},
    {"itemId": "...", "blankGuesses": [], "choiceAnswers": ["A", "B"], "problems": []}
  ],
  "overallProblems": ["?꾩껜?곸쑝濡??먮? 臾몄젣??(?놁쑝硫?鍮?諛곗뿴)"]
}`;
}

function scoreItems(items: any[], blindItems: BlindItem[], modelItems: any[]) {
  return blindItems.map((bi) => {
    const orig = items.find((it) => it.id === bi.itemId);
    const modelItem = modelItems.find((mi: any) => mi.itemId === bi.itemId) ?? {};

    if (bi.answerKind === "blanks") {
      const guesses: string[] = Array.isArray(modelItem.blankGuesses) ? modelItem.blankGuesses : [];
      const blanks = orig?.blanks ?? [];
      let correct = 0;
      const details = blanks.map((b: any, i: number) => {
        const guess = String(guesses[i] ?? "").trim().toLowerCase();
        const actual = String(b.correctToken ?? "").trim().toLowerCase();
        const isRight = guess.length > 0 && guess === actual;
        if (isRight) correct++;
        return { order: b.order, guess: guesses[i] ?? "(臾댁쓳??", correct: b.correctToken, isRight };
      });
      return {
        itemId: bi.itemId,
        label: bi.label,
        taskKind: bi.taskKind,
        total: blanks.length,
        correct,
        details,
        problems: Array.isArray(modelItem.problems) ? modelItem.problems : [],
      };
    }

    const answers: string[] = Array.isArray(modelItem.choiceAnswers) ? modelItem.choiceAnswers : [];
    const questions = orig?.questions ?? [];
    let correct = 0;
    const details = questions.map((q: any, i: number) => {
      const picked = String(answers[i] ?? "").trim().toUpperCase();
      const choices = q.choices ?? [];
      const pickedIdx = picked.charCodeAt(0) - 65;
      const isRight = choices[pickedIdx]?.isCorrect === true;
      if (isRight) correct++;
      const correctIdx = choices.findIndex((c: any) => c.isCorrect);
      return {
        question: i + 1,
        picked: answers[i] ?? "(臾댁쓳??",
        correct: correctIdx >= 0 ? String.fromCharCode(65 + correctIdx) : "?",
        isRight,
      };
    });
    return {
      itemId: bi.itemId,
      label: bi.label,
      taskKind: bi.taskKind,
      total: questions.length,
      correct,
      details,
      problems: Array.isArray(modelItem.problems) ? modelItem.problems : [],
    };
  });
}

export async function POST(req: Request) {
  try {
    const { items } = (await req.json()) as { items: any[] };
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ ok: false, error: "items媛 ?꾩슂?⑸땲??" }, { status: 400 });
    }

    const blindItems = buildBlindItems(items);

    async function runPersona(persona: PersonaKey) {
      const prompt = buildPersonaPrompt(persona, blindItems);
      const message = await client.messages.create({
        model: getPremiumModel(),
        max_tokens: 8000,
        messages: [{ role: "user", content: prompt }],
      });
      void logAnthropicUsage(`admin/updated-reading/review-quality:${persona}`, "claude-sonnet-4-6", message.usage);

      const raw = (message.content[0] as any).text as string;
      const jsonStart = raw.indexOf("{");
      const jsonEnd = raw.lastIndexOf("}");
      if (jsonStart === -1 || jsonEnd === -1) throw new Error(`${PERSONA_LABEL[persona]} 由щ럭 ?묐떟?먯꽌 JSON??李얠쓣 ???놁뒿?덈떎.`);
      const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));

      return {
        results: scoreItems(items, blindItems, parsed.items ?? []),
        overallProblems: Array.isArray(parsed.overallProblems) ? parsed.overallProblems : [],
      };
    }

    const [beginner, advanced] = await Promise.all([runPersona("beginner"), runPersona("advanced")]);

    return NextResponse.json({ ok: true, report: { beginner, advanced } });
  } catch (err: any) {
    console.error("REVIEW-QUALITY ERROR", err);
    return NextResponse.json({ ok: false, error: err?.message ?? "Unknown error" }, { status: 500 });
  }
}


