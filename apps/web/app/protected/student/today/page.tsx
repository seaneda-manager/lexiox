import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase/server";
import { getTodayBoard, type BoardItem } from "@/lib/student-home/todayBoard";
import { getSubjectReadiness } from "@/lib/planner/readiness";
import { ASSIGNMENT_AREA_LABEL } from "@/lib/assignments/studentAssignmentCalendar";

export const dynamic = "force-dynamic";

// 간결한 "오늘" 화면: 지금 할 일 하나 → 남은 일 → 다른 메뉴.
// 기존 홈(/student)은 그대로 두고 새 주소에서 먼저 써 본다. 스키마 변경 없음.

type Place = "home" | "academy";

/** 집에서 하는 숙제로 보는 배정 종류(middle_general = 중학 정규 교재). 나머지(내신·온라인·시험)는 학원 */
const HOME_KINDS = new Set(["homework", "vocab", "grammar_plan", "middle_general"]);
const placeOf = (it: BoardItem): Place => (HOME_KINDS.has(it.key.split(":")[0]) ? "home" : "academy");

const DOW: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
  일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6,
  "0": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6,
};

const MORE_LINKS = [
  { href: "/vocab/hub-new", label: "단어" },
  { href: "/student/grammar", label: "문법" },
  { href: "/student/test-center", label: "시험" },
  { href: "/student/review", label: "리뷰" },
  { href: "/student/schedule", label: "내 계획" },
  { href: "/student", label: "기존 홈" },
];

/** 원본 제목에 같은 구절이 두 번 들어간 경우가 있어 한 번만 보여 준다 */
const shortTitle = (t: string) => [...new Set(t.split(" · ").map((v) => v.trim()))].join(" · ");

/** 처음에 펼쳐 두는 개수. 나머지는 접는다 */
const VISIBLE = 5;

function TodoRow({ it }: { it: BoardItem }) {
  return (
    <li>
      <Link href={it.href} className="flex min-h-14 items-center gap-3 py-2 hover:bg-neutral-50">
        <span aria-hidden="true" className="h-5 w-5 flex-none rounded-md border-2 border-[#001E54]" />
        <span className="line-clamp-2 min-w-0 flex-1 break-words">{shortTitle(it.title)}</span>
        <span className="flex flex-none flex-col items-end text-xs">
          {it.overdue && <span className="font-bold text-red-700">밀림</span>}
          <span className="text-neutral-600">{ASSIGNMENT_AREA_LABEL[it.area]}</span>
        </span>
      </Link>
    </li>
  );
}

export default async function StudentTodayPage({
  searchParams,
}: {
  searchParams: Promise<{ place?: string }>;
}) {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("program, full_name, name")
    .eq("id", user.id)
    .maybeSingle();

  let academy: { id: string; display_name: string | null; class_days: string[] | null } | null = null;
  for (const col of ["id", "auth_user_id", "user_id", "profile_id"]) {
    const { data } = await supabase
      .from("academy_students")
      .select("id, display_name, class_days")
      .eq(col, user.id)
      .maybeSingle();
    if (data?.id) {
      academy = data as typeof academy;
      break;
    }
  }

  const [board, exams] = await Promise.all([
    getTodayBoard({ supabase, authUserId: user.id, academyStudentId: academy?.id ?? null, streak: null }),
    academy ? getSubjectReadiness(supabase, academy.id).catch(() => []) : Promise.resolve([]),
  ]);

  const exam = [...exams].sort((a, b) => a.dDay - b.dDay)[0] ?? null;
  const name = academy?.display_name ?? profile?.full_name ?? profile?.name ?? "학생";

  // TOEFL·GAP 은 집/학원 구분이 정해지지 않아 한 목록으로 보여 준다
  const split = profile?.program !== "toefl" && profile?.program !== "gap";
  const dow = new Date().getDay();
  const isClassDay = academy?.class_days?.some((d) => DOW[d.toLowerCase()] === dow) ?? false;
  const asked = (await searchParams).place;
  const place: Place = asked === "home" || asked === "academy" ? asked : isClassDay ? "academy" : "home";

  const inPlace = (it: BoardItem) => !split || placeOf(it) === place;
  const open = board.openItems.filter(inPlace);
  const done = board.doneTodayItems.filter(inPlace);

  // 지금 할 일: 하다 멈춘 것 → 밀린 것 → 나머지
  const rank = (it: BoardItem) => (it.status === "in_progress" ? 0 : it.overdue ? 1 : 2);
  const ordered = [...open].sort((a, b) => rank(a) - rank(b) || a.date.localeCompare(b.date));
  const next = ordered[0] ?? null;

  const otherCount = split ? board.openItems.length - open.length : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-neutral-600">{name} 학생</p>
        {split && (
          <nav aria-label="장소" className="flex gap-1 rounded-xl bg-neutral-200/70 p-1">
            {([["home", "집 · 숙제"], ["academy", "학원"]] as const).map(([key, label]) => (
              <Link
                key={key}
                href={`/student/today?place=${key}`}
                aria-current={place === key ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-lg px-5 text-sm font-bold ${
                  place === key ? "bg-[#001E54] text-white" : "text-[#001E54] hover:bg-white"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <section aria-label="지금 할 일" className="flex flex-wrap items-center gap-5 rounded-2xl border border-neutral-200 bg-white p-6">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm text-neutral-600">지금 할 일</p>
          <h1 className="mt-1 break-words text-2xl font-extrabold text-[#001E54]">
            {next ? shortTitle(next.title) : done.length > 0 ? "오늘 할 일을 모두 끝냈어요" : "지금 배정된 일이 없어요"}
          </h1>
          {next && (
            <p className="mt-1 text-sm text-neutral-600">
              {ASSIGNMENT_AREA_LABEL[next.area]}
              {next.overdue ? ` · ${next.date}부터 밀림` : ""}
            </p>
          )}
        </div>
        {next && (
          <Link
            href={next.href}
            className="flex min-h-14 items-center rounded-xl bg-[#FC6600] px-8 text-lg font-extrabold text-[#001E54] hover:brightness-110"
          >
            {next.status === "in_progress" ? "이어하기" : "시작하기"}
          </Link>
        )}
        {exam && (
          <Link href="/student/schedule" className="text-center">
            <span className="block text-3xl font-extrabold tabular-nums text-[#001E54]">D-{exam.dDay}</span>
            <span className="block max-w-36 truncate text-xs text-neutral-600">{exam.examTitle}</span>
          </Link>
        )}
      </section>

      <section aria-labelledby="todo-title" className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex items-baseline justify-between">
          <h2 id="todo-title" className="text-lg font-bold text-[#001E54]">할 일</h2>
          <span className="text-sm text-neutral-600">{done.length} 완료 · {open.length} 남음</span>
        </div>
        {ordered.length === 0 && done.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-600">표시할 일이 없어요.</p>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-200">
            {ordered.slice(0, VISIBLE).map((it) => (
              <TodoRow key={it.key} it={it} />
            ))}
            {ordered.length > VISIBLE && (
              <li>
                <details>
                  <summary className="flex min-h-12 cursor-pointer items-center text-sm font-bold text-[#001E54]">
                    나머지 {ordered.length - VISIBLE}개 보기
                  </summary>
                  <ul className="divide-y divide-neutral-200">
                    {ordered.slice(VISIBLE).map((it) => (
                      <TodoRow key={it.key} it={it} />
                    ))}
                  </ul>
                </details>
              </li>
            )}
            {done.map((it) => (
              <li key={it.key} className="flex min-h-12 items-center gap-3 py-2 text-neutral-500">
                <span aria-hidden="true" className="flex h-5 w-5 flex-none items-center justify-center rounded-md bg-[#001E54] text-xs font-bold text-white">✓</span>
                <span className="min-w-0 flex-1 truncate line-through">{shortTitle(it.title)}</span>
              </li>
            ))}
          </ul>
        )}
        {otherCount > 0 && (
          <Link
            href={`/student/today?place=${place === "home" ? "academy" : "home"}`}
            className="mt-3 block text-sm font-bold text-[#001E54] underline"
          >
            {place === "home" ? "학원" : "집 · 숙제"}에 {otherCount}개가 더 있어요
          </Link>
        )}
      </section>

      <nav aria-label="다른 메뉴" className="flex flex-wrap gap-2">
        {MORE_LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex min-h-11 items-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-[#001E54] hover:border-[#001E54]"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
