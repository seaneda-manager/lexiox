export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';
import Anthropic from '@anthropic-ai/sdk';
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface Choice {
  id: string;
  text: string;
  is_correct: boolean;
}

interface Question {
  id: string;
  number: number;
  stem: string;
  choices: Choice[];
}

/**
 * POST /api/admin/problem-bank/generate-daily-life
 *
 * Daily Life 臾몄젣 ?먮룞 ?앹꽦 (?대찓?? 怨듭?, SNS ??
 *
 * Request:
 * {
 *   "content": "?대찓??怨듭?/SNS ?먮Ц",
 *   "topic": "Library Hours",
 *   "difficulty": "easy" | "core" | "hard",
 *   "contextType": "email" | "notice" | "social_post" | "web_article" | "other"
 * }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { content, topic, difficulty, contextType } = body as {
      content: string;
      topic: string;
      difficulty: 'easy' | 'core' | 'hard';
      contextType: 'email' | 'notice' | 'social_post' | 'web_article' | 'other';
    };

    if (!content || !topic || !difficulty) {
      return NextResponse.json(
        { ok: false, error: 'content, topic, and difficulty are required' },
        { status: 400 }
      );
    }

    console.log('[GenerateDL] Generating for topic:', topic);

    const client = new Anthropic();

    const systemPrompt = `?뱀떊? TOEFL ?쇱긽 ?앺솢 ?쎄린 臾몄젣 異쒖젣 ?꾨Ц媛?낅땲??

二쇱뼱吏?吏㏃? 吏臾??대찓?? 怨듭?, SNS ???먯꽌 3~4媛쒖쓽 媛앷???臾몄젣瑜??앹꽦?섏꽭??

## 洹쒖튃:

1. **臾몄젣 媛쒖닔**: 3~4媛?2. **?좏깮吏**: 媛?臾몄젣??4媛?3. **?뺣떟 遺꾪룷**: A/B/C/D 洹좊벑 遺꾪룷 (AAAA, BBBB, ABCD ?⑦꽩 湲덉?)
4. **臾몄젣 ?좏삎**: ?몃? ?ы빆 ?댄빐, 異붾줎, 紐⑹쟻 ?뚯븙 ???ㅼ뼇?섍쾶
5. **吏臾??쒖슜**: ?꾩껜 吏臾몄쓽 ?몃? ?댁슜 臾산린

## JSON ?뺤떇:

\`\`\`json
{
  "questions": [
    {
      "number": 1,
      "stem": "臾몄젣 吏덈Ц",
      "choices": [
        { "text": "?좏깮吏 A", "is_correct": true },
        { "text": "?좏깮吏 B", "is_correct": false },
        { "text": "?좏깮吏 C", "is_correct": false },
        { "text": "?좏깮吏 D", "is_correct": false }
      ]
    },
    ...
  ]
}
\`\`\`

JSON留?諛섑솚?섏꽭??`;

    const userPrompt = `?ㅼ쓬 ${contextType} 吏臾몄쑝濡?Daily Life 臾몄젣瑜??앹꽦?섏꽭??

吏臾?
"""
${content}
"""

二쇱젣: ${topic}
?쒖씠?? ${difficulty}`;

    const message = await client.messages.create({
      model: getPremiumModel(),
      max_tokens: 2000,
      system: [
        cachedSystemPrompt(systemPrompt),
      ],
      messages: [{ role: 'user', content: userPrompt }],
    });

    const messageContent = message.content[0];
    if (messageContent.type !== 'text') {
      throw new Error('Unexpected response type');
    }

    const jsonMatch = messageContent.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Failed to extract JSON from response');
    }

    const parsed = JSON.parse(jsonMatch[0]);

    if (!Array.isArray(parsed.questions) || parsed.questions.length < 3) {
      throw new Error(`Expected 3~4 questions, got ${parsed.questions.length}`);
    }

    // DB?????    const supabase = await getServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ?뺣떟 遺꾪룷 ?뺤씤
    const answerDist = parsed.questions.map((q: any) =>
      q.choices.findIndex((c: any) => c.is_correct)
    );

    const { data: savedProblem, error: saveError } = await supabase
      .from('problem_bank_daily_life_2026')
      .insert({
        topic,
        difficulty,
        context_type: contextType,
        content_html: `<div>${content.replace(/\n/g, '<br>')}</div>`,
        questions: parsed.questions.map((q: any, idx: number) => ({
          id: `q-${Date.now()}-${idx}`,
          number: q.number || idx + 1,
          stem: q.stem,
          choices: q.choices.map((c: any, cidx: number) => ({
            id: `c-${cidx}`,
            text: c.text,
            is_correct: c.is_correct,
          })),
        })),
        created_by: user.id,
      })
      .select()
      .single();

    if (saveError) {
      console.error('[GenerateDL] Save error:', saveError);
      return NextResponse.json(
        { ok: false, error: 'Failed to save problem' },
        { status: 500 }
      );
    }

    console.log('[GenerateDL] ??Saved problem:', savedProblem.id);

    return NextResponse.json({
      ok: true,
      problem: {
        id: savedProblem.id,
        topic: savedProblem.topic,
        difficulty: savedProblem.difficulty,
        context_type: savedProblem.context_type,
        questions: savedProblem.questions,
      },
    });
  } catch (err: any) {
    console.error('[GenerateDL] ERROR:', err);
    return NextResponse.json(
      {
        ok: false,
        error: err?.message ?? 'Unknown error',
      },
      { status: 500 }
    );
  }
}


