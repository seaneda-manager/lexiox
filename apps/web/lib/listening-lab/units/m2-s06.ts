import type { ListeningUnit } from "../types";

// 중2 교재 Part 2 · 유형(Specific) · A4 의도 · T11 짧은 대화 마지막 말에 이어질 응답 (도입→집중)
// 규격(M2): 35~55단어, 4~6턴, 2인 대화. 선택지는 영어 문장 4지. 정답 위치 B·D·A·C.
const dlg = (...rows: [("M" | "W"), string][]) => ({ lines: rows.map(([speaker, text]) => ({ speaker, text })) });

export const unit: ListeningUnit = {
  key: "M2-S06",
  level: "M",
  track: "specific",
  ability: "A4",
  situations: ["daily", "school", "shopping"],
  title: "짧은 대화 응답 — 마지막 말에 이어질 말",
  summary: "대화의 마지막 말이 묻는 것(제안·부탁·질문·불평)을 알아내서 알맞은 응답을 고르는 연습",
  lecture: [
    {
      title: "마지막 말만 보지 마세요",
      lines: [
        "문제: 대화를 듣고, 마지막 말에 이어질 [b]응답[/b]을 고른다",
        "정답은 [b]마지막 말이 요구하는 것[/b]에 맞는 한마디",
        "대화 앞부분은 [b]상황[/b]을 알려 주는 단서",
      ],
      narration: "이 유형은 대화의 마지막 말에 이어질 응답을 고르는 문제예요. 정답은 마지막 말이 무엇을 요구하는지에 맞아야 해요. 앞부분은 상황을 알려 주는 단서예요.",
    },
    {
      title: "마지막 말은 네 종류예요",
      lines: [
        "[b]제안[/b] Why don't we…? → 수락/거절: Sounds great. / I'd love to, but…",
        "[b]부탁[/b] Could you…? → 수락/거절: Sure, no problem.",
        "[b]질문[/b] Which / How long / Where…? → 그 질문에 맞는 정보",
        "[b]불평·걱정[/b] I'm so tired. → 공감·조언: You should rest.",
      ],
      narration: "마지막 말은 보통 제안, 부탁, 질문, 불평이나 걱정이에요. 제안이면 수락이나 거절, 부탁이면 해 줄게 또는 어렵겠어, 질문이면 그 질문에 맞는 정보가 정답이에요.",
    },
    {
      title: "오답 함정 3가지",
      lines: [
        "1. 대화에 나온 [b]단어를 그대로 반복[/b]한 보기 (소리만 비슷)",
        "2. 마지막 말이 아니라 [b]앞부분 정보[/b]에 답하는 보기",
        "3. [b]시제·주어[/b]가 맞지 않는 보기 (Did you → Yes, I do.)",
        "→ 먼저 마지막 말의 [b]종류[/b]를 정하고, 그 종류의 응답만 남긴다",
      ],
      narration: "함정은 세 가지예요. 대화의 단어를 그대로 반복한 보기, 앞부분 정보에 대답하는 보기, 시제나 주어가 안 맞는 보기. 먼저 마지막 말의 종류를 정하고 그 종류에 맞는 보기만 남기세요.",
    },
    {
      title: "이렇게 푸세요",
      lines: [
        "듣기 전: 보기를 [b]먼저 훑는다[/b] (질문형? 수락형? 정보형?)",
        "듣는 중: 마지막 말의 [b]종류[/b]에 표시 (제안/부탁/질문/불평)",
        "고르기: 종류에 맞고, 시제·주어가 맞는 보기",
      ],
      narration: "보기를 먼저 훑어서 어떤 종류의 응답이 나올지 예상해 두세요. 듣는 중에는 마지막 말이 제안인지 부탁인지 질문인지 표시하세요. 이제 연습해 볼까요?",
    },
  ],
  drillDictation: [
    { id: "d1", clip: dlg(["M", "Why don't we go to the beach this weekend?"]), before: "Why don't we", after: "to the beach this weekend?", accept: ["go"], hint: "제안: 가자" },
    { id: "d2", clip: dlg(["W", "Could you help me carry these boxes?"]), before: "Could you", after: "me carry these boxes?", accept: ["help"], hint: "부탁: 도와줘" },
    { id: "d3", clip: dlg(["M", "How long does it take to get to the station?"]), before: "How", after: "does it take to get to the station?", accept: ["long"], hint: "질문: 얼마나" },
    { id: "d4", clip: dlg(["W", "I'm really worried about tomorrow's test."]), before: "I'm really", after: "about tomorrow's test.", accept: ["worried"], hint: "걱정" },
  ],
  drillPick: [
    {
      id: "p1",
      clip: dlg(["M", "Why don't we have lunch together?"]),
      stem: "이 말은 어떤 종류인가?",
      choices: ["제안", "부탁", "불평"],
      answer: 0,
    },
    {
      id: "p2",
      clip: dlg(["W", "Could you turn down the music, please?"]),
      stem: "이 말은 어떤 종류인가?",
      choices: ["제안", "부탁", "불평"],
      answer: 1,
    },
    {
      id: "p3",
      clip: dlg(["M", "I'm so tired. I didn't sleep at all last night."]),
      stem: "이 말은 어떤 종류인가?",
      choices: ["제안", "부탁", "불평·걱정"],
      answer: 2,
    },
  ],
  quiz: [
    {
      id: "q1",
      clip: dlg(
        ["W", "Dad, can I go to Sora's birthday party this Saturday?"],
        ["M", "What time does it start?"],
        ["W", "At two in the afternoon. It's at her house."],
        ["M", "Hmm, we're going to visit Grandma that day. Can you go to the party after that?"],
      ),
      stem: "여자가 할 말로 가장 알맞은 것은?",
      choices: ["No, I don't know where she lives.", "Sure. I'll go to the party after we visit her.", "Yes, she's my grandmother.", "I'll bring a present for you."],
      answer: 1,
      signals: ["Can you go to the party after that?", "we're going to visit Grandma"],
      trap: "마지막 말은 '그 후에 가도 되겠니?' 라는 제안·질문이에요. 수락하는 응답이 정답입니다. ①은 주소를 묻지 않았고, ③은 단어 Grandma 만 반복한 함정이에요.",
    },
    {
      id: "q2",
      clip: dlg(
        ["M", "Excuse me. I bought this jacket yesterday, but the zipper is broken."],
        ["W", "Oh, I'm sorry about that. Do you have the receipt with you?"],
        ["M", "Yes, here it is. I'd like to change it for a new one."],
        ["W", "Sure. Please choose another jacket. Which size do you need?"],
      ),
      stem: "남자가 할 말로 가장 알맞은 것은?",
      choices: ["I'd like to get a refund for the zipper.", "It was sold out yesterday.", "I'm sorry I broke the jacket.", "Medium, please. Do you have it in black?"],
      answer: 3,
      signals: ["Which size do you need?"],
      trap: "마지막 말은 '어떤 사이즈가 필요하세요?' 라는 질문이라 사이즈로 답해야 해요. ①은 앞부분(환불)을 반복한 함정, ②③은 질문과 관계없는 말이에요.",
    },
    {
      id: "q3",
      clip: dlg(
        ["W", "You look tired, Minho. Did you stay up late again?"],
        ["M", "Yeah, I played an online game until three in the morning."],
        ["W", "Three? You have a math exam today, don't you?"],
        ["M", "I know. I'm so worried I won't be able to focus."],
      ),
      stem: "여자가 할 말로 가장 알맞은 것은?",
      choices: ["Take a short break and drink some water. You'll feel better.", "Great! Let's play the game together.", "Yes, I got a perfect score on the exam.", "I'm worried about the weather today."],
      answer: 0,
      signals: ["I'm so worried I won't be able to focus"],
      trap: "마지막 말은 걱정이에요. 걱정에는 공감이나 조언이 정답입니다. ②는 게임이라는 단어에 끌린 함정, ③은 시제가 맞지 않아요(시험 전인데 이미 만점).",
    },
    {
      id: "q4",
      clip: dlg(
        ["M", "Hi, I'd like to return this book. I borrowed it two weeks ago."],
        ["W", "Thank you. Oh, it's three days overdue, so there's a small late fee."],
        ["M", "Oh no. I forgot the due date. How much is the fee?"],
        ["W", "It's three hundred won for each day."],
      ),
      stem: "남자가 할 말로 가장 알맞은 것은?",
      choices: ["I can borrow it for another two weeks.", "That's too bad. I wanted to read it.", "Okay, then I'll pay nine hundred won.", "Please return it by tomorrow."],
      answer: 2,
      signals: ["three days overdue", "three hundred won for each day"],
      trap: "연체 3일 × 300원 = 900원을 계산해야 해요. 마지막 말은 요금 안내이므로 결제 의사를 밝히는 응답이 맞고, ④는 도서관 직원이 할 말이에요(화자 역할 불일치).",
    },
  ],
};
