export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';
import Anthropic from '@anthropic-ai/sdk';
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * POST /api/admin/problem-bank/generate-academic
 *
 * Academic Passage 臾몄젣 ?먮룞 ?앹꽦 (湲??숈닠 吏臾?
 *
 * Request:
 * {
 *   "passage": "?숈닠 吏臾??먮Ц (200~250 ?⑥뼱)",
 *   "title": "Marine Biology",
 *   "topic": "Marine Biology",
 *   "difficulty": "easy" | "core" | "hard"
 * }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { passage, title, topic, difficulty } = body as {
      passage: string;
      title: string;
      topic: string;
      difficulty: 'easy' | 'core' | 'hard';
    };

    if (!passage || !title || !topic || !difficulty) {
      return NextResponse.json(
        { ok: false, error: 'passage, title, topic, and difficulty are required' },
        { status: 400 }
      );
    }

    console.log('[GenerateAcademic] Generating for topic:', topic);

    const client = new Anthropic();

    const systemPrompt = `?뱀떊? TOEFL ?숈닠 吏臾??쎄린 臾몄젣 異쒖젣 ?꾨Ц媛?낅땲??

二쇱뼱吏??숈닠 吏臾?200~250 ?⑥뼱)?먯꽌 5媛쒖쓽 媛앷???臾몄젣瑜??앹꽦?섏꽭??

## 洹쒖튃:

1. **臾몄젣 媛쒖닔**: ?뺥솗??5媛?2. **?좏깮吏**: 媛?臾몄젣??4媛?3. **?뺣떟 遺꾪룷**: A/B/C/D 洹좊벑 遺꾪룷 (AAAA, BBBB, ABCD ?⑦꽩 湲덉?)
4. **臾몄젣 ?좏삎**:
   - ?몃? ?ы빆 (2~3媛?
   - 異붾줎/?⑥쓽 (1~2媛?
   - 二쇱슂 媛쒕뀗/紐⑹쟻 (0~1媛?
5. **?쒖씠??*: ??쓬(吏곸젒), 以묎컙(臾몃㎘), ?믪쓬(異붾줎) ?욊린

## JSON ?뺤떇:

\`\`\`json
{
  "questions": [
    {
      "number": 1,
      "stem": "According to the passage, ...",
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

    const userPrompt = `?ㅼ쓬 ?숈닠 吏臾몄쑝濡?Academic Passage 臾몄젣瑜??앹꽦?섏꽭??

?쒕ぉ: ${title}
二쇱젣: ${topic}
?쒖씠?? ${difficulty}

吏臾?
"""
${passage}
"""`;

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

    if (!Array.isArray(parsed.questions) || parsed.questions.length !== 5) {
      throw new Error(`Expected 5 questions, got ${parsed.questions.length}`);
    }

    // DB?????    const supabase = await getServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: savedProblem, error: saveError } = await supabase
      .from('problem_bank_academic_passage_2026')
      .insert({
        topic,
        title,
        difficulty,
        passage_html: `<p>${passage.replace(/\n/g, '</p><p>')}</p>`,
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
      console.error('[GenerateAcademic] Save error:', saveError);
      return NextResponse.json(
        { ok: false, error: 'Failed to save problem' },
        { status: 500 }
      );
    }

    console.log('[GenerateAcademic] ??Saved problem:', savedProblem.id);

    return NextResponse.json({
      ok: true,
      problem: {
        id: savedProblem.id,
        topic: savedProblem.topic,
        title: savedProblem.title,
        difficulty: savedProblem.difficulty,
        questions: savedProblem.questions,
      },
    });
  } catch (err: any) {
    console.error('[GenerateAcademic] ERROR:', err);
    return NextResponse.json(
      {
        ok: false,
        error: err?.message ?? 'Unknown error',
      },
      { status: 500 }
    );
  }
}


