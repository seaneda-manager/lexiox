/**
 * ?덈줈 ?앹꽦??Listening 臾명빆???뺣떟 釉붾씪?몃뱶 寃利?
 *
 * ?ㅽ겕由쏀듃(transcript)留?蹂닿퀬 AI媛 臾몄젣瑜?"?ㅼ떆 ?쇰떎". ?뺣떟 ?ㅼ? ?ㅻⅤ硫???踰??????蹂??ㅼ뿉?? * ?ㅻⅤ硫?q.meta.qa.keyVerified=false 濡??쒖떆??寃????癒쇱? 蹂닿쾶 ?쒕떎.
 * (?ㅼ젣 ?곗씠??媛먯궗?먯꽌 ?ㅺ? ??댁쭊 臾명빆???뚯뒪?몃떦 理쒕? ?덈컲源뚯? ?섏삩 ?곸씠 ?덉뼱 異붽?????2026-11-13)
 * ?뺣떟 ?쒖떆媛 ?섎굹???녿뒗 臾명빆? solver ?듭쑝濡??꾩떆 ?ㅻ? ?몄슦怨?meta.qa.keySource='solver' 濡??쒖떆?쒕떎.
 * ?몄텧遺?먯꽌 try/catch濡?媛먯떥 ?앹꽦 ?먯껜???ㅽ뙣?섏? ?딄쾶 ?쒕떎. payload瑜?吏곸젒 ?섏젙?쒕떎.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from "@/lib/ai/models";

export type ListeningQAStats = { checked: number; verified: number; mismatched: number; keyFilled: number; errors: number };

type Ref = { q: any; transcript: string; kind: string };

const isCorrect = (c: any) => c?.correct === true || c?.isCorrect === true;

function collect(items: any[], out: Ref[]): void {
  for (const item of items ?? []) {
    for (const q of item?.questions ?? []) {
      const transcript = item.taskKind === "choose_response" ? q.transcript : item.transcript;
      if (transcript && Array.isArray(q.choices) && q.choices.length >= 2) out.push({ q, transcript, kind: item.taskKind });
    }
  }
}

async function solve(client: Anthropic, ref: Ref): Promise<number | null> {
  const { q, transcript, kind } = ref;
  const stem = q.stem?.trim() || "Choose the most natural and appropriate response to what you heard.";
  const questionsText = `QUESTION: ${stem}

CHOICES:
${q.choices.map((c: any, i: number) => `${String.fromCharCode(65 + i)}. ${c.text}`).join("\n")}

Reply with JSON only: {"answer":"A|B|C|D"}`;

  const msg = await client.messages.create({
    model: getPremiumModel(),
    max_tokens: 60,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text" as const,
            text: `You are taking the TOEFL Listening section (${kind}). Answer using ONLY the transcript.\n\nTRANSCRIPT:\n${transcript}`,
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
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const idx = String(JSON.parse(m[0]).answer ?? "").trim().toUpperCase().charCodeAt(0) - 65;
    return idx >= 0 && idx < q.choices.length ? idx : null;
  } catch {
    return null;
  }
}

async function pool<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    })
  );
}

/** trackGroups: ?앹꽦???몃옓 諛곗뿴??module1/hard/easy). */
export async function verifyListeningQuestions(trackGroups: any[][], client: Anthropic): Promise<ListeningQAStats> {
  const refs: Ref[] = [];
  trackGroups.forEach((g) => collect(g, refs));
  const stats: ListeningQAStats = { checked: 0, verified: 0, mismatched: 0, keyFilled: 0, errors: 0 };

  await pool(refs, 6, async (ref) => {
    const { q } = ref;
    const keyIdx = q.choices.findIndex(isCorrect);
    try {
      let pick = await solve(client, ref);
      if (pick == null) {
        stats.errors++;
        return;
      }
      if (keyIdx >= 0 && pick !== keyIdx) {
        const second = await solve(client, ref); // ?ㅽ깘 以꾩씠湲? ?낅┰?곸쑝濡???踰???        if (second === keyIdx) pick = second;
      }
      stats.checked++;
      if (keyIdx < 0) {
        q.choices.forEach((c: any, i: number) => (c.correct = i === pick));
        q.meta = { ...(q.meta ?? {}), qa: { keyVerified: false, keySource: "solver", checkedAt: new Date().toISOString() } };
        stats.keyFilled++;
        return;
      }
      const verified = pick === keyIdx;
      q.meta = { ...(q.meta ?? {}), qa: { keyVerified: verified, solverChoice: pick, checkedAt: new Date().toISOString() } };
      if (verified) stats.verified++;
      else stats.mismatched++;
    } catch {
      stats.errors++;
    }
  });
  return stats;
}


