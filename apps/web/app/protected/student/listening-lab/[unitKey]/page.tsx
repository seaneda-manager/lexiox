import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase/server";
import { getUnit } from "@/lib/listening-lab";
import { applyClipAudio } from "@/lib/listening-lab/clips";
import UnitPlayer from "../_client/UnitPlayer";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ unitKey: string }> };

export default async function ListeningLabUnitPage({ params }: Props) {
  const { unitKey } = await params;
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const unit = getUnit(unitKey);
  if (!unit) notFound();

  // 합성된 음성이 있으면 붙인다(없거나 테이블 미적용이면 브라우저 음성으로 대체).
  const { data: clipRows } = await supabase.from("listening_lab_clips").select("clip_id, script_hash, url").eq("unit_key", unit.key);
  const playable = applyClipAudio(unit, clipRows ?? []);

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <header className="space-y-1">
        <Link href="/student/listening-lab" className="text-sm text-neutral-500 hover:text-neutral-800">← 리스닝 랩</Link>
        <h1 className="text-xl font-semibold text-neutral-900">
          {unit.title} <span className="text-sm font-normal text-neutral-500">{unit.key}</span>
        </h1>
        <p className="text-sm text-neutral-500">{unit.summary}</p>
      </header>
      <UnitPlayer unit={playable} />
    </main>
  );
}
