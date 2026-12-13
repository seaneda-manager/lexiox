import type { ListeningUnit } from "./types";
import { unit as mA302 } from "./units/m-a3-02";
import { unit as m2B01 } from "./units/m2-b01";
import { unit as m2B02 } from "./units/m2-b02";
import { unit as m2B03 } from "./units/m2-b03";
import { unit as m2B04 } from "./units/m2-b04";
import { unit as m2B05 } from "./units/m2-b05";
import { unit as m2S06 } from "./units/m2-s06";

// 유닛 레지스트리. 새 유닛은 units/ 에 파일을 만들고 여기에 추가한다.
export const LISTENING_UNITS: ListeningUnit[] = [mA302, m2B01, m2B02, m2B03, m2B04, m2B05, m2S06];

// middleware.ts 가 주소의 대문자를 소문자로 바꾸므로(M-A3-02 → m-a3-02) 대소문자를 구분하지 않는다.
export function getUnit(key: string): ListeningUnit | undefined {
  const k = key.toLowerCase();
  return LISTENING_UNITS.find((u) => u.key.toLowerCase() === k);
}
