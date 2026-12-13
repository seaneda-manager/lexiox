import type { ListeningUnit } from "../types";

// 파일럿 유닛: 중등 · A3 정보 · but / actually 정정 표현
// 스크립트 규격(중등): 120~140 WPM, 20~40초, 2인 대화, 미지 어휘 4% 이하. 정답 위치는 C·A·D·B 로 분산.
const dlg = (...rows: [("M" | "W"), string][]) => ({ lines: rows.map(([speaker, text]) => ({ speaker, text })) });

export const unit: ListeningUnit = {
  key: "M-A3-02",
  level: "M",
  track: "specific",
  ability: "A3",
  situations: ["daily", "school", "shopping"],
  title: "고쳐 말하기 잡기 (but · actually)",
  summary: "처음 말한 정보가 아니라, 고쳐 말한 뒤의 최종 정보를 고르는 연습",
  lecture: [
    {
      title: "정답은 '고쳐 말한 뒤'에 있다",
      lines: [
        "듣기 문제는 [b]처음 들린 정보[/b]를 일부러 틀리게 깔아 둔다",
        "그다음 [b]고쳐 말하는 신호[/b]가 나오고, 진짜 정답은 그 뒤에 있다",
      ],
      narration: "듣기 문제에는 함정이 있어요. 처음 들린 정보가 정답이 아닌 경우가 많아요. 말하는 사람이 중간에 고쳐 말하고, 진짜 정답은 그 뒤에 나옵니다.",
    },
    {
      title: "고쳐 말하는 신호 표현",
      lines: [
        "[b]but[/b] … 그러나",
        "[b]actually[/b] … 사실은",
        "[b]wait[/b] / [b]oh, wait[/b] … 잠깐, (생각해 보니)",
        "[b]I mean[/b] … 내 말은",
        "[b]instead[/b] … 대신에",
        "[b]not[/b] A, [b]but[/b] B … A가 아니라 B",
      ],
      narration: "신호 표현을 외워 두세요. but, actually, wait, I mean, instead. 이 말이 들리면 귀를 세우세요. 바로 뒤가 정답입니다.",
    },
    {
      title: "예문으로 확인",
      lines: [
        "The party is at six. Oh, [b]actually[/b], it starts at seven.",
        "→ 파티는 6시야. 아, 사실은 7시에 시작해. (정답: 7시)",
        "I wanted pizza, [b]but[/b] Tom prefers noodles.",
        "→ 나는 피자를 원했는데, 톰은 국수를 더 좋아해. (최종: 국수)",
      ],
      narration: "예문을 볼게요. 파티는 6시라고 했다가 actually, 7시라고 고쳤죠. 정답은 7시입니다. 두 번째는 but 뒤의 국수가 최종 결정이에요.",
    },
    {
      title: "이렇게 메모하세요",
      lines: [
        "들으면서 값을 [b]덮어쓰기[/b] 한다",
        "6시 → [b]7시[/b]   (신호가 나오면 앞 값은 지우기)",
        "끝까지 듣고, 마지막에 남은 값이 정답",
      ],
      narration: "들으면서 메모할 때는 덮어쓰기를 하세요. 6시를 적었다가 신호가 나오면 지우고 7시로 바꿉니다. 마지막에 남은 값이 정답이에요. 이제 연습해 볼까요?",
    },
  ],
  drillDictation: [
    { id: "d1", clip: dlg(["W", "I thought the test was on Monday, but it's on Tuesday."]), before: "I thought the test was on Monday,", after: "it's on Tuesday.", accept: ["but"], hint: "그러나" },
    { id: "d2", clip: dlg(["M", "Actually, I changed my mind. Let's go to the park."]), before: "", after: ", I changed my mind. Let's go to the park.", accept: ["actually"], hint: "사실은" },
    { id: "d3", clip: dlg(["W", "I'll wait outside. Oh, wait, it's raining."]), before: "I'll wait outside. Oh,", after: ", it's raining.", accept: ["wait"], hint: "잠깐" },
    { id: "d4", clip: dlg(["M", "Let's not go to the mall. Let's go to the cafe instead."]), before: "Let's not go to the mall. Let's go to the cafe", after: ".", accept: ["instead"], hint: "대신에" },
  ],
  drillPick: [
    {
      id: "p1",
      clip: dlg(["W", "The party is at six. Oh, actually, it starts at seven."]),
      stem: "파티 시작 시각은?",
      choices: ["6시", "7시", "8시"],
      answer: 1,
    },
    {
      id: "p2",
      clip: dlg(["M", "I wanted pizza, but Tom prefers noodles, so we're having noodles."]),
      stem: "두 사람이 먹기로 한 것은?",
      choices: ["국수", "피자", "샌드위치"],
      answer: 0,
    },
    {
      id: "p3",
      clip: dlg(["W", "I'll wait outside. Oh, wait, it's raining. I'll come in."]),
      stem: "여자는 어떻게 하기로 했나?",
      choices: ["밖에서 기다린다", "집에 간다", "안으로 들어간다"],
      answer: 2,
    },
  ],
  quiz: [
    {
      id: "q1",
      clip: dlg(
        ["M", "Hey Jenny, are we still meeting at the library at four?"],
        ["W", "Oh, actually, Tom, I have a piano lesson until four thirty. Can we meet at five instead?"],
        ["M", "Five is too late for me. I have to be home for dinner. How about four forty-five?"],
        ["W", "Okay, four forty-five is fine. But not at the library. It's closed today. Let's meet at the cafe next to it."],
        ["M", "Sounds good. See you there."],
      ),
      stem: "두 사람이 만나기로 한 시간과 장소는?",
      choices: ["4시, 도서관", "4시 30분, 도서관", "4시 45분, 카페", "5시, 카페"],
      answer: 2,
      signals: ["Actually", "instead", "How about four forty-five", "But not at the library", "cafe next to it"],
      trap: "시간이 4시 → 5시 → 4시 45분으로 세 번 바뀌고, 장소도 도서관 → 카페로 고쳐졌어요. 마지막에 남은 값은 4시 45분, 카페입니다.",
    },
    {
      id: "q2",
      clip: dlg(
        ["W", "Dad, I want to buy Mom a scarf for her birthday. I think she likes blue."],
        ["M", "Hmm, actually, she told me last week that she doesn't wear scarves much. She said she needs a new bag, a brown one."],
        ["W", "Oh, really? Then I'll look for a bag. How much should I spend? Thirty dollars?"],
        ["M", "Well, bags are expensive. I'll give you fifty. But don't tell her."],
      ),
      stem: "여자가 사기로 한 선물은?",
      choices: ["갈색 가방", "파란 스카프", "갈색 스카프", "파란 가방"],
      answer: 0,
      signals: ["actually", "doesn't wear scarves much", "needs a new bag", "Then I'll look for a bag"],
      trap: "처음엔 파란 스카프를 말했지만 아빠가 actually 로 정정했고, 여자가 Then I'll look for a bag 으로 최종 결정했어요. 색깔(brown)은 아빠 말에서 가져와야 해요.",
    },
    {
      id: "q3",
      clip: dlg(
        ["M", "Mina, did you finish the science report? It's due tomorrow."],
        ["W", "Not yet. I thought I'd write it tonight, but I just remembered, it's not due tomorrow. Mr. Kim said Friday."],
        ["M", "Really? Oh, wait. I checked the board. He changed it to Monday because of the field trip."],
        ["W", "Oh, that's great news! So I can go to the movies with you today."],
        ["M", "Sure. But I'll finish my report first."],
      ),
      stem: "과학 보고서의 최종 제출일은?",
      choices: ["내일", "오늘", "금요일", "월요일"],
      answer: 3,
      signals: ["it's not due tomorrow", "said Friday", "Oh, wait", "changed it to Monday"],
      trap: "내일 → 금요일 → 월요일로 두 번 정정됐어요. Oh, wait 뒤의 'changed it to Monday' 가 최종입니다. 가장 마지막 정정을 잡아야 해요.",
    },
    {
      id: "q4",
      clip: dlg(
        ["W", "Excuse me, how much is this T-shirt? The sign says twenty dollars."],
        ["M", "Oh, that sign is old. It was twenty last week, but now it's fifteen. And if you have our member card, it's only twelve."],
        ["W", "Hmm, I don't have a member card."],
        ["M", "No problem, then it's fifteen. Or you can make a card for free, but it takes about twenty minutes."],
        ["W", "I'm in a hurry. I'll just pay fifteen."],
      ),
      stem: "여자가 티셔츠에 지불할 금액은?",
      choices: ["20달러", "15달러", "12달러", "10달러"],
      answer: 1,
      signals: ["that sign is old", "now it's fifteen", "member card, it's only twelve", "I don't have a member card", "I'll just pay fifteen"],
      trap: "20달러는 옛 가격이고, 12달러는 회원 카드가 있어야 적용돼요. 여자는 카드가 없고 급하다고 했으니 최종 금액은 15달러입니다. 조건(if)이 붙은 값은 그 조건이 맞는지 끝까지 확인하세요.",
    },
  ],
};
