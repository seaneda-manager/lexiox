// 리스닝 랩 유닛 타입 — 규격: docs/LISTENING_CURRICULUM_SPEC.md

export type AbilityId = "A1" | "A2" | "A3" | "A4" | "A5";
export type LabLevel = "J" | "M" | "H";

/** Base = 소리(연음·발음·리듬·인토네이션 등 어디서나 쓰는 기초), Specific = 내용(상황별 담화). */
export type LabTrack = "base" | "specific";

/** Specific 트랙의 상황(Situation). 한 유닛이 여러 상황의 스크립트를 섞어도 된다. */
export type Situation = "daily" | "school" | "shopping" | "travel" | "health" | "announcement" | "lecture";

/** 오디오 한 덩어리. audioUrl 이 있으면 그걸 재생하고, 없으면 브라우저 음성(임시)으로 읽는다. */
export type Clip = {
  lines: { speaker: "M" | "W" | "N"; text: string }[]; // N = 낭독(화자 없음)
  audioUrl?: string;
};

export type LectureScene = {
  title: string;
  lines: string[]; // 판서. [b]…[/b] 는 강조. 영어 예문 아래엔 한글 해석을 같이 쓴다.
  narration: string; // 한국어 설명(자막)
  audioUrl?: string;
};

export type DictationItem = { id: string; clip: Clip; before: string; after: string; accept: string[]; hint?: string };
export type PickItem = { id: string; clip: Clip; stem: string; choices: string[]; answer: number };
export type QuizItem = {
  id: string;
  clip: Clip;
  stem: string;
  choices: string[]; // 4지
  answer: number; // 0-based
  signals: string[]; // 스크립트에서 강조할 정정 신호 구절
  trap: string; // 함정 해설(분석 단계)
};

/** Base 사다리 3축의 단계(1이 가장 쉬움). Base 유닛만 둔다. */
export type BaseLadder = { speed: number; reduction: number; complexity: number };

export type ListeningUnit = {
  key: string; // M-A3-02
  level: LabLevel;
  track: LabTrack;
  ability: AbilityId;
  situations: Situation[]; // Base 유닛은 비워 둔다
  ladder?: BaseLadder; // Base 유닛: 속도·소리 탈락·문장 복잡성 단계
  tags?: string[]; // 예: "grammar-ear" (듣기 문법)
  grammarConceptKey?: string; // 문법 엔진 개념 key — 오답 시 해당 레슨으로 안내
  title: string;
  summary: string;
  lecture: LectureScene[];
  drillDictation: DictationItem[];
  drillPick: PickItem[];
  quiz: QuizItem[];
};

export type CauseCode = "E1" | "E2" | "E3" | "E4" | "E5" | "E6" | "E7";
