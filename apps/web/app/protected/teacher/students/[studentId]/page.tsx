import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getStaffId } from "@/lib/diagnosis/auth";
import { getServiceSupabase } from "@/lib/supabase/service";
import { loadDiagnosis } from "@/lib/diagnosis/load";
import { loadRemediations } from "@/lib/diagnosis/remediation";
import { buildCards } from "@/lib/diagnosis/summary";
import { PART_LABEL, PART_ORDER } from "@/lib/diagnosis/taxonomy";
import { loadExecution } from "@/lib/teacher/execution";
import type { OneOnOneLog } from "@/lib/teacher/oneOnOne";
import DiagnosisView from "@/components/diagnosis/DiagnosisView";
import ClassTimesEditor from "./_components/ClassTimesEditor";
import OneOnOneLogForm from "./_components/OneOnOneLogForm";
import AssignmentManager from "./_components/AssignmentManager";
import { loadStudentAssignments } from "@/lib/teacher/assignments";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const TABS = [
  { key: "homework", label: "숙제 (집)" },
  { key: "academy", label: "학원 온라인" },
  { key: "diagnosis", label: "진단 · 평가" },
  { key: "log", label: "1:1 로그" },
  { key: "assign", label: "배정 정리" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
const tone = (p: number | null) =>
  p === null
    ? "border-gray-200 bg-white text-gray-400"
    : p >= 80
      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
      : p >= 60
        ? "border-amber-300 bg-amber-50 text-amber-800"
        : "border-rose-300 bg-rose-50 text-rose-800";
const STATUS = { practice: "drill 중", test: "시험 대기", resolved: "해결", failed: "미달" } as const;

export default async function StudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  if (!(await getStaffId())) redirect("/auth/forbidden");
  const { studentId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) notFound();
  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "homework";

  const svc = getServiceSupabase();
  const { data: academy } = await svc
    .from("academy_students")
    .select("id, display_name, school, grade")
    .or(`id.eq.${studentId},auth_user_id.eq.${studentId},user_id.eq.${studentId}`)
    .limit(1)
    .maybeSingle();
  const { data: profile } = academy ? { data: null } : await svc.from("profiles").select("full_name").eq("id", studentId).maybeSingle();
  if (!academy && !profile) notFound();
  const name = (academy?.display_name ?? profile?.full_name ?? "학생") as string;

  const times = academy
    ? await svc.from("student_class_times").select("weekday, start_time, end_time").eq("student_id", academy.id).order("weekday")
    : null;
  const slots = ((times?.data ?? []) as any[]).map((t) => ({
    weekday: t.weekday as number,
    start: String(t.start_time).slice(0, 5),
    end: String(t.end_time).slice(0, 5),
  }));

  // 배정 정리 탭은 진단 데이터가 필요 없어 건너뛴다 (로딩이 빨라진다)
  const needsDiagnosis = tab !== "assign";
  const data = needsDiagnosis ? await loadDiagnosis(studentId) : ({ studentId, studentName: "", items: [], peerSeconds: {} } as Awaited<ReturnType<typeof loadDiagnosis>>);
  const remediations = needsDiagnosis ? await loadRemediations(data.studentId) : null;
  const todayKst = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

  let body: React.ReactNode = null;

  if (tab === "homework") {
    const exec = (await loadExecution([data.studentId])).get(data.studentId);
    const week = Date.now() - 7 * 86400000;
    const rows = PART_ORDER.filter((p) => p !== "vocab_test")
      .map((p) => {
        const all = data.items.filter((i) => i.part === p);
        const w = all.filter((i) => Date.parse(i.at) >= week);
        return {
          p,
          week: w.length,
          weekPct: pct(w.filter((i) => i.correct).length, w.length),
          allPct: pct(all.filter((i) => i.correct).length, all.length),
          total: all.length,
        };
      })
      .filter((r) => r.total > 0);
    body = (
      <div className="space-y-4">
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-semibold text-gray-500">배정 숙제 실행률 (Hi-내신 드릴)</p>
          {exec ? (
            <div className="mt-2 flex items-center gap-3">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full bg-emerald-500" style={{ width: `${pct(exec.done, exec.total)}%` }} />
              </div>
              <span className="text-sm font-bold">
                {pct(exec.done, exec.total)}% <span className="font-normal text-gray-400">({exec.done}/{exec.total})</span>
              </span>
            </div>
          ) : (
            <p className="mt-1 text-sm text-gray-400">배정된 숙제가 없습니다.</p>
          )}
        </div>
        <div>
          <h2 className="mb-2 text-sm font-bold text-gray-600">분야별 (최근 7일 정답률, 전체 정답률)</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {rows.map((r) => (
              <div key={r.p} className={`rounded-xl border-2 p-3 ${tone(r.weekPct ?? r.allPct)}`}>
                <p className="text-sm font-semibold">{PART_LABEL[r.p]}</p>
                <p className="text-xl font-bold">{r.weekPct === null ? "—" : `${r.weekPct}%`}</p>
                <p className="text-[11px]">
                  이번 주 {r.week}문항 · 전체 {r.allPct}% ({r.total})
                </p>
              </div>
            ))}
          </div>
          {!rows.length && <p className="rounded-xl border border-dashed bg-white p-6 text-center text-sm text-gray-400">숙제 기록이 없습니다.</p>}
        </div>
        <p className="text-xs text-gray-500">
          틀린 문항과 원인은{" "}
          <Link className="text-indigo-600 underline" href={`/teacher/students/${studentId}?tab=diagnosis`}>
            진단 · 평가
          </Link>
          에서 볼 수 있습니다.
        </p>
      </div>
    );
  } else if (tab === "academy") {
    const vt = data.items.filter((i) => i.part === "vocab_test");
    const byDay = new Map<string, { c: number; n: number }>();
    for (const i of vt) {
      const d = i.at.slice(0, 10);
      const v = byDay.get(d) ?? { c: 0, n: 0 };
      v.n++;
      if (i.correct) v.c++;
      byDay.set(d, v);
    }
    const tests = [...byDay.entries()].sort(([a], [b]) => b.localeCompare(a)).slice(0, 8);
    const wrongBy = new Map<string, number>();
    for (const i of data.items.filter((x) => !x.correct && Date.parse(x.at) >= Date.now() - 7 * 86400000)) {
      wrongBy.set(i.part, (wrongBy.get(i.part) ?? 0) + 1);
    }
    body = (
      <div className="space-y-4">
        <section className="rounded-2xl border bg-white p-4">
          <h2 className="mb-2 text-sm font-bold text-gray-600">단어 시험</h2>
          {!tests.length && <p className="text-sm text-gray-400">응시 기록이 없습니다.</p>}
          <ul className="space-y-1 text-sm">
            {tests.map(([d, v]) => (
              <li key={d} className="flex justify-between border-b py-1 last:border-0">
                <span>{d}</span>
                <span className="font-semibold">
                  {pct(v.c, v.n)}% <span className="font-normal text-gray-400">({v.c}/{v.n})</span>
                </span>
              </li>
            ))}
          </ul>
          <Link href="/teacher/vocab-review" className="mt-2 inline-block text-xs text-indigo-600 underline">
            단어 복습 현황
          </Link>
        </section>
        <section className="rounded-2xl border bg-white p-4">
          <h2 className="mb-2 text-sm font-bold text-gray-600">오답 체크·수정 대상 (최근 7일 오답)</h2>
          {!wrongBy.size && <p className="text-sm text-gray-400">최근 7일 오답이 없습니다.</p>}
          <p className="flex flex-wrap gap-2 text-xs">
            {[...wrongBy.entries()].map(([p, n]) => (
              <span key={p} className="rounded-full bg-rose-50 px-3 py-1 font-semibold text-rose-700">
                {PART_LABEL[p] ?? p} {n}
              </span>
            ))}
          </p>
        </section>
        <section className="rounded-2xl border bg-white p-4">
          <h2 className="mb-2 text-sm font-bold text-gray-600">약점 보완 drill · 확인 시험</h2>
          {remediations === null && <p className="text-sm text-amber-700">배정 표(20261216000001 마이그레이션)가 아직 없습니다.</p>}
          {remediations?.length === 0 && <p className="text-sm text-gray-400">배정한 과제가 없습니다. 진단 · 평가 탭에서 배정할 수 있습니다.</p>}
          <ul className="space-y-1 text-sm">
            {remediations?.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 border-b py-1 last:border-0">
                <span>{r.title}</span>
                <span className="text-xs text-gray-600">
                  {STATUS[r.status]}
                  {r.practice_score !== null && ` · drill ${r.practice_score}점`}
                  {r.test_score !== null && ` · 시험 ${r.test_score}점`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  } else if (tab === "diagnosis") {
    body = (
      <div className="-mx-4">
        <DiagnosisView data={data} remediations={remediations} />
      </div>
    );
  } else if (tab === "assign") {
    const a = await loadStudentAssignments(studentId);
    body = <AssignmentManager studentId={studentId} studentName={name} rows={a.rows} />;
  } else {
    const suggestions = [
      ...new Set([
        ...(remediations ?? []).filter((r) => r.status !== "resolved").map((r) => r.title),
        ...buildCards(data.items, data.peerSeconds).slice(0, 8).map((c) => c.title),
      ]),
    ];
    const res = await svc
      .from("student_one_on_one_logs")
      .select("id, log_date, items, memo")
      .eq("student_id", data.studentId)
      .order("log_date", { ascending: false })
      .limit(30);
    body = res.error ? (
      <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
        1:1 로그 표(20261217000001 마이그레이션)가 아직 없습니다. 적용하면 기록할 수 있습니다.
      </p>
    ) : (
      <OneOnOneLogForm studentId={data.studentId} today={todayKst} suggestions={suggestions} history={(res.data ?? []) as OneOnOneLog[]} />
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <Link href="/teacher/students" className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-emerald-500">
        <ArrowLeft className="h-3.5 w-3.5" /> 학생 목록으로
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{name}</h1>
          <p className="text-xs text-gray-500">{[academy?.school, academy?.grade].filter(Boolean).join(" · ")}</p>
        </div>
        <Link href={`/teacher/students/${studentId}/records`} className="text-xs text-gray-500 underline">
          시험 결과 기록 (R/L/S/W)
        </Link>
      </header>
      {academy && !times?.error && <ClassTimesEditor academyStudentId={academy.id} initial={slots} />}
      <nav className="flex gap-1 border-b" aria-label="학생 화면">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/teacher/students/${studentId}?tab=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${t.key === tab ? "border-gray-900 text-gray-900" : "border-transparent text-gray-500 hover:text-gray-800"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {body}
    </main>
  );
}
