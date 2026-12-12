// 리스닝 커리큘럼 카탈로그 (초5~고3, 8단계) — 규격: docs/LISTENING_GRADE_MAP.md §1~§5, docs/LISTENING_CURRICULUM_SPEC.md
// 이 파일은 "무엇을 어떤 순서로 가르칠지"의 뼈대다. 유닛 본문(강의·Drill·Quiz)은 units/ 에 따로 만들고,
// 본문이 있는 유닛은 `legacyKey`(= units/ 의 key)로 연결한다.
import type { AbilityId, BaseLadder, LabTrack, Situation } from "./types";

export type Stage = "J1" | "J2" | "M1" | "M2" | "M3" | "H1" | "H2" | "H3";
export const STAGES: Stage[] = ["J1", "J2", "M1", "M2", "M3", "H1", "H2", "H3"];

export const STAGE_INFO: Record<Stage, { grade: string; label: string; wpm: number; gapSec: number; exam: string }> = {
  J1: { grade: "초5", label: "소리·단어 기초", wpm: 105, gapSec: 1.8, exam: "학교 수행평가" },
  J2: { grade: "초6", label: "짧은 대화 이해", wpm: 120, gapSec: 1.8, exam: "중1 대비" },
  M1: { grade: "중1", label: "중학 기초", wpm: 140, gapSec: 1.2, exam: "시도교육청 듣기평가(20문항)" },
  M2: { grade: "중2", label: "중학 중급", wpm: 155, gapSec: 1.2, exam: "시도교육청 듣기평가(20문항)" },
  M3: { grade: "중3", label: "중학 상급·고등 준비", wpm: 170, gapSec: 1.2, exam: "시도교육청 듣기평가 + 수능형 맛보기" },
  H1: { grade: "고1", label: "수능형 유형 익히기", wpm: 150, gapSec: 1.3, exam: "전국연합학력평가(17문항)" },
  H2: { grade: "고2", label: "전 유형 + 고난도 응답", wpm: 160, gapSec: 1.3, exam: "전국연합학력평가(17문항)" },
  H3: { grade: "고3", label: "17번까지 완성·시간 압박", wpm: 160, gapSec: 1.3, exam: "전국연합·평가원 모의평가·수능" },
};

/** 유닛 종류: 소리 사다리(base), 소리+문법(grammar-ear), 시험 유형(type), 복습(review), 모의(mock) */
export type UnitKind = "ladder" | "grammar-ear" | "type" | "review" | "mock";
/** 유형 연습의 단계: intro 도입 → focus 집중 → polish 숙달·시간 압박 */
export type Phase = "intro" | "focus" | "polish";

export type CurriculumUnit = {
  key: string; // 예: M2-B03, M2-S05
  stage: Stage;
  order: number; // 단계 안 권장 순서(1부터)
  track: LabTrack;
  kind: UnitKind;
  ability: AbilityId;
  title: string;
  focus: string; // 한 줄 설명
  typeCode?: string; // T01… / P1…
  phase?: Phase;
  situations: Situation[];
  ladder?: BaseLadder;
  grammarEar?: string; // 연결할 문법 개념 이름(grammar_concepts 와 매핑은 나중에)
  legacyKey?: string; // units/ 에 본문이 이미 있으면 그 key
};

// ───────────── 시험 유형 ─────────────
type TypeDef = { name: string; ability: AbilityId; focus: string };
export const TYPES: Record<string, TypeDef> = {
  T01: { name: "담화 목적", ability: "A4", focus: "왜 말하는지(공지·요청·안내)를 첫 문장과 결론 신호로 잡기" },
  T02: { name: "의견·입장", ability: "A4", focus: "주장·찬반을 나타내는 표현과 근거 구분" },
  T03: { name: "담화 요지", ability: "A5", focus: "세부가 아니라 반복·결론 문장에서 요지 잡기" },
  T04: { name: "그림 일치·불일치", ability: "A3", focus: "묘사와 그림의 차이를 하나씩 소거" },
  T05: { name: "할 일·부탁", ability: "A3", focus: "누가 무엇을 하기로 했는지, 마지막 결정 잡기" },
  T06: { name: "금액·숫자 계산", ability: "A3", focus: "숫자 소리(13/30)와 할인·수량 계산" },
  T07: { name: "이유", ability: "A3", focus: "because·so·that's why 신호로 이유 찾기" },
  T08: { name: "언급되지 않은 것", ability: "A3", focus: "항목을 들으며 하나씩 지우기(소거)" },
  T09: { name: "내용 일치·불일치", ability: "A3", focus: "안내문 항목별 사실 대조" },
  T10: { name: "도표", ability: "A3", focus: "표·그래프를 보며 들은 조건과 대조" },
  T11: { name: "짧은 대화 응답", ability: "A4", focus: "마지막 말에 이어질 알맞은 응답(35~50단어)" },
  T12: { name: "긴 대화 응답", ability: "A4", focus: "긴 대화의 흐름을 따라 마지막 말에 응답(100단어대)" },
  T13: { name: "상황 설명 후 할 말", ability: "A4", focus: "상황 설명을 듣고 적절한 한마디 고르기" },
  T14: { name: "세트: 담화 주제", ability: "A5", focus: "2회 청취 세트에서 주제 잡기(16번)" },
  T15: { name: "세트: 언급되지 않은 것", ability: "A3", focus: "2회 청취 세트에서 소거(17번)" },
  P1: { name: "그림·단어 매칭", ability: "A2", focus: "들은 단어와 그림 연결" },
  P2: { name: "짧은 대화 응답", ability: "A4", focus: "인사·부탁에 알맞은 응답 고르기" },
  P3: { name: "숫자·시각·요일", ability: "A3", focus: "숫자·시각·요일 정확히 듣기" },
  P4: { name: "장소·물건 고르기", ability: "A3", focus: "장소·물건 묘사를 듣고 고르기" },
};

// 단계별 유형 도입 표 (LISTENING_GRADE_MAP §2). ● intro ◎ focus ○ polish
type Mark = "intro" | "focus" | "polish";
const MATRIX: Record<string, Partial<Record<Stage, Mark>>> = {
  P1: { J1: "intro", J2: "focus", M1: "polish" },
  P2: { J1: "intro", J2: "focus", M1: "polish" },
  P3: { J1: "intro", J2: "focus", M1: "polish" },
  P4: { J1: "intro", J2: "focus", M1: "polish" },
  T04: { J2: "intro", M1: "focus", M2: "focus", M3: "polish", H1: "focus", H2: "polish", H3: "polish" },
  T06: { J2: "intro", M1: "focus", M2: "focus", M3: "polish", H1: "focus", H2: "polish", H3: "polish" },
  T11: { J2: "intro", M1: "focus", M2: "focus", M3: "focus", H1: "focus", H2: "polish", H3: "polish" },
  T05: { M1: "intro", M2: "focus", M3: "focus", H1: "focus", H2: "polish", H3: "polish" },
  T07: { M1: "intro", M2: "focus", M3: "focus", H1: "focus", H2: "polish", H3: "polish" },
  T01: { M2: "intro", M3: "focus", H1: "focus", H2: "polish", H3: "polish" },
  T03: { M2: "intro", M3: "focus", H1: "focus", H2: "polish", H3: "polish" },
  T08: { M2: "intro", M3: "focus", H1: "focus", H2: "polish", H3: "polish" },
  T09: { M3: "intro", H1: "focus", H2: "polish", H3: "polish" },
  T02: { M3: "intro", H1: "focus", H2: "polish", H3: "polish" },
  T12: { M3: "intro", H1: "intro", H2: "focus", H3: "polish" },
  T10: { H1: "intro", H2: "focus", H3: "polish" },
  T13: { H1: "intro", H2: "focus", H3: "polish" },
  T14: { H2: "intro", H3: "focus" },
  T15: { H2: "intro", H3: "focus" },
};
const TYPE_ORDER = ["P1", "P2", "P3", "P4", "T04", "T06", "T11", "T05", "T07", "T01", "T03", "T08", "T09", "T02", "T12", "T10", "T13", "T14", "T15"];

// 단계별 Specific 상황 (LISTENING_GRADE_MAP §4, ◎ 우선)
const STAGE_SITUATIONS: Record<Stage, Situation[]> = {
  J1: ["daily", "school", "shopping"],
  J2: ["daily", "school", "shopping"],
  M1: ["daily", "school", "shopping", "travel"],
  M2: ["daily", "school", "shopping", "travel", "health"],
  M3: ["school", "shopping", "travel", "health", "announcement"],
  H1: ["school", "travel", "health", "announcement", "daily"],
  H2: ["health", "announcement", "lecture", "school", "travel"],
  H3: ["health", "announcement", "lecture", "school", "travel"],
};

// ───────────── Base: 소리 사다리 + 듣기 문법 ─────────────
type BaseDef = { title: string; focus: string; ability: AbilityId; ladder: BaseLadder; grammarEar?: string };
const L = (speed: number, reduction: number, complexity: number): BaseLadder => ({ speed, reduction, complexity });

const BASE: Record<Stage, BaseDef[]> = {
  J1: [
    { title: "알파벳 이름과 소리", focus: "알파벳 이름·대표 소리 구별", ability: "A1", ladder: L(1, 1, 1) },
    { title: "강세 위치", focus: "단어에서 세게 들리는 음절 찾기", ability: "A1", ladder: L(1, 1, 1) },
    { title: "비슷한 소리 구별", focus: "minimal pair (ship/sheep, bat/bad)", ability: "A1", ladder: L(1, 1, 1) },
    { title: "숫자 소리 13 vs 30", focus: "-teen/-ty 구별", ability: "A1", ladder: L(1, 1, 1) },
    { title: "짧은 문장 끊어 듣기", focus: "의미 단위 2~3개로 끊기", ability: "A2", ladder: L(1, 1, 1) },
    { title: "묻는 소리·말하는 소리", focus: "의문문 ↗ / 평서문 ↘ 억양", ability: "A1", ladder: L(1, 1, 1) },
  ],
  J2: [
    { title: "자주 쓰는 연음 입문", focus: "단어+단어 이어 들리기(an apple, pick it up)", ability: "A1", ladder: L(1, 2, 1) },
    { title: "축약 입문 I'm·don't", focus: "I am→I'm, do not→don't 듣기", ability: "A1", ladder: L(1, 2, 1) },
    { title: "듣기 문법: is vs does", focus: "be동사/일반동사 신호 듣기", ability: "A2", ladder: L(1, 2, 1), grammarEar: "be동사·일반동사" },
    { title: "듣기 문법: 3인칭 -s", focus: "He likes… 의 -s 소리 잡기", ability: "A1", ladder: L(1, 2, 1), grammarEar: "3인칭 단수 -s" },
    { title: "시각·요일 빠르게", focus: "숫자 두 개 연속 듣기", ability: "A2", ladder: L(2, 2, 1) },
    { title: "문장 길이 늘리기", focus: "단문 → and/but 접속문", ability: "A2", ladder: L(2, 2, 2) },
  ],
  M1: [
    { title: "연음: 자음+모음", focus: "get up, turn off, look at", ability: "A1", ladder: L(2, 2, 2) },
    { title: "축약: 부정·be", focus: "isn't, aren't, they're, she's", ability: "A1", ladder: L(2, 2, 2) },
    { title: "듣기 문법: can vs can't", focus: "조동사 약화 속 부정 구별", ability: "A1", ladder: L(2, 2, 2), grammarEar: "조동사 can" },
    { title: "듣기 문법: 과거 -ed", focus: "/t/ /d/ /id/ 소리로 과거 파악", ability: "A1", ladder: L(2, 2, 2), grammarEar: "과거시제" },
    { title: "의미 단위 끊기", focus: "전치사구·부사 앞뒤 끊기", ability: "A2", ladder: L(2, 2, 2) },
    { title: "핵심어 먼저 잡기", focus: "내용어(명사·동사)에 강세 두기", ability: "A2", ladder: L(2, 2, 2) },
    { title: "속도 사다리 1.0→1.2x", focus: "같은 문장을 속도만 올려 반복", ability: "A2", ladder: L(3, 2, 2) },
  ],
  M2: [
    { title: "축약: gonna·wanna·gotta", focus: "구어 축약 듣기", ability: "A1", ladder: L(3, 3, 2) },
    { title: "축약: I'd·he'd·we'll", focus: "'d = would/had, 'll 구별", ability: "A1", ladder: L(3, 3, 2), grammarEar: "조동사 would/had" },
    { title: "약화: 조동사·전치사", focus: "to, for, of, have 약화", ability: "A1", ladder: L(3, 3, 2) },
    { title: "듣기 문법: 현재완료 have/has", focus: "'ve, 's(has) 구별", ability: "A1", ladder: L(3, 3, 2), grammarEar: "현재완료" },
    { title: "듣기 문법: 's 소유 vs is vs has", focus: "'s 세 가지 구별", ability: "A2", ladder: L(3, 3, 2), grammarEar: "'s 구별" },
    { title: "의미 단위: 접속문 청크", focus: "and/but/because 앞뒤 끊기", ability: "A2", ladder: L(3, 3, 3) },
    { title: "핵심어 + 숫자 동시에", focus: "숫자·고유명사 놓치지 않기", ability: "A2", ladder: L(3, 3, 3) },
  ],
  M3: [
    { title: "탈락·변형: did you · what do you", focus: "didja, whaddaya", ability: "A1", ladder: L(4, 4, 3) },
    { title: "듣기 문법: would / 가정법 신호", focus: "If I had…, I would… 신호", ability: "A1", ladder: L(4, 4, 3), grammarEar: "가정법 과거" },
    { title: "듣기 문법: 수동태 신호", focus: "was/were + p.p. 소리", ability: "A2", ladder: L(4, 4, 3), grammarEar: "수동태" },
    { title: "관계사 청크 듣기", focus: "who/which/that 뒤에서 의미 단위 잡기", ability: "A2", ladder: L(4, 3, 4) },
    { title: "문장 길이 사다리: 종속절", focus: "when/if/although 종속절 따라가기", ability: "A2", ladder: L(4, 3, 4) },
    { title: "속도 사다리 1.2x", focus: "170 WPM 적응", ability: "A2", ladder: L(5, 3, 3) },
  ],
  H1: [
    { title: "자연속도 연음·탈락 I", focus: "수능 빈출 연음·t 탈락", ability: "A1", ladder: L(4, 4, 3) },
    { title: "억양과 의미", focus: "의문·놀람·불만 억양 구별", ability: "A1", ladder: L(4, 3, 3) },
    { title: "듣기 문법: 수 일치·시제 신호", focus: "소리로 파악하는 시제·수", ability: "A1", ladder: L(4, 4, 3), grammarEar: "시제·수일치" },
    { title: "긴 문장·분사구문 청크", focus: "분사구문·삽입 구조 듣기", ability: "A2", ladder: L(4, 4, 4) },
    { title: "긴 대화(10턴) 따라가기", focus: "턴이 많은 대화에서 화제 전환 잡기", ability: "A2", ladder: L(4, 4, 4) },
    { title: "속도 사다리: 수능 평균", focus: "발화 중 150~170 WPM 적응", ability: "A2", ladder: L(4, 4, 4) },
  ],
  H2: [
    { title: "자연속도 연음·탈락 II", focus: "연속 탈락·구어 변형", ability: "A1", ladder: L(4, 4, 4) },
    { title: "듣기 문법: 가정법·would have p.p.", focus: "'d have 소리로 가정법 완료 파악", ability: "A1", ladder: L(4, 5, 4), grammarEar: "가정법 과거완료" },
    { title: "관계사·삽입 청크", focus: "관계절 안의 내용 놓치지 않기", ability: "A2", ladder: L(4, 4, 5) },
    { title: "속도 1.2x 적응", focus: "빠른 속도에서 청크 유지", ability: "A2", ladder: L(5, 4, 4) },
    { title: "완곡 표현 듣기", focus: "I was wondering if…, Would you mind…", ability: "A2", ladder: L(4, 4, 4) },
  ],
  H3: [
    { title: "연속 탈락·구어 총정리", focus: "L5 소리 변형 총복습", ability: "A1", ladder: L(5, 5, 5) },
    { title: "고난도 구조 청크", focus: "이중 복문·추상어", ability: "A2", ladder: L(5, 5, 5) },
    { title: "세트문항 청취 전략", focus: "2회 청취를 어떻게 쓸지(노트테이킹)", ability: "A2", ladder: L(5, 4, 5) },
    { title: "시간 압박 청취", focus: "선택지 미리 읽고 신호 기다리기", ability: "A2", ladder: L(5, 4, 5) },
  ],
};

// 본문이 이미 있는 유닛 연결 (key → units/ 의 key)
const LEGACY: Record<string, string> = {
  "M2-S07": "M-A3-02", // 고쳐 말하기(but·actually) — T05·T06·T07 공통 함정
  "M2-B01": "M2-B01",
  "M2-B02": "M2-B02",
  "M2-B03": "M2-B03",
  "M2-B04": "M2-B04",
  "M2-B05": "M2-B05",
  "M2-S06": "M2-S06",
};

// ───────────── 카탈로그 생성 ─────────────
function build(): CurriculumUnit[] {
  const out: CurriculumUnit[] = [];
  for (const stage of STAGES) {
    let order = 0;
    const sit = STAGE_SITUATIONS[stage];

    // 1) Base (사다리 + 듣기 문법)
    BASE[stage].forEach((b, i) => {
      out.push({
        key: `${stage}-B${String(i + 1).padStart(2, "0")}`,
        stage,
        order: ++order,
        track: "base",
        kind: b.grammarEar ? "grammar-ear" : "ladder",
        ability: b.ability,
        title: b.title,
        focus: b.focus,
        situations: [],
        ladder: b.ladder,
        grammarEar: b.grammarEar,
      });
    });

    // 2) Specific: 시험 유형 (도입 → 집중 → 숙달 순)
    const rank: Record<Mark, number> = { intro: 0, focus: 1, polish: 2 };
    const types = TYPE_ORDER.filter((t) => MATRIX[t]?.[stage]).sort(
      (a, b) => rank[MATRIX[a][stage]!] - rank[MATRIX[b][stage]!] || TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b),
    );
    types.forEach((t, i) => {
      const def = TYPES[t];
      const phase = MATRIX[t][stage]!;
      const situations = [sit[i % sit.length], sit[(i + 1) % sit.length]];
      const unit: CurriculumUnit = {
        key: `${stage}-S${String(i + 1).padStart(2, "0")}`,
        stage,
        order: ++order,
        track: "specific",
        kind: "type",
        ability: def.ability,
        title: def.name + (phase === "polish" ? " (시간 압박)" : ""),
        focus: def.focus,
        typeCode: t,
        phase,
        situations,
      };
      out.push(unit);
    });

    // 3) 복습·모의
    const isMid = stage.startsWith("M") || stage.startsWith("J");
    out.push({
      key: `${stage}-R01`,
      stage,
      order: ++order,
      track: "specific",
      kind: "review",
      ability: "A3",
      title: `${stage} 종합 복습`,
      focus: "약점 원인(E1~E6)이 많이 나온 유형을 다시 풀기",
      situations: sit.slice(0, 3),
    });
    out.push({
      key: `${stage}-M01`,
      stage,
      order: ++order,
      track: "specific",
      kind: "mock",
      ability: "A5",
      title: isMid && stage !== "M3" ? `${STAGE_INFO[stage].grade} 모의 세트` : `${STAGE_INFO[stage].grade} 실전 모의(${stage.startsWith("H") ? "17" : "20"}문항)`,
      focus: stage.startsWith("H") ? "전국연합 형식 17문항을 한 번에(1회 청취·시간 압박)" : "단계 종합 모의, 통과 판정 입력",
      situations: sit,
    });
  }
  for (const u of out) {
    const k = LEGACY[u.key];
    if (k) u.legacyKey = k;
  }
  return out;
}

export const CURRICULUM: CurriculumUnit[] = build();

export const unitsOfStage = (stage: Stage) => CURRICULUM.filter((u) => u.stage === stage);
export const getCurriculumUnit = (key: string) => CURRICULUM.find((u) => u.key.toLowerCase() === key.toLowerCase());
