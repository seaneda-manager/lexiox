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

type Bucket = 'build_sentence' | 'email' | 'academic';

const BUCKETS: Bucket[] = ['build_sentence', 'email', 'academic'];

const FALLBACK: Record<Bucket, string[]> = {
  build_sentence: ['Daily conversation', 'Shopping scenario', 'Travel planning'],
  email: ['Course inquiry', 'Appointment request', 'Problem report'],
  academic: ['Research topic', 'Study group organization', 'Project collaboration'],
};

const KIND_LABEL: Record<Bucket, string> = {
  build_sentence:
    'shared everyday situation for 10 short Build-a-Sentence items',
  email:
    'situation for writing a short email to a professor or office',
  academic:
    'academic context for collaborative project or research',
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      bucket?: Bucket;
      count?: number;
      inspiration?: boolean;
    };

    const bucket = body.bucket || 'build_sentence';
    const count = Math.min(body.count || 1, 5);
    const useInspiration = body.inspiration !== false;

    if (!BUCKETS.includes(bucket)) {
      return NextResponse.json({ ok: false, error: 'Invalid bucket' }, { status: 400 });
    }

    let topics = [...FALLBACK[bucket]];

    if (useInspiration) {
      try {
        const sb = getServiceSupabase();
        const { data } = await sb.from('topic_pool').select('topic').limit(10);
        if (data && data.length > 0) {
          topics = data.map((t: any) => t.topic || '').filter(Boolean);
        }
      } catch {}
    }

    if (topics.length === 0) {
      topics = FALLBACK[bucket];
    }

    const selectedTopics = topics.slice(0, count);
    const prompt = `Generate ${count} writing prompts for ${KIND_LABEL[bucket]}.
Make each prompt specific, interesting, and appropriate for the context.
Return JSON only: {"topics": ["topic1", "topic2", ...]}`;

    const stream = client.messages.stream({
      model: getPremiumModel(),
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    });
    const message = await stream.finalMessage();

    try {
      const raw = (message.content[0] as { type: string; text: string }).text;
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.topics)) {
          return NextResponse.json({
            ok: true,
            topics: parsed.topics.slice(0, count),
          });
        }
      }
    } catch {}

    return NextResponse.json({
      ok: true,
      topics: selectedTopics,
    });
  } catch (err: any) {
    console.error('Error generating topics:', err);
    return NextResponse.json(
      { ok: false, error: err?.message || 'Error' },
      { status: 500 }
    );
  }
}
