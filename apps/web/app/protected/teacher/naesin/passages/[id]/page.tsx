import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServiceSupabase } from "@/lib/supabase/service";
import { canEditPassage, getPrepActor, NOT_EDITABLE } from "@/lib/naesin/ownership";
import PassageForm from "../_components/PassageForm";

export const dynamic = "force-dynamic";

export default async function PassagePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getPrepActor();
  if (!actor) redirect("/auth/forbidden");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = getServiceSupabase();
  const { data: p } = await db.from("hi_naesin_passages").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const editable = await canEditPassage(actor, id);
  const [{ count: drills }, { count: variants }] = await Promise.all([
    db.from("hi_naesin_drills").select("id", { count: "exact", head: true }).eq("passage_id", id),
    db.from("hi_naesin_variant_questions").select("id", { count: "exact", head: true }).eq("passage_id", id),
  ]);
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <Link href="/teacher/naesin/passages" className="text-xs text-slate-500">← 지문 목록</Link>
      <h1 className="text-xl font-bold">{p.title ?? "(제목 없음)"}</h1>
      <p className="text-xs text-slate-500">
        {editable ? "우리 학원 지문" : "본사 지문 (읽기 전용)"} · {p.is_published ? "공개" : "비공개"} · drill {drills ?? 0}건 · 변형문제 {variants ?? 0}건
      </p>
      {!editable && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{NOT_EDITABLE} 이 지문은 범위에 포함해 학생에게 배정할 수 있습니다.</p>}
      <PassageForm init={p as never} readOnly={!editable} />
      {editable && (
        <Link href="/teacher/naesin/generate" className="inline-block rounded-lg border px-4 py-2 text-sm font-semibold text-indigo-700">범위로 drill 만들러 가기 →</Link>
      )}
    </main>
  );
}
