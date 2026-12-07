import type { CauseCode } from "./types";

// 오답 원인 택소노미 (규격서 §4). 학생에게는 쉬운 말로 보여 준다.
export const CAUSES: { code: CauseCode; label: string; hint: string }[] = [
  { code: "E1", label: "소리가 안 들렸어요", hint: "알던 단어인데 못 알아들음" },
  { code: "E2", label: "모르는 단어가 있었어요", hint: "뜻을 몰라서 놓침" },
  { code: "E3", label: "들었는데 해석이 늦었어요", hint: "앞을 생각하다 뒤를 놓침" },
  { code: "E4", label: "함정에 걸렸어요", hint: "고쳐 말하기·반전을 놓침" },
  { code: "E5", label: "상황·의도를 몰랐어요", hint: "말의 목적을 파악 못 함" },
  { code: "E6", label: "전체 흐름을 놓쳤어요", hint: "세부에만 매달림" },
  { code: "E7", label: "집중이 끊겼어요", hint: "부주의·실수" },
];
