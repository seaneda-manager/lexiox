// 강의 대본(narration)에서 음성 합성용 문장(speech)을 만든다.
// eleven_v3 는 한국어 속 영어를 원문 그대로 두는 편이 자연스럽다(한글 발음 치환은 억지스럽게 들려 2026-12-23 폐지).
// [en]…[/en] 표시만 지운다. 자막도 같은 문장이라 문장 타이밍이 그대로 맞는다.
export function toSpeech(narration: string): string {
  return String(narration ?? "").replace(/\[\/?en\]/gi, "").replace(/\s+/g, " ").trim();
}
