import type { ListeningUnit } from "../types";

// 중2 교재 Part 1 · 소리(Base) · A1 · 듣기 문법: 현재완료 have/has
// 사다리: 속도 3 / 탈락 3 / 복잡성 2. 정답 위치 C·B·A·D.
const dlg = (...rows: [("M" | "W"), string][]) => ({ lines: rows.map(([speaker, text]) => ({ speaker, text })) });

export const unit: ListeningUnit = {
  key: "M2-B04",
  level: "M",
  track: "base",
  ability: "A1",
  situations: [],
  ladder: { speed: 3, reduction: 3, complexity: 2 },
  tags: ["grammar-ear"],
  title: "듣기 문법: 현재완료 have/has",
  summary: "'ve·'s(has)가 짧게 붙은 현재완료를 알아듣고 '이미·지금까지'의 뜻을 잡는 연습",
  lecture: [
    {
      title: "현재완료는 have/has + 과거분사",
      lines: [
        "I [b]have lived[/b] here for 3 years.  여기 3년째 살고 있어.",
        "She [b]has finished[/b] her homework.  그녀는 숙제를 끝냈어.",
        "→ [b]'ve / 's[/b] 로 줄면 소리가 거의 안 난다",
      ],
      narration: "현재완료는 have나 has에 과거분사를 붙여요. 과거에 시작해서 지금까지 이어지거나, 지금 결과가 남아 있다는 뜻이에요. 대화에서는 've나 's로 줄어서 거의 안 들려요.",
    },
    {
      title: "줄어든 have/has 소리",
      lines: [
        "I[b]'ve[/b] → 아이브  /  you[b]'ve[/b] → 유브  /  we[b]'ve[/b] → 위브",
        "he[b]'s[/b] → 히즈  /  she[b]'s[/b] → 쉬즈",
        "[b]'s[/b] 는 is 일 수도, has 일 수도 있다!",
        "She's gone. (has gone, 가고 없다)  /  She's here. (is, 여기 있다)",
      ],
      narration: "I've는 아이브, she's는 쉬즈처럼 들려요. 그런데 's는 is일 수도 has일 수도 있어요. 그래서 뒤에 오는 말을 들어야 해요.",
    },
    {
      title: "뒤를 들으면 구별돼요",
      lines: [
        "'s + [b]과거분사[/b](gone, finished, been) → has",
        "'s + [b]-ing / 형용사[/b](here, happy, running) → is",
        "I've [b]been[/b] to Paris.  파리에 가 본 적 있어.",
        "He's [b]finished[/b] lunch.  그는 점심을 끝냈어.",
      ],
      narration: "'s 뒤에 과거분사, 그러니까 gone이나 finished가 오면 has예요. 뒤에 ing나 형용사가 오면 is예요. 끝까지 듣고 판단하세요.",
    },
    {
      title: "소리 내어 따라 해 보세요",
      lines: [
        "I've lost my key.  열쇠를 잃어버렸어.",
        "She's already left.  그녀는 이미 떠났어.",
        "We've known each other for years.  우리는 몇 년째 알고 지내.",
        "→ have/has 소리까지 입으로 해 본다",
      ],
      narration: "줄어든 have와 has까지 입으로 말해 보세요. 이제 연습해 볼까요?",
    },
  ],
  drillDictation: [
    { id: "d1", clip: dlg(["W", "I've lived in Seoul for five years."]), before: "", after: "lived in Seoul for five years.", accept: ["I've", "I have"], hint: "~해 왔어" },
    { id: "d2", clip: dlg(["M", "She's already finished her lunch."]), before: "", after: "already finished her lunch.", accept: ["she's", "she has"], hint: "이미 ~했어" },
    { id: "d3", clip: dlg(["W", "We've known each other since middle school."]), before: "", after: "known each other since middle school.", accept: ["we've", "we have"], hint: "~해 왔어" },
    { id: "d4", clip: dlg(["M", "He's gone to the library."]), before: "", after: "gone to the library.", accept: ["he's", "he has"], hint: "가고 없다" },
  ],
  drillPick: [
    {
      id: "p1",
      clip: dlg(["W", "I've lost my phone."]),
      stem: "여자에게 일어난 일은?",
      choices: ["휴대폰을 잃어버렸다", "휴대폰을 샀다", "휴대폰을 고쳤다"],
      answer: 0,
    },
    {
      id: "p2",
      clip: dlg(["M", "She's been to Japan twice."]),
      stem: "그녀는 일본에 몇 번 가 봤나?",
      choices: ["한 번", "두 번", "세 번"],
      answer: 1,
    },
    {
      id: "p3",
      clip: dlg(["W", "He's been waiting for an hour."]),
      stem: "그는 얼마나 기다렸나?",
      choices: ["30분", "두 시간", "한 시간"],
      answer: 2,
    },
  ],
  quiz: [
    {
      id: "q1",
      clip: dlg(
        ["W", "Hi, Jack! Is Mina home?"],
        ["M", "No, she's gone to the library. She's been studying all day."],
        ["W", "Oh, I see. Is she coming back soon?"],
        ["M", "She's finished her homework, so she'll be back at five."],
      ),
      stem: "Mina는 지금 어디에 있는가?",
      choices: ["집", "학교", "도서관", "공원"],
      answer: 2,
      signals: ["she's gone to the library", "She's been studying all day", "She's finished her homework"],
      trap: "she's gone은 she has gone(가고 없다)이에요. 's 뒤에 과거분사가 오면 has예요. 지금 Mina는 집에 없고 도서관에 있어요. 5시에 돌아와요.",
    },
    {
      id: "q2",
      clip: dlg(
        ["M", "Have you ever been to Busan, Yuna?"],
        ["W", "Yes, I've been there twice. And you?"],
        ["M", "I've never been there. My brother has lived there for three years."],
        ["W", "Then you should visit him."],
      ),
      stem: "남자에 대해 알 수 있는 것은?",
      choices: ["부산에 두 번 갔다", "부산에 가 본 적이 없다", "부산에 3년 살았다", "부산에 형이 없다"],
      answer: 1,
      signals: ["I've never been there", "My brother has lived there for three years", "I've been there twice"],
      trap: "I've been there twice는 여자의 경험이고, 3년 산 사람은 남자의 형(brother)이에요. 남자는 I've never been there(가 본 적 없다)라고 했어요.",
    },
    {
      id: "q3",
      clip: dlg(
        ["W", "Tom, you look worried. What's the matter?"],
        ["M", "I've lost my wallet. I've looked everywhere, but I haven't found it."],
        ["W", "Have you checked your bag?"],
        ["M", "Yes. It isn't there. I think someone's taken it."],
      ),
      stem: "남자가 걱정하는 이유는?",
      choices: ["지갑을 잃어버려서", "가방을 놓고 와서", "친구와 싸워서", "시험을 못 봐서"],
      answer: 0,
      signals: ["I've lost my wallet", "I haven't found it", "someone's taken it"],
      trap: "I've lost는 현재완료로, 잃어버려서 지금도 없다는 뜻이에요. someone's taken의 's도 has예요. 걱정하는 이유는 지갑이에요.",
    },
    {
      id: "q4",
      clip: dlg(
        ["M", "Ms. Lee, has the new student arrived yet?"],
        ["W", "Yes, he's here. He's sitting in the back row, and he's already made a friend."],
        ["M", "That's great. He's been quiet since yesterday."],
        ["W", "I think he's happier now."],
      ),
      stem: "새 학생에 대한 설명으로 알맞은 것은?",
      choices: ["아직 오지 않았다", "친구를 못 사귀었다", "어제부터 말이 많았다", "이미 친구를 사귀었다"],
      answer: 3,
      signals: ["he's already made a friend", "He's sitting in the back row", "he's happier now"],
      trap: "he's here, he's sitting, he's happier의 's는 is예요. he's already made는 has made(이미 사귀었다)예요. he's been quiet은 어제부터 조용했다는 뜻이라 말이 많았다는 것은 틀려요.",
    },
  ],
};
