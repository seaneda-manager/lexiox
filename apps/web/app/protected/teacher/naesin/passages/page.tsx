import Link from "next/link";
import { redirect } from "next/navigation";
import { getServiceSupabase } from "@/lib/supabase/service";
import { getPrepActor } from "@/lib/naesin/ownership";

export const dynamic = "force-dynamic";

const GRADE: Record<string, string> = { M1: "중1", M2: "중2", M3: "중3", H1: "고1", H2: "고2", H3: "고3" };

export default async function PassagesPage({ searchParams }: { searchParams: Promise<{ q?: string; scope?: string; org?: string }> }) {
  const actor = await getPrepActor();
  if (!actor) redirect("/auth/forbidden");
  const sp = await searchParams;
  const db = getServiceSupabase();

  let query = db
    .from("hi_naesin_passages")
    .select("id, title, grade, school_name, source_type, is_published, organization_id, created_at")
    .order("created_at", { ascending: false })
    .limit(300);
  const q = (sp.q ?? "").replace(/[%,()]/g, " ").trim();
  if (q) query = query.or(`title.ilike.%${q}%,school_name.ilike.%${q}%`);

  const scope = sp.scope === "mine" ? "mine" : sp.scope === "hq" ? "hq" : "all";
  if (!actor.isHq) {
    // 선생님·원장: 본사 지문 + 우리 학원 지문
    query = actor.orgId ? query.or(`organization_id.is.null,organization_id.eq.${actor.orgId}`) : query.is("organization_id", null);
  }
  if (scope === "mine") query = actor.isHq ? query.not("organization_id", "is", null) : query.eq("organization_id", actor.orgId ?? "00000000-0000-0000-0000-000000000000");
  if (scope === "hq") query = query.is("organization_id", null);
  if (actor.isHq && sp.org && /^[0-9a-f-]{36}$/i.test(sp.org)) query = query.eq("organization_id", sp.org);

  const { data: rows } = await query;
  const orgIds = [...new Set((rows ?? []).map((r: any) => r.organization_id).filter(Boolean))] as string[];
  const orgName = new Map<string, string>();
  if (orgIds.length) {
    const { data } = await db.from("organizations").select("id, name").in("id", orgIds);
    for (const o of data ?? []) orgName.set((o as any).id, (o as any).name);
  }
  const filteredOrg = actor.isHq && sp.org && /^[0-9a-f-]{36}$/i.test(sp.org) ? sp.org : null;
  if (filteredOrg && !orgName.has(filteredOrg)) {
    const { data } = await db.from("organizations").select("id, name").eq("id", filteredOrg).maybeSingle();
    if (data) orgName.set((data as any).id, (data as any).name);
  }
  const owner = (oid: string | null) => (!oid ? "본사" : actor.isHq ? orgName.get(oid) ?? "학원" : "우리 학원");
  const chip = (k: string, l: string) => (
    <Link href={`/teacher/naesin/passages?scope=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}${sp.org && actor.isHq ? `&org=${sp.org}` : ""}`} className={`rounded-full border px-3 py-1 text-xs font-semibold ${scope === k ? "bg-slate-900 text-white" : "bg-white"}`}>{l}</Link>
  );

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">지문 관리</h1>
          <p className="text-xs text-slate-500">{actor.isHq ? "모든 학원이 만든 지문을 봅니다." : "본사 지문은 읽기 전용, 우리 학원 지문은 수정할 수 있습니다."}</p>
        </div>
        <Link href="/teacher/naesin/passages/new" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">+ 새 지문</Link>
      </header>
      {filteredOrg && (
        <p className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
          {orgName.get(filteredOrg) ?? "학원"} 지문만 보는 중
          <Link href="/teacher/naesin/passages" className="font-semibold underline">필터 해제</Link>
        </p>
      )}
      <form className="flex flex-wrap items-center gap-2">
        {filteredOrg && <input type="hidden" name="org" value={filteredOrg} />}
        <input name="q" defaultValue={q} placeholder="제목·학교 검색" className="rounded-lg border px-3 py-1.5 text-sm" />
        <input type="hidden" name="scope" value={scope} />
        <button className="rounded-lg border px-3 py-1.5 text-sm">검색</button>
        <span className="ml-2 flex gap-1.5">{chip("all", "전체")}{chip("mine", actor.isHq ? "학원이 만든 것" : "우리 학원")}{chip("hq", "본사")}</span>
      </form>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-white">
        {!rows?.length && <li className="p-6 text-center text-sm text-slate-400">지문이 없습니다.</li>}
        {(rows ?? []).map((r: any) => (
          <li key={r.id}>
            <Link href={`/teacher/naesin/passages/${r.id}`} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm hover:bg-slate-50">
              <span className="min-w-0 flex-1 truncate font-medium">{r.title ?? "(제목 없음)"}</span>
              <span className="text-xs text-slate-500">{GRADE[r.grade] ?? r.grade} {r.school_name ?? ""}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${r.organization_id ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"}`}>{owner(r.organization_id)}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${r.is_published ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{r.is_published ? "공개" : "비공개"}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-400">최근 300건까지 표시합니다. 검색으로 좁혀 보세요.</p>
    </main>
  );
}
