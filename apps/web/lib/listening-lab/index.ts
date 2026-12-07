import type { ListeningUnit } from "./types";
import { unit as mA302 } from "./units/m-a3-02";

// 유닛 레지스트리. 새 유닛은 units/ 에 파일을 만들고 여기에 추가한다.
export const LISTENING_UNITS: ListeningUnit[] = [mA302];

// middleware.ts 가 주소의 대문자를 소문자로 바꾸므로(M-A3-02 → m-a3-02) 대소문자를 구분하지 않는다.
export function getUnit(key: string): ListeningUnit | undefined {
  const k = key.toLowerCase();
  return LISTENING_UNITS.find((u) => u.key.toLowerCase() === k);
}
