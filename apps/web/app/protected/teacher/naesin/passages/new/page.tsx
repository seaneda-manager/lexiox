import Link from "next/link";
import { redirect } from "next/navigation";
import { getPrepActor } from "@/lib/naesin/ownership";
import PassageForm from "../_components/PassageForm";

export const dynamic = "force-dynamic";

export default async function NewPassagePage() {
  const actor = await getPrepActor();
  if (!actor) redirect("/auth/forbidden");
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <Link href="/teacher/naesin/passages" className="text-xs text-slate-500">← 지문 목록</Link>
      <h1 className="text-xl font-bold">새 지문 등록</h1>
      <p className="text-xs text-slate-500">등록한 지문은 우리 학원 것으로 저장되고, 본사에서도 볼 수 있습니다. 처음에는 비공개입니다.</p>
      <PassageForm />
    </main>
  );
}
