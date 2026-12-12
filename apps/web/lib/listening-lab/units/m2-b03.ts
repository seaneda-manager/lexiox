import type { ListeningUnit } from "../types";

// 중2 교재 Part 1 · 소리(Base) · A1 · 약화: 조동사 · 전치사 (to, for, of, have)
// 사다리: 속도 3 / 탈락 3 / 복잡성 2. 정답 위치 A·D·C·B.
const dlg = (...rows: [("M" | "W"), string][]) => ({ lines: rows.map(([speaker, text]) => ({ speaker, text })) });

export const unit: ListeningUnit = {
  key: "M2-B03",
  level: "M",
  track: "base",
  ability: "A1",
  situations: [],
  ladder: { speed: 3, reduction: 3, complexity: 2 },
  tags: ["reduction"],
  title: "약화: to · for · of · have",
  summary: "문장에서 힘을 빼고 약하게 읽히는 to · for · of · have 소리를 알아듣는 연습",
  lecture: [
    {
      title: "중요하지 않은 단어는 약해져요",
      lines: [
        "I need a cup [b]of[/b] coffee.  커피 한 잔이 필요해.",
        "→ [b]of[/b] 는 '어브'가 아니라 '어' 처럼 약하게 들린다",
        "내용어(명사·동사)는 [b]강하게[/b], 기능어(to·for·of)는 [b]약하게[/b]",
      ],
      narration: "영어는 뜻이 큰 단어는 강하게, 문법을 이어 주는 단어는 약하게 읽어요. 그래서 to, for, of 같은 말은 있는데도 잘 안 들려요.",
    },
    {
      title: "네 가지 약한 소리",
      lines: [
        "[b]to[/b] → 터  (I want [b]to[/b] go. 아이 워너 고)",
        "[b]for[/b] → 퍼  (Wait [b]for[/b] me. 웨잇 퍼 미)",
        "[b]of[/b] → 어  (a lot [b]of[/b] people. 얼라러 피플)",
        "[b]have[/b] → 어 / 've  (could [b]have[/b] gone. 쿠러 곤)",
      ],
      narration: "to는 터, for는 퍼, of는 어, have는 어처럼 약해져요. 특히 could have나 should have는 쿠러, 슈러처럼 들려서 have가 안 들리기도 해요.",
    },
    {
      title: "이렇게 구별하세요",
      lines: [
        "강한 단어를 먼저 잡고 [b]약한 단어는 문법으로 채운다[/b]",
        "I should [b]have[/b] called. 전화했어야 했는데.",
        "She waited [b]for[/b] an hour. 한 시간을 기다렸어.",
        "→ 안 들려도 [b]앞뒤 단어[/b]로 무엇인지 알 수 있다",
      ],
      narration: "약한 단어를 억지로 들으려 하지 말고, 강한 단어를 먼저 잡으세요. 그리고 문법으로 빈칸을 채워 보세요. should 뒤에는 have, wait 뒤에는 for가 와요.",
    },
    {
      title: "소리 내어 따라 해 보세요",
      lines: [
        "I need a cup of tea.  차 한 잔이 필요해.",
        "We waited for the bus.  우리는 버스를 기다렸어.",
        "You should have asked.  물어봤어야지.",
        "→ 약한 소리도 입으로 해 보면 들린다",
      ],
      narration: "약하게 읽는 소리를 직접 말해 보세요. 힘을 빼고 가볍게요. 이제 연습해 볼까요?",
    },
  ],
  drillDictation: [
    { id: "d1", clip: dlg(["W", "I need a cup of coffee in the morning."]), before: "I need a cup", after: "coffee in the morning.", accept: ["of"], hint: "~의" },
    { id: "d2", clip: dlg(["M", "We waited for the bus for thirty minutes."]), before: "We waited", after: "the bus for thirty minutes.", accept: ["for"], hint: "~을(를) 기다리다" },
    { id: "d3", clip: dlg(["W", "You should have told me about it."]), before: "You should", after: "told me about it.", accept: ["have", "'ve", "ve"], hint: "~했어야 했는데" },
    { id: "d4", clip: dlg(["M", "She went to the store to buy some milk."]), before: "She went to the store", after: "buy some milk.", accept: ["to"], hint: "~하기 위해" },
  ],
  drillPick: [
    {
      id: "p1",
      clip: dlg(["W", "I'd like a slice of cake for dessert."]),
      stem: "여자가 디저트로 원하는 것은?",
      choices: ["케이크 한 조각", "아이스크림", "과일"],
      answer: 0,
    },
    {
      id: "p2",
      clip: dlg(["M", "We're waiting for Tom at the station."]),
      stem: "두 사람은 무엇을 하고 있는가?",
      choices: ["Tom을 기다린다", "기차를 탄다", "표를 산다"],
      answer: 0,
    },
    {
      id: "p3",
      clip: dlg(["W", "I should have studied more last night."]),
      stem: "여자가 후회하는 일은?",
      choices: ["일찍 잔 것", "공부를 더 안 한 것", "숙제를 낸 것"],
      answer: 1,
    },
  ],
  quiz: [
    {
      id: "q1",
      clip: dlg(
        ["W", "Dad, I'm hungry. Can I have a piece of bread?"],
        ["M", "Sure. Also, I need to go to the market for some eggs."],
        ["W", "I could have gone for you, but I have homework."],
        ["M", "That's okay. I'll be back in an hour."],
      ),
      stem: "아빠가 시장에 가는 이유는?",
      choices: ["달걀을 사려고", "빵을 사려고", "숙제를 하려고", "딸을 데리러"],
      answer: 0,
      signals: ["go to the market for some eggs", "could have gone for you"],
      trap: "for some eggs의 for는 약해서 잘 안 들려요. 시장에 가는 목적은 eggs예요. 빵은 지금 먹을 것이고, could have gone은 가지 않은 일이에요.",
    },
    {
      id: "q2",
      clip: dlg(
        ["M", "Anna, you look tired. What's wrong?"],
        ["W", "I waited for the bus for an hour this morning. I should have taken a taxi."],
        ["M", "An hour? That's a lot of time."],
        ["W", "Yeah. I was late for class, too."],
      ),
      stem: "여자가 후회하는 일은?",
      choices: ["버스를 탄 것", "수업에 간 것", "일찍 일어난 것", "택시를 타지 않은 것"],
      answer: 3,
      signals: ["should have taken a taxi", "waited for the bus for an hour"],
      trap: "should have taken은 했어야 했는데 하지 않은 일이에요. 약한 have가 잘 안 들려도 should 뒤에는 have가 와요. 실제로 한 일은 버스를 기다린 것이에요.",
    },
    {
      id: "q3",
      clip: dlg(
        ["W", "We need a lot of chairs for the party."],
        ["M", "How many? Twenty?"],
        ["W", "Maybe thirty. I'll ask Mr. Kim for his."],
        ["M", "Good. I'll carry them to the gym."],
      ),
      stem: "여자가 부탁하려는 사람은?",
      choices: ["남자의 형", "관리인", "Kim 선생님", "친구들"],
      answer: 2,
      signals: ["a lot of chairs", "ask Mr. Kim for his"],
      trap: "a lot of의 of는 어처럼 약하게 들려요. ask ~ for ~는 ~에게 …을 부탁하다예요. 의자를 빌릴 사람은 Mr. Kim이에요.",
    },
    {
      id: "q4",
      clip: dlg(
        ["M", "I went to the mall to buy a gift for my sister."],
        ["W", "What did you get?"],
        ["M", "A scarf. I could have bought a book, but she doesn't read much."],
        ["W", "A scarf sounds great."],
      ),
      stem: "남자가 산 선물은?",
      choices: ["책", "스카프", "모자", "장갑"],
      answer: 1,
      signals: ["to buy a gift for my sister", "A scarf", "could have bought a book"],
      trap: "could have bought는 살 수도 있었지만 사지 않은 일이에요. 책은 사지 않았고, 실제로 산 것은 스카프예요.",
    },
  ],
};
