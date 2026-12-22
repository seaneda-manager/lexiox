import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase/server";
import { getTodayBoard, type BoardItem } from "@/lib/student-home/todayBoard";
import { ASSIGNMENT_AREA_LABEL } from "@/lib/assignments/studentAssignmentCalendar";

export const dynamic = "force-dynamic";

// 중등 정규 대문: 정규 교재 수업에서 쓰는 것들을 한 곳에 모은다.
// 새 데이터는 만들지 않고, 지금 배정된 정규 교재(middle_general)와 기존 화면으로 가는 길만 보여 준다.

const TOOLS = [
  { href: "/vocab/hub-new", label: "단어 학습", note: "교과서·평소 단어장" },
  { href: "/student/grammar", label: "문법 레슨", note: "설명 · 깜지 · 문제" },
  { href: "/student/lectures", label: "강의", note: "해설 영상" },
  { href: "/student/homework", label: "내 숙제", note: "교재 숙제 · 답 제출" },
  { href: "/student/test-center", label: "시험", note: "단어 시험 · 정기 시험" },
  { href: "/student/review", label: "복습", note: "틀린 문항 다시 보기" },
];

const shortTitle = (t: string) => [...new Set(t.split(" · ").map((v) => v.trim()))].join(" · ");

export default async function MiddleRegularPage() {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  let academyId: string | null = null;
  for (const col of ["id", "auth_user_id", "user_id", "profile_id"]) {
    const { data } = await supabase.from("academy_students").select("id").eq(col, user.id).maybeSingle();
    if (data?.id) {
      academyId = data.id as string;
      break;
    }
  }

  const board = await getTodayBoard({ supabase, authUserId: user.id, academyStudentId: academyId, streak: null });
  const isRegular = (it: BoardItem) => it.key.startsWith("middle_general:");
  const open = board.openItems.filter(isRegular);
  const done = board.doneTodayItems.filter(isRegular);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">중등 정규</p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#001E54]">정규 교재</h1>
        <p className="mt-1 text-sm text-neutral-600">정규 수업 교재로 하는 숙제와 공부를 여기서 시작합니다.</p>
      </header>

      <section aria-labelledby="reg-open" className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex items-baseline justify-between">
          <h2 id="reg-open" className="text-lg font-bold text-[#001E54]">지금 배정된 정규 교재</h2>
          <span className="text-sm text-neutral-600">{done.length} 완료 · {open.length} 남음</span>
        </div>
        {open.length === 0 && done.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-600">지금 배정된 정규 교재가 없어요.</p>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-200">
            {open.map((it) => (
              <li key={it.key}>
                <Link href={it.href} className="flex min-h-14 items-center gap-3 py-2 hover:bg-neutral-50">
                  <span aria-hidden="true" className="h-5 w-5 flex-none rounded-md border-2 border-[#001E54]" />
                  <span className="line-clamp-2 min-w-0 flex-1 break-words">{shortTitle(it.title)}</span>
                  <span className="flex flex-none flex-col items-end text-xs">
                    {it.overdue && <span className="font-bold text-red-700">밀림</span>}
                    <span className="text-neutral-600">{ASSIGNMENT_AREA_LABEL[it.area]}</span>
                  </span>
                </Link>
              </li>
            ))}
            {done.map((it) => (
              <li key={it.key} className="flex min-h-12 items-center gap-3 py-2 text-neutral-500">
                <span aria-hidden="true" className="flex h-5 w-5 flex-none items-center justify-center rounded-md bg-[#001E54] text-xs font-bold text-white">✓</span>
                <span className="min-w-0 flex-1 truncate line-through">{shortTitle(it.title)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="reg-tools" className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 id="reg-tools" className="text-lg font-bold text-[#001E54]">정규 수업 도구</h2>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {TOOLS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="flex min-h-16 flex-col justify-center rounded-xl border-2 border-neutral-200 px-4 py-2 hover:border-[#FC6600]"
            >
              <span className="font-bold text-[#001E54]">{t.label}</span>
              <span className="text-sm text-neutral-600">{t.note}</span>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-xs text-neutral-500">교재 해석 · 단어 분석 · 문제풀이 · 답 번호 입력은 준비 중입니다.</p>
      </section>
    </div>
  );
}
