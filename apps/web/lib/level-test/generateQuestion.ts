import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { logAnthropicUsage } from "@/lib/ai/logAnthropicUsage";
import { generateSpeech } from "@/lib/elevenlabs/generate-speech";
import { getSectionDescriptor, levelLabel, type Track, type SubLevel, type Section } from "./proficiencyLevels";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "placeholder" });

export type GeneratedQuestion = {
  prompt: string;
  passageText: string | null;
  choices: { text: string }[] | null; // null = ?쒖닠??speaking/writing)
  correctIndex: number | null;
  audioUrl?: string | null; // listening ?꾩슜 ??TTS濡??앹꽦???ㅻ뵒??  topicLabel: string | null; // ??臾명빆??二쇱젣/?뚯옱瑜?吏㏐쾶 ?붿빟???쇰꺼 ???ㅼ쓬 ?앹꽦 ??以묐났 ?뚰뵾???
};

function buildPrompt(section: Section, track: Track, subLevel: SubLevel, topic: string, avoidTopics: string[]): string {
  const level = levelLabel(track, subLevel);
  const descriptor = getSectionDescriptor(track, subLevel, section);
  const topicLine = topic.trim() ? `二쇱젣/?뚯옱: ${topic.trim()}` : "二쇱젣/?뚯옱???먯쑀濡?쾶 ?뺥븯???숈뒿?먯뿉寃??λ?濡쒖슫 寃껋쑝濡?";
  const avoidLine = avoidTopics.length > 0
    ? `\n?대? ?ъ슜??二쇱젣?ㅼ씠??諛섎뱶???쇳븯?몄슂 (媛숈? ?뚯옱???몃Ъ, ?대줎???ㅼ떆 ?곗? 留덉꽭??: ${avoidTopics.join(", ")}`
    : "";

  const common = `?뱀떊? ?곸뼱 ?덈꺼 ?뚯뒪??臾몄젣瑜?留뚮뱶???꾨Ц 異쒖젣?먯엯?덈떎.
????덈꺼: ${level}
???덈꺼??${section} ?곸뿭 湲곗?: ${descriptor}
${topicLine}${avoidLine}

諛섎뱶?????덈꺼 湲곗???留욌뒗 ?쒖씠?꾨줈 留뚮뱶?몄슂 ???덈Т ?쎄굅???대젮?곕㈃ ???⑸땲??
JSON ?뺤떇?쇰줈留??묐떟?섏꽭?? ?ㅻⅨ ?띿뒪?몃뒗 ?덈? ?ы븿?섏? 留덉꽭??
JSON?먮뒗 ??긽 "topicLabel" ?꾨뱶瑜??ы븿?섏꽭??????臾명빆???뚯옱/二쇱젣瑜?3~6?⑥뼱??吏㏃? ?쒓뎅???쇰꺼濡??붿빟??寃?(?? "紐쏀겕?섎퉬 ?대룞", "?좊쭏??荑??⑤윭?ㅼ엫 ?대줎", "?꾩빟?④낵").`;

  switch (section) {
    case "grammar":
      return `${common}

臾몃쾿 媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. 鍮덉뭏???덈뒗 ?곸뼱 臾몄옣怨?4媛쒖쓽 蹂닿린, ?뺣떟 ?몃뜳?? 媛꾨떒???쒓뎅???댁꽕??留뚮뱶?몄슂.
JSON: {"prompt":"鍮덉뭏____???덈뒗 ?곸뼱 臾몄옣","choices":["蹂닿린1","蹂닿린2","蹂닿린3","蹂닿린4"],"correctIndex":0,"explanation":"?쒓뎅???댁꽕 1以?,"topicLabel":"吏㏃? ?쇰꺼"}`;

    case "vocab":
      return `${common}

?댄쐶 媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. ?곸뼱 ?⑥뼱瑜??ㅼ젣 臾몃㎘(吏㏃? ?곸뼱 臾몄옣) ?띿뿉???쒖떆?섍퀬, 洹??⑥뼱???살쑝濡?媛???곸젅??寃껋쓣 怨좊Ⅴ寃??섏꽭?? 蹂닿린???쒓뎅????4媛?
JSON: {"prompt":"諛묒쨪 移??⑥뼱???살쑝濡?媛???곸젅??寃껋?? \\"...臾몄옣 ??word...\\"","choices":["??","??","??","??"],"correctIndex":0,"topicLabel":"吏㏃? ?쇰꺼 (?뚯뒪?명븯???⑥뼱 ?먯껜)"}`;

    case "reading":
      return `${common}

吏㏃? ?곸뼱 吏臾멸낵 ?댄빐??媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. 吏臾?湲몄씠? 臾몄옣 蹂듭옟?꾨뒗 諛섎뱶?????덈꺼 湲곗???留욎텛?몄슂.
JSON: {"passageText":"?곸뼱 吏臾?(?덈꺼??留욌뒗 湲몄씠)","prompt":"臾몄젣 (?? What is the main idea of the passage?)","choices":["蹂닿린1","蹂닿린2","蹂닿린3","蹂닿린4"],"correctIndex":0,"topicLabel":"吏㏃? ?쇰꺼"}`;

    case "listening":
      return `${common}

TTS(?뚯꽦 ?⑹꽦)濡??쏀옄 ?곸뼱 ?蹂멸낵 ?댄빐??媛앷???臾몄젣 1媛쒕? 留뚮뱶?몄슂. ?蹂몄? ??紐낆쓽 ?붿옄媛 留먰븯???덈궡諛⑹넚/吏㏃? 媛뺤쓽/?댁빞湲??뺤떇?쇰줈, ?먯뿰?ㅻ윭??援ъ뼱泥대줈 ?곌퀬 ?ㅼ젣濡??뚮━ ?댁뼱 ?쎌뿀?????댁깋?섏? ?딆븘???⑸땲?? 湲몄씠? 臾몄옣 蹂듭옟?꾨뒗 諛섎뱶?????덈꺼 湲곗???留욎텛?몄슂.
JSON: {"script":"TTS濡??쎌쓣 ?곸뼱 ?蹂?(?덈꺼??留욌뒗 湲몄씠, 援ъ뼱泥?","prompt":"臾몄젣 (?? What is the speaker mainly talking about?)","choices":["蹂닿린1","蹂닿린2","蹂닿린3","蹂닿린4"],"correctIndex":0,"topicLabel":"吏㏃? ?쇰꺼"}`;

    case "speaking":
      return `${common}

留먰븯湲??꾨＼?꾪듃 1媛쒕? 留뚮뱶?몄슂 (媛앷????꾨떂 ???숈깮?????꾨＼?꾪듃瑜?蹂닿퀬 ?곸뼱濡?留먰븯硫??뱀쓬?⑸땲??. ???덈꺼 ?숈깮???꾩쟾??留뚰븳 二쇱젣?, 紐?珥??뺣룄 留먰븯硫??섎뒗吏 ?쒓뎅?대줈 ?덈궡?섏꽭??
JSON: {"prompt":"?쒓뎅???덈궡臾?+ ?곸뼱濡??듯빐????吏덈Ц/二쇱젣. ?? 'oo?????20珥??숈븞 ?곸뼱濡??ㅻ챸??蹂댁꽭?? (English prompt)'","topicLabel":"吏㏃? ?쇰꺼"}`;

    case "writing":
      return `${common}

?곌린 ?꾨＼?꾪듃 1媛쒕? 留뚮뱶?몄슂 (?쒖닠?????숈깮?????꾨＼?꾪듃瑜?蹂닿퀬 ?곸뼱濡?湲???곷땲??. ???덈꺼??留욌뒗 二쇱젣? 遺꾨웾(?⑥뼱 ?????쒓뎅?대줈 ?덈궡?섏꽭??
JSON: {"prompt":"?쒓뎅???덈궡臾?+ ?곸뼱 ?묐Ц 二쇱젣. ?? '?ㅼ쓬 二쇱젣?????3~5臾몄옣?쇰줈 ?곸뼱濡???蹂댁꽭?? (English prompt)'","topicLabel":"吏㏃? ?쇰꺼"}`;

    default:
      throw new Error(`Unsupported section: ${section}`);
  }
}

export async function generateLevelTestQuestion(
  section: Section,
  track: Track,
  subLevel: SubLevel,
  topic: string,
  avoidTopics: string[] = [],
): Promise<GeneratedQuestion> {
  const prompt = buildPrompt(section, track, subLevel, topic, avoidTopics);

  const message = await client.messages.create({
    model: getPremiumModel(),
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  });
  void logAnthropicUsage(`level-test/generate:${section}`, "claude-sonnet-4-6", message.usage);

  const raw = (message.content[0] as any).text as string;
  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd === -1) throw new Error("No JSON found in Claude response");

  const payload = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));

  const topicLabel: string | null = payload.topicLabel ?? null;

  if (section === "speaking" || section === "writing") {
    return { prompt: payload.prompt, passageText: null, choices: null, correctIndex: null, topicLabel };
  }

  const choices: { text: string }[] = (payload.choices ?? []).map((text: string) => ({ text }));
  // ?뺣떟 ?꾩튂媛 ??긽 泥?蹂닿린??紐곕━吏 ?딅룄濡??욌뒗??(4吏?좊떎 ?뺣떟 遺꾪룷 洹쒖튃).
  const correctText = choices[payload.correctIndex]?.text;
  const shuffled = [...choices].sort(() => Math.random() - 0.5);
  const correctIndex = shuffled.findIndex((c) => c.text === correctText);

  if (section === "listening") {
    const { url } = await generateSpeech(payload.script, { voiceIndex: Math.floor(Math.random() * 8) });
    return { prompt: payload.prompt, passageText: null, choices: shuffled, correctIndex, audioUrl: url, topicLabel };
  }

  return {
    prompt: payload.prompt,
    passageText: payload.passageText ?? null,
    choices: shuffled,
    correctIndex,
    topicLabel,
  };
}


