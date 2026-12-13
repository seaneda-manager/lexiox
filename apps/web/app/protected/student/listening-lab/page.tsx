import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase/server";
import { LISTENING_UNITS } from "@/lib/listening-lab";

export const dynamic = "force-dynamic";

const ABILITY: Record<string, string> = { A1: "소리", A2: "청크", A3: "정보", A4: "의도", A5: "구조" };
const LEVEL: Record<string, string> = { J: "Jr", M: "중등", H: "고등" };

export default async function ListeningLabPage() {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: rows } = await supabase
    .from("student_listening_unit_attempts")
    .select("unit_key, quiz_correct, quiz_total, completed_at")
    .eq("student_id", user.id)
    .order("completed_at", { ascending: false });
  const best = new Map<string, { c: number; t: number }>();
  for (const r of rows ?? []) if (!best.has(r.unit_key)) best.set(r.unit_key, { c: r.quiz_correct, t: r.quiz_total });

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <header>
        <h1 className="text-xl font-semibold text-neutral-900">리스닝 랩</h1>
        <p className="text-sm text-neutral-500">강의 → Drill → Quiz → 분석 순서로 듣기 실력을 키워요.</p>
      </header>
      <ul className="space-y-2">
        {LISTENING_UNITS.map((u) => {
          const b = best.get(u.key);
          return (
            <li key={u.key}>
              <Link href={`/student/listening-lab/${u.key}`} className="block rounded-xl border bg-white p-4 hover:bg-neutral-50">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <span className="rounded bg-violet-100 px-1.5 py-0.5 text-violet-700">{LEVEL[u.level]}</span>
                  <span className="rounded bg-neutral-100 px-1.5 py-0.5">{u.track === "base" ? "Base 소리" : "Specific 내용"}</span>
                  <span>{ABILITY[u.ability]}</span>
                  <span>{u.key}</span>
                  {b && <span className="ml-auto text-emerald-700">최근 {b.c}/{b.t}</span>}
                </div>
                <div className="mt-1 font-medium text-neutral-900">{u.title}</div>
                <div className="text-sm text-neutral-500">{u.summary}</div>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
