import Link from "next/link";
import { redirect } from "next/navigation";
import { getServiceSupabase } from "@/lib/supabase/service";
import { getPrepActor } from "@/lib/naesin/ownership";

export const dynamic = "force-dynamic";

const chunk = <T,>(l: T[], n = 100) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }) : "—");

type Agg = { passages: number; published: number; drills: number; creators: Set<string>; last: string | null; units: number; recent: { id: string; title: string | null; at: string; published: boolean }[] };

export default async function BranchContentPage() {
  const actor = await getPrepActor();
  if (!actor?.isHq) redirect("/auth/forbidden");
  const db = getServiceSupabase();

  const [{ data: orgs }, { data: ps }, { data: us }] = await Promise.all([
    db.from("organizations").select("id, name"),
    db.from("hi_naesin_passages").select("id, title, organization_id, is_published, created_by, created_at").not("organization_id", "is", null).order("created_at", { ascending: false }).limit(5000),
    db.from("middle_naesin_units").select("id, organization_id").not("organization_id", "is", null).limit(5000),
  ]);

  const agg = new Map<string, Agg>();
  const get = (o: string) => {
    if (!agg.has(o)) agg.set(o, { passages: 0, published: 0, drills: 0, creators: new Set(), last: null, units: 0, recent: [] });
    return agg.get(o)!;
  };
  const byPassage = new Map<string, string>();
  for (const p of (ps ?? []) as any[]) {
    const a = get(p.organization_id);
    a.passages += 1;
    if (p.is_published) a.published += 1;
    if (p.created_by) a.creators.add(p.created_by);
    if (!a.last || p.created_at > a.last) a.last = p.created_at;
    if (a.recent.length < 5) a.recent.push({ id: p.id, title: p.title, at: p.created_at, published: p.is_published });
    byPassage.set(p.id, p.organization_id);
  }
  for (const u of (us ?? []) as any[]) get(u.organization_id).units += 1;

  // 학원별 drill 수
  const ids = [...byPassage.keys()];
  const perPassage = await Promise.all(
    chunk(ids).map(async (part) => {
      const { data } = await db.from("hi_naesin_drills").select("passage_id").in("passage_id", part).limit(20000);
      return (data ?? []) as { passage_id: string }[];
    }),
  );
  for (const row of perPassage.flat()) {
    const o = byPassage.get(row.passage_id);
    if (o) get(o).drills += 1;
  }

  const name = new Map(((orgs ?? []) as any[]).map((o) => [o.id as string, o.name as string]));
  const rows = [...agg.entries()].sort((a, b) => (b[1].last ?? "").localeCompare(a[1].last ?? ""));
  const hqCount = (await db.from("hi_naesin_passages").select("id", { count: "exact", head: true }).is("organization_id", null)).count ?? 0;

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <header>
        <h1 className="text-xl font-bold">학원별 내신 콘텐츠</h1>
        <p className="text-xs text-slate-500">학원(가맹점)이 직접 등록한 지문과 drill 현황입니다. 본사 지문 {hqCount.toLocaleString()}건은 제외됩니다.</p>
      </header>

      {!rows.length && (
        <p className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-slate-400">
          아직 학원이 등록한 지문이 없습니다. 선생님이 "지문 관리"에서 등록하면 여기에 나타납니다.
        </p>
      )}

      <ul className="space-y-3">
        {rows.map(([oid, a]) => (
          <li key={oid} className="space-y-3 rounded-2xl border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">{name.get(oid) ?? "학원"}</h2>
              <Link href={`/teacher/naesin/passages?org=${oid}`} className="text-xs font-semibold text-indigo-600 underline">이 학원 지문 모두 보기</Link>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
              {[["지문", a.passages], ["공개", a.published], ["drill", a.drills], ["중학 단원", a.units], ["등록한 선생님", a.creators.size]].map(([l, v]) => (
                <div key={l as string} className="rounded-xl bg-slate-50 p-2">
                  <dt className="text-[11px] text-slate-500">{l}</dt>
                  <dd className="text-lg font-bold">{(v as number).toLocaleString()}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-slate-500">마지막 등록 {day(a.last)}</p>
            <ul className="divide-y text-sm">
              {a.recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/teacher/naesin/passages/${r.id}`} className="flex items-center gap-2 py-1.5 hover:bg-slate-50">
                    <span className="min-w-0 flex-1 truncate">{r.title ?? "(제목 없음)"}</span>
                    <span className="text-[11px] text-slate-400">{day(r.at)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${r.published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{r.published ? "공개" : "비공개"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </main>
  );
}
