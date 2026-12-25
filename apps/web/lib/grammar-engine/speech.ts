// 강의 대본(narration)에서 음성 합성용 문장(speech)을 만든다.
// eleven_v3 는 한국어 속 영어를 원문 그대로 두는 편이 자연스럽다(한글 발음 치환은 억지스럽게 들려 2026-12-23 폐지).
// [en]…[/en] 표시만 지운다. 자막도 같은 문장이라 문장 타이밍이 그대로 맞는다.

// 예외: 따로 떨어져 있으면 약자(A.M., A.T., I.T.)로 읽히는 단어만 소리를 바꾼다.
const ACRONYM_LIKE: Record<string, string> = { am: "앰", at: "앳", it: "잇" };

// 한 단어이거나 쉼표로 나열한 낱말들일 때만 바꾼다(문장·구 속의 I am, at ten 등은 그대로).
function fixAcronymLike(content: string): string {
  const items = content.split(",");
  if (!items.every((x) => /^\s*[A-Za-z'’]+\s*$/.test(x))) return content;
  return items.map((x) => x.replace(x.trim(), ACRONYM_LIKE[x.trim().toLowerCase()] ?? x.trim())).join(",");
}

export function toSpeech(narration: string): string {
  return String(narration ?? "")
    .replace(/\[en\]([\s\S]*?)\[\/en\]/gi, (_m, content: string) => fixAcronymLike(content))
    .replace(/\[\/?en\]/gi, "")
    // "5형식"은 "4형식"처럼, "2형식"은 "두 형식"처럼 들려 숫자를 한자어로 적어 보낸다(자막은 그대로).
    .replace(/[1-5](?=형식)/g, (d) => "일이삼사오"[Number(d) - 1])
    // that 에 조사가 바로 붙으면 "데/덧"처럼 읽혀 띄어서 읽힌다(자막은 대본을 쓰므로 그대로 보인다).
    .replace(/\bthat(?=[가-힣])/gi, "$& ")
    .replace(/\s+/g, " ")
    .trim();
}
