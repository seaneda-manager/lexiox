export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { TOEFL_DICTIONARY } from '@/lib/dictionary/words';
import { getServiceRoleClient } from '@/lib/supabase/server';
import { Anthropic } from '@anthropic-ai/sdk';

const client = new Anthropic();

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const word = searchParams.get('word');

  if (!word) {
    return NextResponse.json(
      { error: 'word parameter is required' },
      { status: 400 }
    );
  }

  const lowerWord = word.toLowerCase();

  // 1. ?ъ쟾???덉쑝硫?諛섑솚
  if (TOEFL_DICTIONARY[lowerWord]) {
    return NextResponse.json({
      word,
      meaning: TOEFL_DICTIONARY[lowerWord],
      source: 'dictionary',
    });
  }

  // 2. ?놁쑝硫?AI濡??앹꽦
  try {
    const message = await client.messages.create({
      model: getPremiumModel(),
      max_tokens: 100,
      messages: [
        {
          role: 'user',
          content: `?곸뼱 ?⑥뼱 "${word}"???쒓? ?살쓣 媛꾨떒?섍쾶 1-2以꾨줈 ?ㅻ챸?댁＜?몄슂. ?덉궗???ы븿?댁＜?몄슂. ?? "rapid (?뺤슜??: 鍮좊Ⅸ, ?좎냽??`,
        },
      ],
    });

    const meaning =
      message.content[0]?.type === 'text' ? message.content[0].text : '?살쓣 李얠쓣 ???놁뒿?덈떎';

    // 3. Supabase?????(諛깃렇?쇱슫??
    try {
      const supabase = getServiceRoleClient();
      await supabase.from('custom_words').insert({
        word: lowerWord,
        meaning,
        source: 'ai',
        created_at: new Date().toISOString(),
      });
    } catch (dbError) {
      console.warn('Failed to save word to database:', dbError);
      // ?ㅽ뙣?대룄 怨꾩냽 吏꾪뻾 (?ъ슜?먯뿉寃뚮뒗 ?살쓣 諛섑솚??
    }

    return NextResponse.json({
      word,
      meaning,
      source: 'ai',
    });
  } catch (error) {
    console.error('Error generating meaning:', error);
    return NextResponse.json(
      { error: 'Failed to generate meaning' },
      { status: 500 }
    );
  }
}


