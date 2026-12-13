import type { ListeningUnit } from "../types";

// 중2 교재 Part 1 · 소리(Base) · 듣기 문법 · 's 소유 vs is vs has
// 사다리: 속도 3 / 탈락 3 / 복잡성 2. 정답 위치 B·D·A·C.
const dlg = (...rows: [("M" | "W"), string][]) => ({ lines: rows.map(([speaker, text]) => ({ speaker, text })) });

export const unit: ListeningUnit = {
  key: "M2-B05",
  level: "M",
  track: "base",
  ability: "A2",
  situations: [],
  ladder: { speed: 3, reduction: 3, complexity: 2 },
  tags: ["grammar-ear"],
  title: "듣기 문법: 's 가 is 인지 has 인지 소유인지",
  summary: "소리는 똑같은 's 를 뒤에 오는 말로 구별해서 시제·의미를 바로 잡는 연습",
  lecture: [
    {
      title: "'s 는 소리가 같아요",
      lines: [
        "Tom[b]'s[/b] bag → 톰의 가방 (소유)",
        "Tom[b]'s[/b] tired. → 톰은 피곤해. (is)",
        "Tom[b]'s[/b] finished. → 톰은 끝냈어. (has)",
        "→ 세 가지 모두 [b]'z[/b] 소리 하나",
      ],
      narration: "아포스트로피 s는 세 가지 뜻이 있는데 소리는 똑같아요. 소유, is, 그리고 has예요. 그래서 소리만 들어서는 구별이 안 되고, 뒤에 오는 말로 판단해야 해요.",
    },
    {
      title: "뒤를 보고 판단하세요",
      lines: [
        "'s + [b]명사[/b] → 소유: Tom's [b]bag[/b]",
        "'s + [b]형용사 / -ing / 장소[/b] → is: He's [b]tired[/b] / [b]running[/b] / [b]at home[/b]",
        "'s + [b]과거분사(-ed, 불규칙)[/b] → has: He's [b]finished[/b] / [b]gone[/b]",
        "He's got … → has got (가지고 있다)",
      ],
      narration: "뒤에 명사가 오면 소유, 형용사나 ing, 장소가 오면 is, 그리고 과거분사가 오면 has예요. finished, gone처럼 동사의 완료형이 들리면 has라고 판단하세요.",
    },
    {
      title: "has 는 뜻이 달라져요",
      lines: [
        "She's [b]gone[/b] to the library. → 그녀는 도서관에 갔어. (지금 여기 없음)",
        "She's [b]going[/b] to the library. → 그녀는 도서관에 가는 중이야.",
        "He's [b]lost[/b] his phone. → 그는 휴대폰을 잃어버렸어. (지금도 없음)",
        "→ [b]has + p.p.[/b] 는 지금 상태까지 말한다",
      ],
      narration: "has일 때는 지금의 상태까지 알려 줘요. She's gone이면 지금 여기 없다는 뜻이고, She's going은 가는 중이라는 뜻이에요. 한 글자 차이로 상황이 달라져요.",
    },
    {
      title: "이렇게 들으세요",
      lines: [
        "1. 's 소리를 듣고 [b]잠깐 멈추지 않는다[/b]",
        "2. 바로 뒤 단어에 귀를 둔다 (명사? 형용사? -ing? p.p.?)",
        "3. 의미 확정: 소유 / is / has",
      ],
      narration: "'s에서 멈추지 말고 바로 뒤 단어를 잡으세요. 명사냐, 형용사냐, ing냐, 과거분사냐. 그것만 알면 의미가 정해져요. 이제 연습해 볼까요?",
    },
  ],
  drillDictation: [
    { id: "d1", clip: dlg(["W", "Jenny's finished her homework."]), before: "Jenny", after: "finished her homework.", accept: ["has"], hint: "'s = ?" },
    { id: "d2", clip: dlg(["M", "Tom's really tired today."]), before: "Tom", after: "really tired today.", accept: ["is"], hint: "'s = ?" },
    { id: "d3", clip: dlg(["W", "My brother's gone to school."]), before: "My brother", after: "gone to school.", accept: ["has"], hint: "'s = ?" },
    { id: "d4", clip: dlg(["M", "She's reading a book now."]), before: "She", after: "reading a book now.", accept: ["is"], hint: "'s = ?" },
  ],
  drillPick: [
    {
      id: "p1",
      clip: dlg(["W", "This is Anna's umbrella."]),
      stem: "'s 의 뜻은?",
      choices: ["is", "소유 (~의)", "has"],
      answer: 1,
    },
    {
      id: "p2",
      clip: dlg(["M", "He's lost his keys."]),
      stem: "'s 의 뜻은?",
      choices: ["is", "소유 (~의)", "has"],
      answer: 2,
    },
    {
      id: "p3",
      clip: dlg(["W", "Mina's waiting outside."]),
      stem: "'s 의 뜻은?",
      choices: ["is", "소유 (~의)", "has"],
      answer: 0,
    },
  ],
  quiz: [
    {
      id: "q1",
      clip: dlg(
        ["M", "Hi, Ms. Lee. Is Jiho here? I need to give him this book."],
        ["W", "Oh, he's gone to the nurse's office. He felt sick during math class."],
        ["M", "I see. When will he be back?"],
        ["W", "I'm not sure. Maybe in twenty minutes."],
      ),
      stem: "지호는 지금 어디에 있는가?",
      choices: ["수학 교실에서 수업 중이다", "보건실에 가 있다", "도서관에서 공부 중이다", "집에 갔다"],
      answer: 1,
      signals: ["he's gone to the nurse's office", "felt sick"],
      trap: "he's gone 은 has gone 이라서 '지금 여기 없다'는 뜻이에요. going(가는 중)과 구별하세요. nurse's 의 's 는 소유(보건 선생님의)예요.",
    },
    {
      id: "q2",
      clip: dlg(
        ["W", "Dad, where's my phone? I can't find it."],
        ["M", "Isn't it on the table? Oh, wait. Your brother's taken it to his room to play a game."],
        ["W", "Again? He's always doing that! I'll go and get it back."],
        ["M", "Please talk nicely to him."],
      ),
      stem: "휴대폰은 지금 어디에 있는가?",
      choices: ["식탁 위", "아빠 방", "엄마 가방 안", "남동생 방"],
      answer: 3,
      signals: ["where's my phone", "Your brother's taken it to his room", "He's always doing that"],
      trap: "Your brother's taken 의 's 는 has(taken = 가져갔다)예요. 식탁은 아빠의 추측이었고, 'Oh, wait' 뒤에 정정됐어요. 남동생이 자기 방으로 가져갔어요.",
    },
    {
      id: "q3",
      clip: dlg(
        ["M", "Is Amy at the party? I don't see her."],
        ["W", "She's coming. She's just called me. She's stuck in traffic."],
        ["M", "Oh, I see. Then let's wait for her before we cut the cake."],
        ["W", "Good idea."],
      ),
      stem: "두 사람이 케이크를 자르기 전에 기다리는 이유는?",
      choices: ["Amy가 오는 중이라서", "Amy가 이미 집에 가서", "케이크가 아직 오지 않아서", "파티가 취소되어서"],
      answer: 0,
      signals: ["She's coming", "She's just called me", "stuck in traffic", "wait for her"],
      trap: "She's coming 은 is, She's just called 는 has예요. 같은 's 도 뒤가 -ing면 is(오는 중), p.p.면 has(전화했다)입니다.",
    },
    {
      id: "q4",
      clip: dlg(
        ["W", "Mr. Park's class was so fun today. He's brought a real violin to school."],
        ["M", "Really? My music teacher's got a guitar, but he never brings it."],
        ["W", "Mr. Park's going to play for us again tomorrow."],
        ["M", "I wish I were in his class!"],
      ),
      stem: "내일 박 선생님이 할 일은?",
      choices: ["새 악기를 사 온다", "기타를 가져온다", "다시 바이올린을 연주해 준다", "수업을 취소한다"],
      answer: 2,
      signals: ["He's brought a real violin", "Mr. Park's going to play for us again tomorrow"],
      trap: "He's brought(has brought)는 오늘 일, Mr. Park's going to play 는 내일의 계획이에요. 기타는 다른 선생님 이야기(got a guitar)예요.",
    },
  ],
};
