import type { ListeningUnit } from "../types";

// 중2 교재 Part 1 · 소리(Base) · A1 · 축약: gonna · wanna · gotta
// 사다리: 속도 3 / 탈락 3 / 복잡성 2. 정답 위치 C·A·D·B. 대본 속 gonna/wanna/gotta 는 소리를 만들기 위해 구어 철자로 둔다.
const dlg = (...rows: [("M" | "W"), string][]) => ({ lines: rows.map(([speaker, text]) => ({ speaker, text })) });

export const unit: ListeningUnit = {
  key: "M2-B01",
  level: "M",
  track: "base",
  ability: "A1",
  situations: [],
  ladder: { speed: 3, reduction: 3, complexity: 2 },
  tags: ["reduction"],
  title: "축약: gonna · wanna · gotta",
  summary: "going to · want to · got to 가 한 덩어리로 뭉개져 들리는 소리를 알아듣는 연습",
  lecture: [
    {
      title: "글자와 소리가 달라요",
      lines: [
        "I am [b]going to[/b] call you. → I'm [b]gonna[/b] call you.",
        "→ 내가 너한테 전화할 거야.",
        "빠르게 말하면 두 단어가 [b]한 단어[/b]처럼 들린다",
      ],
      narration: "영어를 빠르게 말하면 going to는 gonna, want to는 wanna처럼 한 단어로 뭉개져 들려요. 책에서 본 철자와 소리가 달라서 아는 표현인데도 안 들리는 거예요.",
    },
    {
      title: "세 가지 소리",
      lines: [
        "[b]going to[/b] → [b]gonna[/b] (거나) … ~할 거야",
        "[b]want to[/b] → [b]wanna[/b] (워너) … ~하고 싶어",
        "[b]got to / have to[/b] → [b]gotta[/b] (가러) … ~해야 해",
        "I'm gonna eat. / I wanna eat. / I gotta eat.",
        "→ 먹을 거야. / 먹고 싶어. / 먹어야 해.",
      ],
      narration: "gonna는 거나, wanna는 워너, gotta는 가러처럼 들려요. 뒤에 오는 동사 원형이 핵심이에요. 소리는 비슷해도 뜻은 할 거야, 하고 싶어, 해야 해로 달라요.",
    },
    {
      title: "이렇게 구별하세요",
      lines: [
        "[b]앞 소리[/b]를 먼저 잡는다: I'm → gonna / I → wanna, gotta",
        "[b]뜻[/b]은 문맥으로 확인: 계획인지, 바람인지, 의무인지",
        "Do you [b]wanna[/b] come? → 올래? (권유)",
        "She [b]gotta[/b] leave. → 그녀는 가야 해. (의무)",
      ],
      narration: "I'm 뒤에는 gonna, I 뒤에는 wanna나 gotta가 자주 와요. 그리고 문맥을 보세요. 계획이면 gonna, 바람이면 wanna, 해야 하는 일이면 gotta예요.",
    },
    {
      title: "소리 내어 따라 해 보세요",
      lines: [
        "I'm gonna be late.  늦을 것 같아.",
        "What do you wanna eat?  뭐 먹고 싶어?",
        "I gotta go now.  지금 가야 해.",
        "→ 입으로 따라 하면 귀가 빨리 열린다",
      ],
      narration: "들리는 대로 따라 말해 보세요. 입으로 해 본 소리는 귀에도 더 잘 들려요. 이제 연습해 볼까요?",
    },
  ],
  drillDictation: [
    { id: "d1", clip: dlg(["W", "I'm gonna call you tonight."]), before: "I'm", after: "call you tonight.", accept: ["gonna", "going to"], hint: "~할 거야" },
    { id: "d2", clip: dlg(["M", "What do you wanna eat for lunch?"]), before: "What do you", after: "eat for lunch?", accept: ["wanna", "want to"], hint: "~하고 싶어" },
    { id: "d3", clip: dlg(["W", "Sorry, I gotta go home now."]), before: "Sorry, I", after: "go home now.", accept: ["gotta", "got to", "have to"], hint: "~해야 해" },
    { id: "d4", clip: dlg(["M", "She's gonna wanna see this."]), before: "She's", after: "wanna see this.", accept: ["gonna", "going to"], hint: "~할 거야" },
  ],
  drillPick: [
    {
      id: "p1",
      clip: dlg(["W", "I'm gonna watch a movie tonight."]),
      stem: "여자는 오늘 밤에 무엇을 할 계획인가?",
      choices: ["영화를 본다", "책을 읽는다", "친구를 만난다"],
      answer: 0,
    },
    {
      id: "p2",
      clip: dlg(["M", "I wanna try that new pizza place."]),
      stem: "남자가 원하는 것은?",
      choices: ["새 피자집에 가 보기", "집에서 요리하기", "영화 보기"],
      answer: 0,
    },
    {
      id: "p3",
      clip: dlg(["W", "I gotta finish my homework first."]),
      stem: "여자가 먼저 해야 하는 일은?",
      choices: ["숙제를 끝낸다", "청소를 한다", "저녁을 먹는다"],
      answer: 0,
    },
  ],
  quiz: [
    {
      id: "q1",
      clip: dlg(
        ["M", "Hey Sue, are you busy this Saturday?"],
        ["W", "Kind of. I gotta clean my room in the morning, and then I'm gonna meet Amy at two."],
        ["M", "Oh, I wanna go to the new museum. Wanna come with us?"],
        ["W", "Sure! I'll ask Amy."],
      ),
      stem: "토요일에 여자가 아침에 해야 하는 일은?",
      choices: ["박물관에 간다", "Amy를 만난다", "방을 청소한다", "숙제를 한다"],
      answer: 2,
      signals: ["gotta clean my room", "gonna meet Amy at two", "wanna go to the new museum"],
      trap: "gotta(해야 해)는 의무, gonna(할 거야)는 계획, wanna(하고 싶어)는 바람이에요. 아침의 의무는 방 청소(gotta), 오후 2시는 Amy와의 약속(gonna)이에요.",
    },
    {
      id: "q2",
      clip: dlg(
        ["W", "Tom, what are you gonna do after school?"],
        ["M", "I wanna play soccer, but I gotta see my dentist at four."],
        ["W", "Oh, that's too bad. Are you gonna go straight there?"],
        ["M", "Yeah. Maybe I'll play for an hour tomorrow instead."],
      ),
      stem: "남자가 방과 후에 실제로 할 일은?",
      choices: ["치과에 간다", "축구를 한다", "도서관에 간다", "집에서 쉰다"],
      answer: 0,
      signals: ["wanna play soccer", "gotta see my dentist", "go straight there"],
      trap: "wanna(하고 싶다)는 원하는 것일 뿐 실제 일정이 아니에요. but 뒤의 gotta(해야 한다)가 실제로 할 일이고, 축구는 내일로 미뤘어요.",
    },
    {
      id: "q3",
      clip: dlg(
        ["M", "Mom, I'm gonna go to Jake's house. We gotta work on our science project."],
        ["W", "Okay, but you gotta be home by six. We're having dinner with Grandma."],
        ["M", "No problem. I wanna see Grandma, too. Is she gonna bring her famous cake?"],
        ["W", "I think so."],
      ),
      stem: "남자가 집에 와야 하는 이유는?",
      choices: ["숙제를 해야 해서", "과학 프로젝트를 끝내야 해서", "친구가 오기로 해서", "할머니와 저녁을 먹어서"],
      answer: 3,
      signals: ["gotta be home by six", "dinner with Grandma", "wanna see Grandma"],
      trap: "gotta work on(프로젝트)는 Jake네 가는 이유이고, 집에 6시까지 와야 하는 이유(gotta be home)는 할머니와의 저녁이에요. 질문이 묻는 대상을 정확히 확인하세요.",
    },
    {
      id: "q4",
      clip: dlg(
        ["W", "I wanna buy a gift for Dad. His birthday is next week."],
        ["M", "What's he gonna like? Maybe a book?"],
        ["W", "He doesn't wanna read much these days. I think he'd rather have a new watch."],
        ["M", "Good idea. We gotta go to the mall this weekend then."],
      ),
      stem: "두 사람이 하기로 한 일은?",
      choices: ["책을 사 준다", "주말에 쇼핑몰에 간다", "아빠와 영화를 본다", "시계를 고친다"],
      answer: 1,
      signals: ["doesn't wanna read", "a new watch", "gotta go to the mall this weekend"],
      trap: "책은 남자의 제안이었지만 아빠가 읽기 싫어한다(doesn't wanna)고 해서 취소됐어요. 시계를 사러 이번 주말에 쇼핑몰에 가야 한다(gotta)가 최종 결정이에요.",
    },
  ],
};
