import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getServerSupabase } from '@/lib/supabase/server';
import { readQuestionSet } from '@/lib/middle-naesin/readingQuestions';
import QuestionsClient from './QuestionsClient';

export const dynamic = 'force-dynamic';

export default async function ReadingQuestionsPage({ params }: { params: Promise<{ unitId: string; contentId: string }> }) {
  const { unitId, contentId } = await params;
  const supabase = await getServerSupabase();
  const { data } = await supabase
    .from('middle_naesin_contents')
    .select('id, title, body_text, extra_data')
    .eq('id', contentId)
    .eq('unit_id', unitId)
    .eq('content_type', 'more_reading')
    .maybeSingle();
  if (!data) notFound();

  const set = readQuestionSet(data.extra_data);

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-neutral-400">중학내신 / More Reading 문제 출제</div>
          <h1 className="mt-1 text-xl font-semibold text-neutral-900">{data.title || 'More Reading'}</h1>
        </div>
        <Link href={`/admin/middle-naesin/units/${unitId}`} className="rounded-xl border px-4 py-2 text-sm hover:bg-neutral-50">
          ← 단원으로
        </Link>
      </header>

      <details className="rounded-2xl border bg-white px-5 py-3 text-sm">
        <summary className="cursor-pointer text-neutral-500">지문 보기</summary>
        <pre className="mt-3 whitespace-pre-wrap font-sans leading-relaxed text-neutral-700">{data.body_text}</pre>
      </details>

      <QuestionsClient unitId={unitId} contentId={contentId} set={set} />
    </main>
  );
}
