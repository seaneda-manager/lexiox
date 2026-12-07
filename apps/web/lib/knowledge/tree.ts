// 배경지식 분야 트리 (구역 → 분야 → 세부주제). 초안 v0.1 (2026-12-04), 원장 검토 전.
// id 는 학생 기록에 붙는 꼬리표가 되므로 한 번 쓰기 시작하면 바꾸지 말고 label 만 고친다.

export type KnowledgeField = { id: string; label: string; topics: string[] };
export type KnowledgeZone = { id: string; label: string; fields: KnowledgeField[] };

const f = (id: string, label: string, topics: string): KnowledgeField => ({ id, label, topics: topics.split("|") });

export const KNOWLEDGE_TREE: KnowledgeZone[] = [
  {
    id: "nature",
    label: "자연",
    fields: [
      f("nature.biology", "생물", "동물 행동|식물|세포·유전|진화|뇌·신경|해양 생물"),
      f("nature.environment", "환경·생태", "생태계|기후 변화|오염·보전|자원·에너지|농업·식량"),
      f("nature.earth", "지구·지질", "암석·지형|화산·지진|물의 순환|대기·날씨|고생물·화석"),
      f("nature.space", "천문·우주", "태양계|별·은하|우주 탐사|관측 기술"),
      f("nature.physics", "물리", "힘·운동|빛·소리|열·에너지|전기·자기"),
      f("nature.chemistry", "화학", "물질의 성질|화학 반응|생활 속 화학|재료"),
      f("nature.math", "수학·통계", "수와 규칙|확률·통계|논리|그래프 읽기"),
    ],
  },
  {
    id: "society",
    label: "인간·사회",
    fields: [
      f("society.psychology", "심리", "인지·기억|학습·동기|감정|사회 심리|발달|의사결정"),
      f("society.sociology", "사회", "집단·규범|가족·세대|불평등|도시와 공동체"),
      f("society.anthropology", "인류·문화", "인류의 기원|문화 비교|의례·풍습|원시 기술"),
      f("society.economics", "경제·금융", "시장·가격|화폐·금융|소비 행동|무역|개인 재정"),
      f("society.business", "경영·마케팅", "마케팅·광고|조직·리더십|창업|전략"),
      f("society.politics", "정치·행정", "정치 제도|선거·여론|국제 관계|공공 정책"),
      f("society.law", "법·권리", "법의 원리|인권|지식재산|범죄와 정의"),
      f("society.education", "교육", "교수법|학교 제도|유아 교육|평가"),
      f("society.media", "미디어·소통", "언론|디지털 미디어|설득·정보 판별|대인 소통"),
    ],
  },
  {
    id: "humanities",
    label: "인문",
    fields: [
      f("humanities.history", "역사", "고대 문명|중세|근대·산업화|무역·교류|생활사"),
      f("humanities.archaeology", "고고학", "발굴·연대 측정|유물 보존|고대 도시|선사 시대"),
      f("humanities.philosophy", "철학·윤리", "지식과 진리|윤리|과학 철학|사상사"),
      f("humanities.language", "언어", "언어 습득|언어 변화|문자|번역·의사소통"),
      f("humanities.literature", "문학", "소설·서사|시|희곡|비평·문예 사조"),
      f("humanities.religion", "종교·신화", "신화|세계 종교|상징"),
    ],
  },
  {
    id: "arts",
    label: "예술·문화",
    fields: [
      f("arts.visual", "미술", "회화·기법|조각·공예|사진|미술 사조"),
      f("arts.music", "음악", "음악사|악기·음향|작곡·장르"),
      f("arts.stage", "공연·영상", "연극|영화|무용|애니메이션"),
      f("arts.architecture", "건축·도시", "건축 양식|주거|도시 계획|공공 공간"),
      f("arts.leisure", "스포츠·여가·음식", "스포츠|게임|음식 문화|여행·관광"),
    ],
  },
  {
    id: "techhealth",
    label: "기술·건강",
    fields: [
      f("tech.computing", "컴퓨터·AI", "인터넷|소프트웨어|인공지능|정보 보안"),
      f("tech.engineering", "공학·산업", "발명·혁신|교통·기계|제조|로봇"),
      f("health.medicine", "의학·건강", "질병·면역|영양|정신 건강|수면·운동"),
    ],
  },
  {
    id: "life",
    label: "생활·학교",
    fields: [
      f("life.academics", "수업·학사", "수강 신청|과제·보고서|졸업 요건|지도 상담|교환 학생"),
      f("life.campus", "캠퍼스 생활", "기숙사|도서관·서점|식당|동아리·행사|시설 이용"),
      f("life.policy", "학교 정책·변화", "시설 공사|규정 변경|예산·요금|찬반 의견"),
      f("life.career", "진로·일", "진로 상담|아르바이트·인턴|면접|직장 생활"),
      f("life.daily", "일상 생활", "쇼핑·소비|교통|주거|안전|인간관계"),
    ],
  },
];

export const KNOWLEDGE_FIELDS: KnowledgeField[] = KNOWLEDGE_TREE.flatMap((z) => z.fields);

/** tpoSeeds.json 의 f 값 → 분야 id. "other" 는 아래 세부주제별 표로 보낸다. */
export const SEED_FIELD_MAP: Record<string, string> = {
  biology: "nature.biology",
  "environmental science": "nature.environment",
  geology: "nature.earth",
  astronomy: "nature.space",
  physics: "nature.physics",
  chemistry: "nature.chemistry",
  psychology: "society.psychology",
  sociology: "society.sociology",
  anthropology: "society.anthropology",
  economics: "society.economics",
  business: "society.business",
  education: "society.education",
  history: "humanities.history",
  archaeology: "humanities.archaeology",
  philosophy: "humanities.philosophy",
  linguistics: "humanities.language",
  literature: "humanities.literature",
  "art history": "arts.visual",
  music: "arts.music",
  technology: "tech.computing",
  engineering: "tech.engineering",
  health: "health.medicine",
  "campus life": "life.campus",
  "campus policy": "life.policy",
};

const others = (id: string, subjects: string) => subjects.split("|").map((s) => [s, id] as const);

export const SEED_OTHER_MAP: Record<string, string> = Object.fromEntries([
  ...others("society.education", "early childhood education"),
  ...others("life.academics", "university registration and course changes|linguistics term paper planning|university graduation requirements|campus language lab procedures|academic advising / career planning|academic advising and course selection|university study-abroad exchange programs|university course advising|academic writing feedback"),
  ...others("life.career", "university career services|university part-time job placement|campus employment services|philosophy major career advising|sports coaching career preparation"),
  ...others("life.campus", "library circulation policies|campus newspaper editorial dispute|campus bookstore service|campus print services|campus club administration|university financial aid advising|campus theater course logistics|university library services|university payroll administration"),
  ...others("society.politics", "political science, campus elections"),
  ...others("tech.engineering", "food science packaging"),
  ...others("tech.computing", "software engineering testing"),
  ...others("arts.stage", "experimental theater history|film history, early sound cinema"),
  ...others("humanities.philosophy", "postmodern philosophy: grand narratives|ethics and value theory"),
  ...others("arts.architecture", "residential architecture history|urban planning, pedestrian malls|suburban housing architecture"),
  ...others("society.business", "green marketing history|advertising media placement|competitor analysis strategy|commercial fossil trade benefits"),
  ...others("humanities.literature", "narrative point of view in fiction"),
  ...others("nature.earth", "lake disappearance processes"),
  ...others("humanities.archaeology", "artifact preservation conditions"),
]);

/** 기출 씨앗 1건의 분야 id. 분류할 근거가 없으면 null. */
export function fieldOfSeed(seed: { f: string; s: string }): string | null {
  return SEED_FIELD_MAP[seed.f] ?? SEED_OTHER_MAP[seed.s] ?? null;
}
