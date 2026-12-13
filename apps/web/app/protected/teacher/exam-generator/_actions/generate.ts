'use server';

import Anthropic from '@anthropic-ai/sdk';
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { jsonrepair } from 'jsonrepair';
import { getServerSupabase } from '@/lib/supabase/server';

export type ExamQuestion = {
  number: number;
  type: string;
  question: string;        // 諛쒕Ц留?(?? "?ㅼ쓬 湲??鍮덉뭏???ㅼ뼱媛?留먮줈 媛???곸젅??寃껋??")
  passageOverride?: string; // ?대쾿/?댄쐶/鍮덉뭏/?쒖꽌/?쎌엯 ??蹂?뺤씠 ?꾩슂??寃쎌슦留?  passageText: string;     // UI ?쒖떆????DB?먯꽌 梨꾩썙吏?  options?: string[];
  answer: string;
  explanation: string;
  points?: number;         // 배점 (내신 모의고사 출제에서만)
};

export async function generateExamQuestions(
  schools: string[],
  grade: string,
  examYear: number,
  examMonth: number,
): Promise<{ questions: ExamQuestion[]; error?: string }> {
  const supabase = await getServerSupabase();

  const schoolFilter = [...new Set([...schools, '怨듯넻'])];

  const { data: passages, error } = await supabase
    .from('hi_naesin_passages')
    .select('id, title, passage_text, school_name')
    .in('school_name', schoolFilter)
    .eq('grade', grade)
    .eq('exam_year', examYear)
    .eq('exam_month', examMonth)
    .eq('is_published', true)
    .limit(30);

  if (error || !passages || passages.length === 0) {
    return { questions: [], error: '?대떦 ?숆탳/?숇뀈??吏臾몄씠 ?놁뒿?덈떎.' };
  }

  // 怨듯넻 吏臾??꾩껜 + ?좏깮???숆탳 吏臾??꾩껜
  const commonPassages = passages.filter((p) => p.school_name === '怨듯넻');
  const schoolPassages = passages.filter((p) => p.school_name !== '怨듯넻');

  console.log('[exam-gen] 怨듯넻:', commonPassages.length, '?숆탳蹂?', schoolPassages.length);

  const shuffle = <T>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);

  // 怨듯넻 ?꾩껜 + ?숆탳蹂??꾩껜 ?⑹퀜???뷀뵆 ??30媛?異붾━湲?  const allPassages = [...shuffle(commonPassages), ...shuffle(schoolPassages)];
  const shuffledPassages = allPassages.slice(0, 30);

  // ?좏삎 ? ?뷀뵆 ??吏臾몃쭏??1媛쒖뵫 諛곗젙
  const allTypes = [
    '湲??紐⑹쟻', '?꾩옄 二쇱옣', '?붿?', '二쇱젣', '?쒕ぉ',
    '?댁슜 ?쇱튂', '?댁슜 遺덉씪移?, '?대쾿', '?댄쐶', '鍮덉뭏 異붾줎',
    '臾몃떒 ?쒖꽌', '臾몄옣 ?쎌엯', '?쒖닠??,
  ];
  const shuffledTypes = [...allTypes].sort(() => Math.random() - 0.5);
  const assignedTypes = shuffledPassages.map((_, i) => shuffledTypes[i % shuffledTypes.length]);

  const passageList = shuffledPassages
    .map((p, i) => `[${i + 1}] (吏???좏삎: ${assignedTypes[i]}) ${p.title || '?쒕ぉ?놁쓬'}\n${p.passage_text}`)
    .join('\n\n---\n\n');

  console.log('[exam-gen] 吏臾?', shuffledPassages.length, '?좏삎:', assignedTypes);

  const prompt = `?ㅼ쓬? 怨좊벑?숆탳 ?댁떊 ?鍮??곸뼱 吏臾?${shuffledPassages.length}媛쒖엯?덈떎.
媛?吏臾몄뿉 ????섎뒫 ?ㅽ???臾몄젣瑜?1臾명빆???앹꽦?섏꽭?? 珥?${shuffledPassages.length}臾몄젣.

吏臾?
${passageList}

?곣봺??洹쒖튃 ?곣봺??- 吏臾?1媛???臾몄젣 1媛? number??1~${shuffledPassages.length} ?쒖꽌?濡?
- 媛?吏臾???"(吏???좏삎: XXX)"瑜?諛섎뱶???곕Ⅴ?몄슂.
- 臾몄젣 ?좏삎 ?ㅻ챸:
  湲??紐⑹쟻 / ?꾩옄 二쇱옣 / ?붿? / 二쇱젣 / ?쒕ぉ / ?댁슜 ?쇱튂 / ?댁슜 遺덉씪移?/ ?대쾿 / ?댄쐶 / 鍮덉뭏 異붾줎 / 臾몃떒 ?쒖꽌 / 臾몄옣 ?쎌엯 / ?쒖닠??- "question" ?꾨뱶: 諛쒕Ц(臾몄젣 吏?쒕Ц)留??묒꽦. ?? "?ㅼ쓬 湲??二쇱젣濡?媛???곸젅??寃껋??"
- "passageOverride" ?꾨뱶:
  - 湲??紐⑹쟻/二쇱옣/?붿?/二쇱젣/?쒕ぉ/?댁슜?쇱튂/遺덉씪移??쒖닠????null (吏臾??먮Ц 洹몃?濡??ъ슜)
  - ?대쾿/?댄쐶/鍮덉뭏 異붾줎/臾몃떒 ?쒖꽌/臾몄옣 ?쎌엯 ??諛섎뱶??蹂?뺣맂 吏臾??꾩껜瑜??묒꽦
    - ?대쾿: (A)[word1/word2] ?뺤떇?쇰줈 愿꾪샇 ?쎌엯
    - ?댄쐶: ????諛묒쨪 ?쒖떆, ?섎굹??臾몃㎘??遺?곸젅???⑥뼱濡?援먯껜
    - 鍮덉뭏: ______ 濡?鍮덉뭏 ?쒖떆
    - 臾몃떒 ?쒖꽌: ?꾩엯遺留??④린怨?(A)(B)(C) ?⑤씫?쇰줈 遺꾨━
    - 臾몄옣 ?쎌엯: ?졻몼?™몿???꾩튂 ?쒖떆 諛??쎌엯??臾몄옣 諛쒕Ц???ы븿
- 5吏?좊떎 蹂닿린?????????????ъ슜
- ?쒖닠?? options 鍮?諛곗뿴, answer 紐⑤쾾?듭븞, explanation 梨꾩젏湲곗?
- 諛쒕Ц? ?쒓뎅?? 吏臾맞룸낫湲곕뒗 ?곸뼱
- explanation: ?뺣떟 洹쇨굅瑜?吏臾??몄슜怨??④퍡 ?쒓뎅?대줈

?곣봺??異쒕젰 ?뺤떇 ?곣봺??JSON 諛곗뿴留??묐떟 (?ㅻⅨ ?띿뒪???놁씠):
[
  {
    "number": 1,
    "type": "鍮덉뭏 異붾줎",
    "question": "?ㅼ쓬 湲??鍮덉뭏???ㅼ뼱媛?留먮줈 媛???곸젅??寃껋??",
    "passageOverride": "蹂?뺣맂 吏臾??꾩껜 (鍮덉뭏 ?ы븿)",
    "options": ["??...", "??...", "??...", "??...", "??..."],
    "answer": "??,
    "explanation": "?뺣떟 洹쇨굅..."
  },
  {
    "number": 2,
    "type": "?붿?",
    "question": "?ㅼ쓬 湲???붿?濡?媛???곸젅??寃껋??",
    "passageOverride": null,
    "options": ["??...", "??...", "??...", "??...", "??..."],
    "answer": "??,
    "explanation": "?뺣떟 洹쇨굅..."
  }
]`;

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const stream = await client.messages.stream({
      model: getPremiumModel(),
      max_tokens: 16000,
      temperature: 1,
      messages: [{ role: 'user', content: prompt }],
    });

    const msg = await stream.finalMessage();

    const textBlock = msg.content.find((b) => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      return { questions: [], error: 'AI ?묐떟??鍮꾩뼱?덉뒿?덈떎.' };
    }

    const text = textBlock.text.trim();
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return { questions: [], error: 'JSON ?뚯떛 ?ㅽ뙣: ' + text.slice(0, 200) };
    }

    let rawQuestions: Omit<ExamQuestion, 'passageText'>[];
    try {
      rawQuestions = JSON.parse(jsonrepair(jsonMatch[0]));
    } catch {
      const raw = jsonMatch[0];
      const recovered: Omit<ExamQuestion, 'passageText'>[] = [];
      const objRe = /\{\s*"number"\s*:[\s\S]*?\}(?=\s*[,\]])/g;
      let m: RegExpExecArray | null;
      while ((m = objRe.exec(raw)) !== null) {
        try { recovered.push(JSON.parse(jsonrepair(m[0]))); } catch { /* skip */ }
      }
      if (recovered.length === 0) {
        return { questions: [], error: 'JSON ?뚯떛 ?ㅽ뙣: ' + raw.slice(0, 300) };
      }
      rawQuestions = recovered;
    }

    const questions: ExamQuestion[] = rawQuestions.map((q) => ({
      ...q,
      passageText: shuffledPassages[q.number - 1]?.passage_text ?? '',
    }));

    return { questions };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { questions: [], error: 'AI ?ㅻ쪟: ' + msg };
  }
}


