export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { getServiceSupabase } from '@/lib/supabase/service';
import { buildInspirationBlock } from '@/lib/topicPool';
import { fetchTestPayloads } from '@/lib/topicPool/usedTopics';

export const runtime = 'nodejs';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

type TopicKind = 'conversation' | 'announcement' | 'lecture1' | 'lecture2';
type Bucket = 'conversation' | 'announcement' | 'lecture';
type Tier = 'module1' | 'hard' | 'easy';

const KIND_TO_BUCKET: Record<TopicKind, Bucket> = {
  conversation: 'conversation',
  announcement: 'announcement',
  lecture1: 'lecture',
  lecture2: 'lecture',
};

// DB????λ맂 湲곗〈 ?쒗뿕?ㅼ뿉??bucket(conversation/announcement/lecture)蹂꾨줈 ?대? ?곗씤 二쇱젣 議고쉶
async function getExistingTopicsByBucket(): Promise<Record<Bucket, string[]>> {
  const sb = getServiceSupabase();
  const payloads = await fetchTestPayloads(sb, 'listening_tests_2026');

  const result: Record<Bucket, string[]> = { conversation: [], announcement: [], lecture: [] };

  for (const payload of payloads as any[]) {
    // ?ㅼ젣 留뚮뱾?댁쭊 ?ㅽ겕由쏀듃 ?쒕ぉ???λ????ｋ뒗??usedTopics媛 ?녿뒗 ????λ텇쨌?낅젰怨??щ씪吏?寃쎌슦 ?鍮?.
    const kindToBucket: Record<string, Bucket> = { conversation: 'conversation', announcement: 'announcement', academic_talk: 'lecture' };
    const items = [
      ...(payload?.modules ?? []).flatMap((m: any) => m?.items ?? []),
      ...(payload?.stage2Pool?.hard?.items ?? []),
      ...(payload?.stage2Pool?.easy?.items ?? []),
    ];
    for (const it of items) {
      const b = kindToBucket[it?.taskKind];
      const t = typeof it?.title === 'string' ? it.title.trim() : '';
      if (b && t && !/^(title|\.\.\.)$/i.test(t)) result[b].push(t);
    }
    for (const bucket of ['conversation', 'announcement', 'lecture'] as Bucket[]) {
      const used = payload?.meta?.usedTopics?.[bucket] as string[] | undefined;
      if (used) result[bucket].push(...used.filter(Boolean));
    }
    // ?덇굅??payload ?명솚
    if (payload?.meta) {
      if (payload.meta.conversationTopic) result.conversation.push(payload.meta.conversationTopic);
      if (payload.meta.announcementTopic) result.announcement.push(payload.meta.announcementTopic);
      if (payload.meta.lectureTopic1) result.lecture.push(payload.meta.lectureTopic1);
      if (payload.meta.lectureTopic2) result.lecture.push(payload.meta.lectureTopic2);
    }
  }
  return result;
}

async function callClaudeForTopics(prompt: string): Promise<any> {
  const message = await anthropic.messages.create({
    model: getPremiumModel(),
    max_tokens: 800,
    messages: [{ role: 'user', content: prompt }],
  });

  const content = message.content[0];
  if (content.type !== 'text') {
    throw new Error('Unexpected response type from Claude');
  }

  try {
    return JSON.parse(content.text);
  } catch (e) {
    console.error('Failed to parse topics:', content.text);
    throw new Error('Failed to parse topic suggestions from Claude');
  }
}

// ?? 湲곗〈: kind ?⑥쐞(4媛吏) 媛쒕퀎 ?꾨뱶 異붿쿇 ??????????????????????????????

async function suggestTopics(kind: TopicKind, existingTopics: string[]): Promise<string[]> {
  const kindLabel: Record<TopicKind, string> = {
    conversation: 'Campus Conversation',
    announcement: 'Campus Announcement',
    lecture1: 'Academic Lecture',
    lecture2: 'Academic Lecture',
  };

  const prompt = `You are an expert TOEFL iBT Listening content creator. Generate 4-5 diverse, realistic topic ideas for "${kindLabel[kind]}".

Existing topics to avoid (must NOT be similar):
${existingTopics.length > 0 ? existingTopics.map(t => `- ${t}`).join('\n') : '(none)'}

Requirements:
- Each topic should be 3-8 words, specific and realistic
- Vary across different fields (STEM, humanities, social sciences, etc.)
- Make them diverse and interesting for college students
${kind === 'announcement' ? '' : buildInspirationBlock(kind === 'conversation' ? 'conversation' : 'lecture', 5, 'en', existingTopics)}
- Return ONLY a JSON array of strings, no markdown or explanations
- Example format: ["Library checkout system", "Climate change research", "Student wellness programs"]

Generate ${Math.max(4, 5 - existingTopics.length)} new topic suggestions:`;

  const topics = await callClaudeForTopics(prompt);
  if (!Array.isArray(topics)) {
    throw new Error('Expected array of topics');
  }
  return topics.filter((t) => typeof t === 'string' && t.trim().length > 0);
}

// ?? ?좉퇋: tier ?⑥쐞(module1/hard/easy) ?쇨큵 異붿쿇 ???????????????????????
// ?ㅼ젣 臾몄젣 ?앹꽦(generate/route.ts)??module1/hard/easy 3洹몃９?쇰줈 ?섎돇??// ?쒕줈 ?ㅻⅨ ?꾨＼?꾪듃濡??앹꽦?섎뒗 寃껉낵 ?숈씪?섍쾶, 二쇱젣 異붿쿇??洹몃９ ?⑥쐞濡?// ??踰덉뿉 諛쏆븘??"?꾩껜 二쇱젣 ?먮룞梨꾩슦湲?媛 ?꾨뱶蹂??쒖감 ?몄텧(理쒕? 10?? ???// 3???몄텧濡??앸굹?꾨줉 ?쒕떎. Announcement??Module 2 Hard/Easy媛 怨듭쑀?섎?濡?// hard ?몄텧?먯꽌 ?④퍡 諛쏅뒗??

async function suggestTopicsForTier(
  tier: Tier,
  existingByBucket: Record<Bucket, string[]>
): Promise<{ conversation?: string[]; announcement?: string[]; lecture?: string[] }> {
  const avoidBlock = (bucket: Bucket) =>
    existingByBucket[bucket].length > 0
      ? existingByBucket[bucket].map((t) => `- ${t}`).join('\n')
      : '(none)';

  if (tier === 'module1') {
    const prompt = `You are an expert TOEFL iBT Listening content creator. This is for Module 1 (baseline, administered to all students).

Generate exactly ONE topic idea each for:
1. A campus Conversation
2. A campus Announcement
3. An Academic Lecture

Avoid topics similar to these already-used ones:
Conversation: ${avoidBlock('conversation')}
Announcement: ${avoidBlock('announcement')}
Lecture: ${avoidBlock('lecture')}

Requirements:
- Each topic should be 3-8 words, specific and realistic
- Suitable as a baseline-difficulty item (not too advanced)
${buildInspirationBlock('conversation', 3, 'en', existingByBucket.conversation)}${buildInspirationBlock('lecture', 3, 'en', existingByBucket.lecture)}
- Return ONLY JSON, no markdown or explanation, in this exact shape:
{"conversation": "...", "announcement": "...", "lecture": "..."}`;

    const result = await callClaudeForTopics(prompt);
    return {
      conversation: result.conversation ? [result.conversation] : [],
      announcement: result.announcement ? [result.announcement] : [],
      lecture: result.lecture ? [result.lecture] : [],
    };
  }

  if (tier === 'hard') {
    const prompt = `You are an expert TOEFL iBT Listening content creator. This is for Module 2 - Hard branch (harder difficulty tier, shown to higher-scoring students).

Generate exactly TWO Academic Lecture topics and TWO Campus Announcement topics (the announcement topics are shared between the Hard and Easy branches).

Avoid topics similar to these already-used ones:
Lecture: ${avoidBlock('lecture')}
Announcement: ${avoidBlock('announcement')}

Requirements:
- Each topic should be 3-8 words, specific and realistic
- Lecture topics should be genuinely advanced/academic (STEM, humanities, social science)
- Vary the two lecture topics across different fields
${buildInspirationBlock('lecture', 4, 'en', existingByBucket.lecture)}
- Return ONLY JSON, no markdown or explanation, in this exact shape:
{"lecture": ["...", "..."], "announcement": ["...", "..."]}`;

    const result = await callClaudeForTopics(prompt);
    return {
      lecture: Array.isArray(result.lecture) ? result.lecture.slice(0, 2) : [],
      announcement: Array.isArray(result.announcement) ? result.announcement.slice(0, 2) : [],
    };
  }

  // tier === 'easy'
  const prompt = `You are an expert TOEFL iBT Listening content creator. This is for Module 2 - Easy branch (easier difficulty tier, shown to lower-scoring students). Announcement topics for this branch are shared with the Hard branch and generated separately, so do NOT include announcements here.

Generate exactly THREE campus Conversation topics.

Avoid topics similar to these already-used ones:
Conversation: ${avoidBlock('conversation')}

Requirements:
- Each topic should be 3-8 words, specific and realistic
- Everyday campus-life scenarios (housing, registration, clubs, dining, etc.)
- Vary the three topics so they don't overlap in theme
${buildInspirationBlock('conversation', 5, 'en', existingByBucket.conversation)}
- Return ONLY JSON, no markdown or explanation, in this exact shape:
{"conversation": ["...", "...", "..."]}`;

  const result = await callClaudeForTopics(prompt);
  return {
    conversation: Array.isArray(result.conversation) ? result.conversation.slice(0, 3) : [],
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      kind?: string;
      tier?: Tier;
      avoid?: string[];
    };

    const manualAvoid = Array.isArray(body.avoid)
      ? body.avoid.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];

    // ?? tier ?⑥쐞(module1/hard/easy) ?쇨큵 異붿쿇 ??
    if (body.tier) {
      if (!['module1', 'hard', 'easy'].includes(body.tier)) {
        return NextResponse.json(
          { ok: false, error: 'Invalid tier. Must be one of: module1, hard, easy' },
          { status: 400 }
        );
      }

      const existingByBucket = await getExistingTopicsByBucket();
      for (const bucket of ['conversation', 'announcement', 'lecture'] as Bucket[]) {
        existingByBucket[bucket] = Array.from(
          new Set([...existingByBucket[bucket], ...manualAvoid])
        );
      }

      const topics = await suggestTopicsForTier(body.tier, existingByBucket);
      return NextResponse.json({ ok: true, tier: body.tier, topics });
    }

    // ?? 湲곗〈: kind ?⑥쐞 媛쒕퀎 ?꾨뱶 異붿쿇 ??
    const { kind } = body;
    if (!kind || !['conversation', 'announcement', 'lecture1', 'lecture2'].includes(kind)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid kind. Must be one of: conversation, announcement, lecture1, lecture2' },
        { status: 400 }
      );
    }

    const existingByBucket = await getExistingTopicsByBucket();
    const bucket = KIND_TO_BUCKET[kind as TopicKind];
    const uniqueTopics = Array.from(new Set([...existingByBucket[bucket], ...manualAvoid]));

    const suggestions = await suggestTopics(kind as TopicKind, uniqueTopics);

    return NextResponse.json({
      ok: true,
      suggestions,
      existingCount: uniqueTopics.length,
    });
  } catch (err: any) {
    console.error('SUGGEST TOPICS ERROR:', err);
    return NextResponse.json(
      { ok: false, error: err?.message ?? 'Unknown error' },
      { status: 500 }
    );
  }
}


