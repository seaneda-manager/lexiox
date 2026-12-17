import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffId } from "@/lib/diagnosis/auth";
import { BUCKETS, loadBacklog, loadStudentQueue } from "@/lib/teacher/feedback";
import CleanupPanel from "./_components/CleanupPanel";
import QueueList from "./_components/QueueList";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const tone: Record<string, string> = {
  "오늘": "border-emerald-300 bg-emerald-50 text-emerald-800",
  "2~7일": "border-sky-300 bg-sky-50 text-sky-800",
  "8~30일": "border-amber-300 bg-amber-50 text-amber-800",
  "30일+": "border-rose-300 bg-rose-50 text-rose-800",
};

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  if (!(await getStaffId())) redirect("/auth/forbidden");
  const sp = await searchParams;
  const studentId = sp.student && /^[0-9a-f-]{36}$/i.test(sp.student) ? sp.student : null;
  const backlog = await loadBacklog();

  if (studentId) {
    const info = backlog.perStudent.find((p) => p.studentId === studentId);
    const items = await loadStudentQueue(studentId);
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <Link href="/teacher/feedback" className="text-xs text-slate-500">← 피드백 현황</Link>
        <h1 className="text-xl font-bold">{info?.name ?? "학생"} · 오답 피드백</h1>
        <QueueList studentId={studentId} items={items} />
        <Link href={`/teacher/students/${studentId}?tab=log`} className="inline-block text-xs text-indigo-600 underline">1:1 로그 쓰러 가기</Link>
      </main>
    );
  }

  const recent = BUCKETS.filter((b) => b !== "30일+").reduce((a, b) => a + backlog.byBucket[b], 0);
  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <header>
        <h1 className="text-xl font-bold text-slate-900">피드백 현황</h1>
        <p className="text-xs text-slate-500">학생이 틀린 문제 중 선생님이 아직 확인하지 않은 것입니다. 확인하면 줄어듭니다.</p>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {BUCKETS.map((b) => (
          <div key={b} className={`rounded-xl border-2 p-3 ${tone[b]}`}>
            <p className="text-xs font-semibold">{b}</p>
            <p className="text-2xl font-bold">{backlog.byBucket[b].toLocaleString()}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        미확인 오답 전체 {backlog.total.toLocaleString()}건 · 최근 30일 {recent}건 · 쓰기 리뷰 미작성 {backlog.openWriting}건 · 말하기 리뷰 미작성 {backlog.openSpeaking}건
      </p>

      <CleanupPanel wrong={backlog.byBucket["30일+"]} writing={backlog.oldWriting} speaking={backlog.oldSpeaking} ready={backlog.cleanupReady} />
      {backlog.lastCleanup && (
        <p className="text-xs text-slate-500">
          마지막 정리: {new Date(backlog.lastCleanup.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} · 오답 {backlog.lastCleanup.wrong_closed}건, 쓰기 {backlog.lastCleanup.writing_closed}건, 말하기 {backlog.lastCleanup.speaking_closed}건
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border bg-white">
        <h2 className="border-b bg-slate-50 px-4 py-2 text-sm font-bold text-slate-700">학생별 (누르면 최근 30일 오답 확인)</h2>
        {!backlog.perStudent.length && <p className="p-6 text-center text-sm text-slate-400">미확인 오답이 없습니다.</p>}
        <ul className="divide-y">
          {backlog.perStudent.map((s) => (
            <li key={s.studentId}>
              <Link href={`/teacher/feedback?student=${s.studentId}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50">
                <span className="text-sm font-semibold">{s.name}</span>
                <span className="flex gap-1.5 text-[11px]">
                  {BUCKETS.map((b) => (
                    <span key={b} className={`rounded-full px-2 py-0.5 ${s.byBucket[b] ? "bg-slate-100 font-semibold text-slate-700" : "text-slate-300"}`}>
                      {b} {s.byBucket[b]}
                    </span>
                  ))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
