/**
 * 학생 계정 사이드바 메뉴 — 하나의 정의에서 "프로그램"으로 걸러서 만든다.
 *
 * 학생은 프로그램(TOEFL / 고등 내신 / 중학 내신 / Jr.)에 속하고, 하나 이상을 동시에 가질 수 있다
 * (허용 조합: 단독 4가지 + TOEFL 과의 복수 3가지 — profiles.track + has_toefl).
 *
 * 구조(모든 학생 공통의 뼈대):
 *   오늘 → 공부(공통) → [프로그램별 섹션들] → 시험·점검 → 연습·게임 → 내 기록 → 설정
 * 프로그램이 달라도 "오늘/시험·점검/내 기록"은 같은 자리에 있고, 달라지는 건 프로그램 섹션뿐이다.
 * 프로그램이 둘 이상이면 섹션이 둘 이상 나란히 보인다 (코드 분기 없이 자연스럽게 합쳐진다).
 */

import {
  BarChart2,
  BookOpen,
  BookText,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  Dumbbell,
  FileCheck,
  Gamepad2,
  Gauge,
  GraduationCap,
  Gift,
  Headphones,
  Home,
  LayoutDashboard,
  Library,
  Mic,
  PenLine,
  Repeat,
  RotateCcw,
  SearchCheck,
  Settings,
  Target,
  TrendingUp,
  Video,
  Zap,
  type LucideProps,
} from "lucide-react";

type Icon = React.ComponentType<LucideProps>;

export type StudentNavItem = {
  section: string;
  label: string;
  href: string;
  icon?: Icon;
  skill?: "reading" | "listening" | "speaking" | "writing";
  also?: string[];
};

export type StudentProgramInput = {
  /** 예전 단일 프로그램 필드 */
  program: "gap" | "toefl" | "lexiox" | null;
  /** 새 구조: 하나만 가질 수 있는 트랙 */
  track: "hi_naesin" | "middle" | "jr" | null;
  /** 새 구조: TOEFL 여부 (다른 트랙과 함께 가능) */
  hasToefl: boolean;
  /** 실제 배정 데이터가 있는지 (track 이 아직 비어 있는 계정 대비) */
  hasHiNaesin: boolean;
  hasMiddleNaesin: boolean;
};

export type StudentPrograms = {
  toefl: boolean;
  hiNaesin: boolean;
  middle: boolean;
  jr: boolean;
};

/** 학생이 속한 프로그램 집합. 어느 것도 아니면(미지정 계정) TOEFL 메뉴로 대체한다. */
export function resolveStudentPrograms(i: StudentProgramInput): StudentPrograms {
  const legacyLexiox = i.program === "lexiox" && !i.track;
  const p: StudentPrograms = {
    toefl: i.hasToefl || i.program === "toefl" || i.program === "gap",
    hiNaesin: i.track === "hi_naesin" || i.hasHiNaesin || legacyLexiox,
    middle: i.track === "middle" || i.hasMiddleNaesin || legacyLexiox,
    jr: i.track === "jr",
  };
  if (!p.toefl && !p.hiNaesin && !p.middle && !p.jr) p.toefl = true;
  return p;
}

// 섹션 이름 (한 곳에서 관리)
export const SS = {
  today: "오늘",
  study: "공부",
  toefl: "TOEFL",
  hi: "Hi-내신",
  regular: "중등 정규",
  middle: "중학 내신",
  jr: "Jr.",
  exam: "시험·점검",
  play: "연습·게임",
  record: "내 기록",
  settings: "설정",
} as const;

export function buildStudentMenu(input: StudentProgramInput): StudentNavItem[] {
  const p = resolveStudentPrograms(input);
  const items: StudentNavItem[] = [];

  // ── 오늘: 하루의 시작점 (프로그램 무관) ──
  items.push(
    { section: SS.today, href: "/student/today", label: "오늘 할 일", icon: Target },
    { section: SS.today, href: "/student/home", label: "홈", icon: Home },
    { section: SS.today, href: "/student/schedule", label: "스케줄", icon: CalendarCheck },
    { section: SS.today, href: "/student/homework", label: "내 숙제", icon: ClipboardCheck },
  );

  // ── 공부(공통): 어떤 프로그램이든 쓰는 것 ──
  items.push(
    { section: SS.study, href: "/vocab/hub-new", label: "단어 학습", icon: Library },
    { section: SS.study, href: "/student/grammar", label: "문법 레슨", icon: BookText },
    { section: SS.study, href: "/student/lectures", label: "강의", icon: Video },
  );

  // ── 프로그램별 섹션 ──
  if (p.toefl) {
    items.push(
      { section: SS.toefl, href: "/updated-reading", label: "Reading", icon: BookOpen, skill: "reading" },
      { section: SS.toefl, href: "/updated-listening", label: "Listening", icon: Headphones, skill: "listening" },
      { section: SS.toefl, href: "/speaking-2026", label: "Speaking", icon: Mic, skill: "speaking" },
      { section: SS.toefl, href: "/updated-writing", label: "Writing", icon: PenLine, skill: "writing" },
      { section: SS.toefl, href: "/grammar-2026", label: "Lexiox Gram", icon: BookText },
    );
  }
  if (p.hiNaesin) {
    // 내신 준비(홈)가 지문 목록·배정·분석을 모두 담는다. 예전 "지문" 메뉴는 같은 내용이라 뺐다(주소는 그대로 열림)
    items.push(
      { section: SS.hi, href: "/hi-naesin", label: "내신 준비", icon: Target, also: ["/hi-naesin/passages", "/hi-naesin/analyze", "/hi-naesin/drill", "/hi-naesin/variant"] },
      { section: SS.hi, href: "/hi-naesin/vocab", label: "내신 어휘", icon: Library },
      { section: SS.hi, href: "/hi-naesin/writing", label: "서술형 연습", icon: PenLine },
      { section: SS.hi, href: "/hi-naesin/review", label: "직전정리", icon: Zap },
      { section: SS.hi, href: "/hi-naesin/stats", label: "내신 현황", icon: BarChart2 },
    );
  }
  if (p.middle) {
    // 정규 수업(교재 진도)과 학교 시험 대비를 따로 둔다
    items.push(
      { section: SS.regular, href: "/student/regular", label: "정규 교재", icon: BookOpen },
      { section: SS.middle, href: "/naesin/middle", label: "단원 드릴", icon: GraduationCap },
    );
  }
  if (p.jr) {
    items.push(
      { section: SS.jr, href: "/jr", label: "Jr. 학습", icon: BookOpen },
      { section: SS.jr, href: "/jr/drill", label: "Jr. 드릴", icon: Target },
    );
  }

  // ── 시험·점검 (프로그램 무관) ──
  // 예상문제·시험 목록·선생님 단어 시험·Daily Tests 는 "시험" 한 곳에서 (아직 안 본 개수도 표시)
  items.push(
    {
      section: SS.exam,
      href: "/student/test-center",
      label: "시험",
      icon: ClipboardList,
      also: ["/student/exams", "/student/tests", "/student/daily-tests", "/vocab/exams"],
    },
    { section: SS.exam, href: "/vocab/test", label: "단어 시험", icon: FileCheck },
    // DeepCheck 는 선생님과 1:1 로 점검받는 체크업이라 시험·점검 쪽에 둔다
    { section: SS.exam, href: "/student/deepcheck", label: "DeepCheck", icon: SearchCheck },
    { section: SS.exam, href: "/student/level-test", label: "레벨 테스트", icon: Gauge },
  );
  // 오답 복습은 토플 문제 오답이라 토플 학생에게만 (단어 복습은 "단어 시험" 안에서 한다)
  if (p.toefl) {
    items.push({ section: SS.exam, href: "/student/review", label: "오답 복습", icon: RotateCcw });
  }

  // ── 연습·게임 ──
  if (p.toefl) {
    items.push(
      { section: SS.play, href: "/speaking-2026/drills", label: "Speaking 훈련", icon: Dumbbell },
      { section: SS.play, href: "/speaking-2026/shadowing", label: "쉐도잉 게임", icon: Repeat },
    );
  }
  items.push(
    { section: SS.play, href: "/langgym", label: "LXGym", icon: Gamepad2 },
    { section: SS.play, href: "/workout/games", label: "단어 게임", icon: Gamepad2, also: ["/workout/play"] },
  );

  // ── 내 기록 ──
  items.push(
    { section: SS.record, href: "/student", label: "학습 현황", icon: LayoutDashboard },
    { section: SS.record, href: "/student/progress", label: "진도·포인트", icon: TrendingUp },
    { section: SS.record, href: "/student/perks", label: "Perk 샵", icon: Gift },
  );

  items.push({ section: SS.settings, href: "/settings", label: "설정", icon: Settings });

  // 같은 경로가 두 번 나오지 않게
  const seen = new Set<string>();
  return items.filter((it) => {
    if (seen.has(it.href)) return false;
    seen.add(it.href);
    return true;
  });
}

// ─────────────────────────────────────────────────────────────
// 상단 메뉴 (학생 화면은 사이드바 대신 상단 탭 + 펼침 메뉴)
// 탭 이름은 2026-12-18 시안(오늘 / 내 지도 / 내 약점 / 기록)을 따르고,
// 기존 메뉴 경로는 모두 이 탭 아래에 그대로 남긴다.
// ─────────────────────────────────────────────────────────────

export type StudentTopColumn = { title?: string; items: StudentNavItem[] };
export type StudentTopGroup = { key: string; label: string; columns: StudentTopColumn[] };

/** 이용 안내(사이드바 프로필 카드에 있던 링크) */
export const STUDENT_GUIDE_ITEM: StudentNavItem = {
  section: SS.settings,
  href: "/student?tour=1",
  label: "이용 안내",
};

export function buildStudentTopNav(input: StudentProgramInput): StudentTopGroup[] {
  const menu = buildStudentMenu(input);
  const inSection = (s: string) => menu.filter((i) => i.section === s);
  const byHref = (...hrefs: string[]) => menu.filter((i) => hrefs.includes(i.href));
  const HI_STATS = "/hi-naesin/stats";

  const study: StudentTopColumn[] = [{ title: "공통", items: inSection(SS.study) }];
  for (const sec of [SS.toefl, SS.hi, SS.regular, SS.middle, SS.jr]) {
    const items = inSection(sec).filter((i) => i.href !== HI_STATS);
    if (items.length) study.push({ title: sec, items });
  }

  const groups: StudentTopGroup[] = [
    { key: "today", label: "오늘", columns: [{ items: inSection(SS.today) }] },
    { key: "study", label: "공부", columns: study },
    { key: "weak", label: "내 약점", columns: [{ items: inSection(SS.exam) }] },
    { key: "map", label: "내 지도", columns: [{ items: byHref("/student", "/student/progress", HI_STATS) }] },
    {
      key: "etc",
      label: "기록·연습",
      columns: [
        { title: SS.play, items: inSection(SS.play) },
        { title: "기타", items: [...byHref("/student/perks"), ...inSection(SS.settings), STUDENT_GUIDE_ITEM] },
      ],
    },
  ];
  return groups.filter((g) => g.columns.some((c) => c.items.length));
}

/** 현재 경로가 이 메뉴 항목에 해당하는지 (가장 긴 일치를 쓰는 건 호출 쪽에서) */
export function studentItemMatches(item: StudentNavItem, pathname: string): boolean {
  const path = (pathname || "/").split("?")[0].replace(/\/+$/, "") || "/";
  const base = item.href.split("?")[0];
  const hit = (h: string) => path === h || (h !== "/student" && path.startsWith(h + "/"));
  return hit(base) || (item.also ?? []).some(hit);
}
