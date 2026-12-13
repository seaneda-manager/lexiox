export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { getServiceSupabase } from '@/lib/supabase/service';
import { buildInspirationBlock } from '@/lib/topicPool';

export const runtime = 'nodejs';
export const maxDuration = 30;

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

type Bucket = 'listen_repeat' | 'interview';

const BUCKETS: Bucket[] = ['listen_repeat', 'interview'];

// AI ?몄텧???ㅽ뙣?덉쓣 ?뚮쭔 ?곕뒗 ?대갚. ?뺤긽 寃쎈줈?먯꽌???곗? ?딅뒗??
const FALLBACK: Record<Bucket, string[]> = {
  listen_repeat: ['?꾩꽌愿 ?댁슜 ?덈궡', '湲곗닕???앺솢 議곗뼵', '罹좏띁???ъ뼱', '?섍컯?좎껌 ?덉감'],
  interview: ['?⑤씪??援먯쑁???μ젏怨??⑥젏', '湲곗닠???멸컙愿怨꾩뿉 誘몄튂???곹뼢', '?꾪넻臾명솕??蹂댁〈'],
};

const KIND_LABEL: Record<Bucket, string> = {
  listen_repeat:
    'a realistic campus or everyday situation for a Listen-and-Repeat task (the student repeats sentences someone in that situation would say)',
  interview:
    'an open-ended opinion topic for a spoken interview task (the student answers 4 questions of increasing depth)',
};

/** ??λ맂 紐⑤뱺 Speaking ?쒗뿕?먯꽌 ?대? ?뚮퉬??二쇱젣瑜?紐⑥??? */
async function collectUsedTopics(bucket: Bucket): Promise<string[]> {
  const sb = getServiceSupabase();
  const { data, error } = await sb.from('speaking_tests').select('payload');
  if (error) throw error;

  const used: string[] = [];
  for (const row of data ?? []) {
    const payload = row.payload as any;

    // ?좉퇋: ?앹꽦 ??湲곕줉??usedTopics
    const recorded = payload?.usedTopics?.[bucket] as string[] | undefined;
    if (recorded) used.push(...recorded.filter(Boolean));

    // ?덇굅?? usedTopics媛 ?녿뜕 ?쒖젅 ??λ텇? ?섏씠濡쒕뱶?먯꽌 ?섏쭦?대궦??
    if (!recorded) {
      if (bucket === 'interview') {
        const interview = payload?.tasks?.find((t: any) => t.type === 'interview');
        const topic = interview?.questions?.[0]?.topic;
        if (topic) used.push(topic);
      } else {
        const lr = payload?.tasks?.find((t: any) => t.type === 'listen_repeat');
        if (lr?.situation) used.push(lr.situation);
      }
    }
  }
  return Array.from(new Set(used));
}

async function suggest(bucket: Bucket, existing: string[], count: number): Promise<string[]> {
  const prompt = `You are an expert Updated TOEFL Speaking content creator. Suggest ${count} topic ideas for ${KIND_LABEL[bucket]}.

Topics already used (yours must NOT be similar to any of these):
${existing.length ? existing.map((t) => `- ${t}`).join('\n') : '(none)'}

Requirements:
- Write each topic in Korean, 3-10 characters or a short Korean phrase, to match the existing set
- Each topic must be specific enough to generate content from, not a broad category
- Vary the situations and domains; do not cluster around one theme
${buildInspirationBlock(bucket === 'interview' ? 'speakingQ2' : 'conversation', 4, 'ko')}
- Return ONLY a JSON array of strings, no markdown, no explanation`;

  const message = await client.messages.create({
    model: getPremiumModel(),
    max_tokens: 500,
    messages: [{ role: 'user', content: prompt }],
  });

  const content = message.content[0];
  if (content.type !== 'text') throw new Error('Unexpected response type from Claude');

  const start = content.text.indexOf('[');
  const end = content.text.lastIndexOf(']');
  const topics = JSON.parse(content.text.slice(start, end + 1));
  if (!Array.isArray(topics)) throw new Error('Expected array of topics');

  return topics.filter((t): t is string => typeof t === 'string' && t.trim().length > 0);
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const bucket = (searchParams.get('bucket') ?? 'interview') as Bucket;

  if (!BUCKETS.includes(bucket)) {
    return NextResponse.json(
      { ok: false, error: `Invalid bucket. Must be one of: ${BUCKETS.join(', ')}` },
      { status: 400 },
    );
  }

  // listen_repeat? ?섎굹留??먮룞 ?좏깮, interview??怨좊? ???덇쾶 ?щ윭 媛?
  const count = bucket === 'listen_repeat' ? 4 : 3;

  try {
    const existing = await collectUsedTopics(bucket);
    const suggestions = await suggest(bucket, existing, count);

    return NextResponse.json({
      ok: true,
      suggestions,
      topic: suggestions[0],
      recommended: suggestions[0],
      existingCount: existing.length,
    });
  } catch (e: any) {
    // 二쇱젣 異붿쿇??留됲????쒗뿕 ?앹꽦 ?먯껜瑜?紐??섍쾶 ?섎뒗 嫄?怨쇳븳 ?ㅽ뙣??
    // ?대갚??二쇰릺 ?대뼡 寃쎈줈濡??붾뒗吏???뚮젮以??
    console.error('SPEAKING SUGGEST TOPICS ERROR:', e);
    const fallback = FALLBACK[bucket].slice(0, count);
    return NextResponse.json({
      ok: true,
      fallback: true,
      error: e?.message ?? 'Unknown error',
      suggestions: fallback,
      topic: fallback[0],
      recommended: fallback[0],
      existingCount: 0,
    });
  }
}


