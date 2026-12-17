import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffId } from "@/lib/diagnosis/auth";
import { getServiceSupabase } from "@/lib/supabase/service";
import { loadExecution } from "@/lib/teacher/execution";
import { WEEKDAYS } from "@/lib/teacher/oneOnOne";
import { CLEANUP_DAYS } from "@/lib/teacher/feedback";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const hhmm = (t: string) => t.slice(0, 5);

function Bar({ done, total }: { done: number; total: number }) {
  if (!total) return <span className="text-[11px] text-gray-400">배정 없음</span>;
  const pct = Math.round((done / total) * 100);
  const color = pct >= 80 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-400" : "bg-rose-400";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-xs font-semibold text-gray-700">{pct}%</span>
    </div>
  );
}

export default async function TeacherStudentsPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  if (!(await getStaffId())) redirect("/auth/forbidden");

  const sp = await searchParams;
  const kstNow = new Date(Date.now() + 9 * 3600 * 1000);
  const today = kstNow.getUTCDay();
  const today10 = kstNow.toISOString().slice(0, 10);
  const day = sp.day !== undefined && /^[0-6]$/.test(sp.day) ? Number(sp.day) : today;

  const svc = getServiceSupabase();
  const { data: studentRows } = await svc
    .from("academy_students")
    .select("id, display_name, school, grade, user_id, auth_user_id")
    .eq("is_active", true)
    .order("display_name", { ascending: true });
  const students = (studentRows ?? []).map((s: any) => ({
    academyId: s.id as string,
    authId: (s.user_id ?? s.auth_user_id ?? s.id) as string,
    name: (s.display_name ?? "이름 미입력") as string,
    info: [s.school, s.grade].filter(Boolean).join(" · "),
  }));

  const times = await svc.from("student_class_times").select("student_id, weekday, start_time, end_time");
  const timesReady = !times.error;
  const slots = (times.data ?? []) as { student_id: string; weekday: number; start_time: string; end_time: string }[];

  const execution = await loadExecution(students.map((s) => s.authId));

  // 최근 30일 안에 확인 안 한 오답 수 (학생별)
  const sinceIso = new Date(Date.now() - CLEANUP_DAYS * 86400000).toISOString();
  const authToAcademy = new Map(students.map((s) => [s.authId, s.authId]));
  const sess = await svc.from("hi_naesin_sessions").select("id, student_id").in("student_id", [...authToAcademy.keys()]);
  const sessionOwner = new Map((sess.data ?? []).map((x: any) => [x.id as string, x.student_id as string]));
  const pendingFeedback = new Map<string, number>();
  const sIds = [...sessionOwner.keys()];
  for (let i = 0; i < sIds.length; i += 100) {
    const r = await svc.from("hi_naesin_drill_responses").select("session_id").in("session_id", sIds.slice(i, i + 100)).eq("is_correct", false).is("reviewed_at", null).gte("created_at", sinceIso).limit(5000);
    for (const x of r.data ?? []) {
      const o = sessionOwner.get((x as any).session_id);
      if (o) pendingFeedback.set(o, (pendingFeedback.get(o) ?? 0) + 1);
    }
  }

  const logs = await svc.from("student_one_on_one_logs").select("student_id").eq("log_date", today10);
  const loggedToday = new Set((logs.data ?? []).map((l: any) => l.student_id as string));

  // 선택한 요일의 시간대별 묶음
  const groups = new Map<string, typeof students>();
  const scheduled = new Set<string>();
  for (const t of slots.filter((x) => x.weekday === day)) {
    const st = students.find((s) => s.academyId === t.student_id);
    if (!st) continue;
    const key = `${hhmm(t.start_time)}~${hhmm(t.end_time)}`;
    groups.set(key, [...(groups.get(key) ?? []), st]);
    scheduled.add(st.academyId);
  }
  const ordered = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  const registered = new Set(slots.map((s) => s.student_id));
  const unregistered = students.filter((s) => !registered.has(s.academyId));

  const Row = ({ s }: { s: (typeof students)[number] }) => {
    const e = execution.get(s.authId);
    return (
      <Link href={`/teacher/students/${s.authId}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-emerald-50/50">
        <div>
          <p className="text-sm font-semibold text-gray-900">{s.name}</p>
          <p className="text-[11px] text-gray-500">{s.info || "학교 정보 없음"}</p>
        </div>
        <div className="flex items-center gap-3">
          <Bar done={e?.done ?? 0} total={e?.total ?? 0} />
          {!!pendingFeedback.get(s.authId) && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">피드백 {pendingFeedback.get(s.authId)}</span>
          )}
          {day === today && (
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${loggedToday.has(s.authId) ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>
              {loggedToday.has(s.authId) ? "1:1 기록됨" : "1:1 미기록"}
            </span>
          )}
        </div>
      </Link>
    );
  };

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-gray-900">학생 평가</h1>
        <p className="text-xs text-gray-600">수업 시간별 학생과 숙제 실행률입니다. 학생 이름을 누르면 숙제 · 학원 온라인 · 진단 · 1:1 로그를 볼 수 있습니다.</p>
      </header>

      <nav className="flex gap-1" aria-label="요일">
        {WEEKDAYS.map((w, i) => (
          <Link
            key={w}
            href={`/teacher/students?day=${i}`}
            aria-current={i === day ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${i === day ? "bg-gray-900 text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
          >
            {w}
            {i === today && " (오늘)"}
          </Link>
        ))}
      </nav>

      {!timesReady && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          수업 시간 표(20261217000001 마이그레이션)가 아직 없어 시간대별 묶음을 만들 수 없습니다. 적용 후 학생 화면에서 수업 시간을 등록하면 이곳에 나타납니다.
        </p>
      )}

      {timesReady && !ordered.length && (
        <p className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-gray-400">{WEEKDAYS[day]}요일에 등록된 수업이 없습니다.</p>
      )}

      {ordered.map(([time, list]) => (
        <section key={time} className="overflow-hidden rounded-2xl border bg-white">
          <h2 className="border-b bg-gray-50 px-4 py-2 text-sm font-bold text-gray-700">
            {time} <span className="font-normal text-gray-400">· {list.length}명</span>
          </h2>
          <div className="divide-y">{list.map((s) => <Row key={s.academyId} s={s} />)}</div>
        </section>
      ))}

      {timesReady && !!unregistered.length && (
        <section className="overflow-hidden rounded-2xl border border-dashed bg-white">
          <h2 className="border-b bg-gray-50 px-4 py-2 text-sm font-bold text-gray-500">
            수업 시간 미등록 <span className="font-normal text-gray-400">· {unregistered.length}명</span>
          </h2>
          <div className="divide-y">{unregistered.map((s) => <Row key={s.academyId} s={s} />)}</div>
        </section>
      )}

      <p className="text-[11px] text-gray-400">실행률 = 배정된 Hi-내신 드릴 중 한 번이라도 푼 비율입니다.</p>
    </main>
  );
}
