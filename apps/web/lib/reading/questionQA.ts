/**
 * ?덈줈 ?앹꽦??Reading 臾명빆???먮룞 寃利?+ ?뺣떟 洹쇨굅 臾몄옣 珥덉븞.
 *
 * 1) ?뺣떟??媛?ㅼ쭊 ?곹깭?먯꽌 AI媛 臾몄젣瑜?"?ㅼ떆 ?쇰떎"(釉붾씪?몃뱶 ???.
 * 2) ?뺣떟 ?ㅼ? 媛숈쑝硫?verified, ?ㅻⅤ硫???踰??????蹂??ㅼ뿉???ㅻⅤ硫?"?뺣떟 ?섏떖(key_mismatch)".
 * 3) 寃利??듦낵 臾명빆?먮쭔 洹쇨굅 臾몄옣(吏臾??먮Ц ?몄슜)??draft濡?遺숈씤??
 *    (?뺣떟???섏떖?섎뒗 臾명빆??洹쇨굅???섎せ??蹂닿린瑜??룸컺移⑦븯誘濡?遺숈씠吏 ?딄퀬 solverEvidence濡쒕쭔 蹂닿?)
 * 4) 紐⑤뱺 寃곌낵??臾명빆??meta.qa ???④꺼 ?좎깮??寃???붾㈃?먯꽌 遺덉씪移?臾명빆??癒쇱? 蹂????덇쾶 ?쒕떎.
 *
 * ?앹꽦 ?ㅽ뙣濡??댁뼱吏吏 ?딅룄濡??몄텧遺?먯꽌 try/catch濡?媛먯떬?? ??紐⑤뱢? payload瑜?吏곸젒 ?섏젙(mutate)?쒕떎.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { htmlToPlain, quoteExistsInPassage } from "@/lib/reading/evidence";
import type { REvidence } from "@/models/reading/types";
import { getPremiumModel } from "@/lib/ai/models";

type QRef = { q: any; passagePlain: string };

export type QAStats = {
  checked: number;
  verified: number;
  mismatched: number;
  skipped: number;
  errors: number;
};

const SKIP_TYPES = new Set(["insertion", "summary"]);
const isCorrect = (c: any) => c?.isCorrect === true || c?.is_correct === true;

function collect(node: any, out: QRef[]): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach((n) => collect(n, out));
    return;
  }
  if ((node.taskKind === "academic_passage" || node.taskKind === "daily_life") && Array.isArray(node.questions)) {
    const html = node.taskKind === "academic_passage" ? node.passageHtml : node.contentHtml;
    const passagePlain = htmlToPlain(html ?? "");
    for (const q of node.questions) out.push({ q, passagePlain });
  }
  if (Array.isArray(node.items)) collect(node.items, out);
  if (Array.isArray(node.modules)) collect(node.modules, out);
  if (node.stage2Pool) {
    collect(node.stage2Pool.hard, out);
    collect(node.stage2Pool.easy, out);
  }
}

function parseJson(text: string): any | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

async function solveBlind(client: Anthropic, ref: QRef): Promise<{ idx: number; quotes: string[] } | null> {
  const { q, passagePlain } = ref;
  const choices = (q.choices ?? []) as any[];
  const questionsText = `QUESTION: ${q.stem}

CHOICES:
${choices.map((c, i) => `${String.fromCharCode(65 + i)}. ${c.text}`).join("\n")}

Reply with JSON only:
{"answer":"A|B|C|D","evidence":[{"quote":"<1-2 sentences copied EXACTLY, word for word, from the passage that prove your answer>"}]}`;

  const msg = await client.messages.create({
    model: getPremiumModel(),
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text" as const,
            text: `You are taking a TOEFL reading test. Answer using ONLY the passage.\n\nPASSAGE:\n${passagePlain}`,
            cache_control: { type: "ephemeral" as const },
          },
          {
            type: "text" as const,
            text: questionsText,
          },
        ],
      },
    ],
  });
  const text = msg.content[0]?.type === "text" ? msg.content[0].text : "";
  const parsed = parseJson(text);
  const letter = String(parsed?.answer ?? "").trim().toUpperCase().charAt(0);
  const idx = letter.charCodeAt(0) - 65;
  if (!(idx >= 0 && idx < choices.length)) return null;
  const quotes: string[] = (parsed?.evidence ?? [])
    .map((e: any) => String(e?.quote ?? "").trim())
    .filter((qt: string) => qt && quoteExistsInPassage(passagePlain, qt))
    .slice(0, 2);
  return { idx, quotes };
}

async function runPool<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    })
  );
}

/** payload(紐⑤뱢 1/2 ?대뒓 ?뺥깭?? ?덉쓽 吏臾명삎 臾명빆??寃利앺븯怨?洹쇨굅 珥덉븞??遺숈씤?? */
export async function verifyQuestionsAndAttachEvidence(payload: unknown, client: Anthropic): Promise<QAStats> {
  const refs: QRef[] = [];
  collect(payload, refs);
  const stats: QAStats = { checked: 0, verified: 0, mismatched: 0, skipped: 0, errors: 0 };

  await runPool(refs, 4, async (ref) => {
    const { q } = ref;
    const choices = (q.choices ?? []) as any[];
    const keyIdx = choices.findIndex(isCorrect);
    if (SKIP_TYPES.has(q.type) || choices.length < 2 || keyIdx < 0 || choices.filter(isCorrect).length !== 1) {
      stats.skipped++;
      return;
    }
    try {
      let attempts = 1;
      let res = await solveBlind(client, ref);
      if (res && res.idx !== keyIdx) {
        attempts = 2; // ?ㅽ깘 以꾩씠湲? ??踰????낅┰?곸쑝濡????蹂몃떎
        const second = await solveBlind(client, ref);
        if (second && second.idx === keyIdx) res = second;
      }
      if (!res) {
        stats.errors++;
        return;
      }
      stats.checked++;
      const verified = res.idx === keyIdx;
      q.meta = {
        ...(q.meta ?? {}),
        qa: { keyVerified: verified, solverChoice: res.idx, attempts, checkedAt: new Date().toISOString() },
      };
      if (verified) {
        stats.verified++;
        if (res.quotes.length > 0) {
          q.explanation = {
            ...(q.explanation ?? {}),
            evidence: res.quotes.map((quote) => ({ quote, status: "draft", source: "ai" } as REvidence)),
          };
        }
      } else {
        stats.mismatched++;
        q.meta.qa.solverEvidence = res.quotes; // 李멸퀬???숈깮?먭쾶 ?몄텧 ????
      }
    } catch {
      stats.errors++;
    }
  });
  return stats;
}


