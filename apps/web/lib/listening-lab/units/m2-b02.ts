import type { ListeningUnit } from "../types";

// 중2 교재 Part 1 · 소리(Base) · A1 · 축약: I'd · he'd · we'll
// 사다리: 속도 3 / 탈락 3 / 복잡성 2. 정답 위치 D·B·C·A.
const dlg = (...rows: [("M" | "W"), string][]) => ({ lines: rows.map(([speaker, text]) => ({ speaker, text })) });

export const unit: ListeningUnit = {
  key: "M2-B02",
  level: "M",
  track: "base",
  ability: "A1",
  situations: [],
  ladder: { speed: 3, reduction: 3, complexity: 2 },
  tags: ["reduction"],
  title: "축약: I'd · he'd · we'll",
  summary: "'ll(will)과 'd(would/had)가 짧게 붙어 들리는 소리를 알아듣고 뜻을 가르는 연습",
  lecture: [
    {
      title: "'ll 과 'd 는 아주 짧아요",
      lines: [
        "I will → I[b]'ll[/b] (아일)  /  we will → we[b]'ll[/b] (위일)",
        "I would → I[b]'d[/b] (아이드)  /  he had → he[b]'d[/b] (히드)",
        "→ 뒤에 붙은 [b]'ll, 'd[/b] 는 거의 안 들린다",
      ],
      narration: "I will은 I'll, he would나 he had는 he'd로 줄어요. 문제는 줄어든 부분이 아주 짧아서 거의 안 들린다는 거예요. 그래서 소리보다 뜻으로 알아들어야 해요.",
    },
    {
      title: "'ll 은 미래, 한 가지예요",
      lines: [
        "I'll call you.  내가 전화할게.",
        "She'll be here soon.  그녀는 곧 올 거야.",
        "We'll help you.  우리가 도와줄게.",
        "→ 'll + [b]동사원형[/b]: ~할 거야 / ~할게",
      ],
      narration: "'ll은 will이에요. 미래나 약속이에요. 바로 뒤에 동사 원형이 와요. 내가 할게, 우리가 도와줄게 같은 뜻이에요.",
    },
    {
      title: "'d 는 두 가지예요",
      lines: [
        "I'd [b]like[/b] some water.  물 좀 주세요. (would)",
        "I'd [b]finished[/b] it.  이미 끝냈어. (had)",
        "[b]뒤가 동사원형[/b] → would  /  [b]뒤가 과거분사[/b] → had",
        "I'd love to go. / He'd already left.",
      ],
      narration: "d는 두 가지예요. 뒤에 동사 원형이 오면 would, 그러니까 하고 싶다는 뜻이에요. 뒤에 과거분사가 오면 had, 이미 했다는 뜻이에요. 뒤에 오는 말로 구별하세요.",
    },
    {
      title: "소리 내어 따라 해 보세요",
      lines: [
        "I'll call you later.  나중에 전화할게.",
        "She'd like some tea.  그녀는 차를 원해.",
        "We'd already eaten.  우리는 이미 먹었어.",
        "→ 줄어든 소리는 입으로 해 봐야 들린다",
      ],
      narration: "줄어든 소리는 입으로 해 봐야 귀에 들려요. 따라 말해 보세요. 이제 연습해 볼까요?",
    },
  ],
  drillDictation: [
    { id: "d1", clip: dlg(["W", "Don't worry. I'll call you after dinner."]), before: "Don't worry.", after: "call you after dinner.", accept: ["I'll", "I will"], hint: "~할게" },
    { id: "d2", clip: dlg(["M", "Maybe she'd like a cup of tea."]), before: "Maybe", after: "like a cup of tea.", accept: ["she'd", "she would"], hint: "~하고 싶어 할 거야" },
    { id: "d3", clip: dlg(["W", "Sorry, we'd already left when you called."]), before: "Sorry,", after: "already left when you called.", accept: ["we'd", "we had"], hint: "이미 ~했어" },
    { id: "d4", clip: dlg(["M", "I think they'll win the game."]), before: "I think", after: "win the game.", accept: ["they'll", "they will"], hint: "~할 거야" },
  ],
  drillPick: [
    {
      id: "p1",
      clip: dlg(["W", "I'd like a glass of orange juice, please."]),
      stem: "여자가 주문한 것은?",
      choices: ["오렌지 주스", "물", "우유"],
      answer: 0,
    },
    {
      id: "p2",
      clip: dlg(["M", "We'll meet at the library at five."]),
      stem: "두 사람이 만날 장소는?",
      choices: ["카페", "도서관", "학교"],
      answer: 1,
    },
    {
      id: "p3",
      clip: dlg(["W", "He'd already finished his homework."]),
      stem: "남자가 이미 끝낸 일은?",
      choices: ["청소", "저녁 식사", "숙제"],
      answer: 2,
    },
  ],
  quiz: [
    {
      id: "q1",
      clip: dlg(
        ["M", "Hi Mia, did you finish the report?"],
        ["W", "I'd finished it before lunch, so I'll send it now. Then I'd like to take a short walk."],
        ["M", "Good. We'll have a meeting at three."],
        ["W", "Okay. I'll be back by then."],
      ),
      stem: "여자가 점심 전에 이미 한 일은?",
      choices: ["산책을 했다", "회의를 했다", "보고서를 보냈다", "보고서를 끝냈다"],
      answer: 3,
      signals: ["I'd finished", "I'll send", "I'd like to take a short walk"],
      trap: "I'd finished는 had finished(이미 끝냈다)예요. I'll send는 앞으로 보낼 것이고, I'd like to take a walk는 하고 싶은 일이에요. 점심 전에 이미 한 일은 끝낸 것뿐이에요.",
    },
    {
      id: "q2",
      clip: dlg(
        ["W", "What would you like for your birthday, Sam?"],
        ["M", "I'd like a new bike, but Dad said he'll buy me a helmet first."],
        ["W", "That's nice. A helmet is important."],
        ["M", "Yeah. Maybe I'll get the bike next year."],
      ),
      stem: "아빠가 먼저 사 주기로 한 것은?",
      choices: ["새 자전거", "헬멧", "신발", "책"],
      answer: 1,
      signals: ["I'd like a new bike", "he'll buy me a helmet first"],
      trap: "I'd like(원한다)는 바람일 뿐이에요. 아빠가 실제로 하기로 한 것은 he'll buy(살 것이다)이고, 먼저 사 주는 것은 헬멧이에요. 자전거는 내년으로 미뤄졌어요.",
    },
    {
      id: "q3",
      clip: dlg(
        ["W", "Are you coming to Jen's party on Saturday?"],
        ["M", "I'd love to, but I'd already promised to help my uncle."],
        ["W", "That's too bad. We'll save you some cake."],
        ["M", "Thanks! I'll come next time."],
      ),
      stem: "남자가 파티에 못 가는 이유는?",
      choices: ["몸이 아파서", "숙제가 많아서", "삼촌을 돕기로 이미 약속해서", "케이크를 싫어해서"],
      answer: 2,
      signals: ["I'd love to", "I'd already promised"],
      trap: "I'd love to는 would love to(가고 싶다)이고, I'd already promised는 had promised(이미 약속했다)예요. 같은 'd인데 뒤에 오는 말이 달라 뜻이 달라요. 못 가는 이유는 이미 한 약속이에요.",
    },
    {
      id: "q4",
      clip: dlg(
        ["M", "Lisa, we'll leave at eight tomorrow."],
        ["W", "Eight? I thought you'd said nine."],
        ["M", "I did, but the bus will come early. So we'll leave at eight."],
        ["W", "Okay. I'll set my alarm for seven."],
      ),
      stem: "두 사람이 내일 출발하는 시각은?",
      choices: ["8시", "9시", "7시", "10시"],
      answer: 0,
      signals: ["we'll leave at eight", "you'd said nine", "I'll set my alarm for seven"],
      trap: "you'd said nine은 had said(이전에 말했다)로 바뀌기 전 계획이에요. 알람 7시는 출발 시각이 아니라 일어나는 시각이에요. 최종 결정은 we'll leave at eight예요.",
    },
  ],
};
