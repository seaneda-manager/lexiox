import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSupabase } from '@/lib/supabase/server';
import { getServiceSupabase } from '@/lib/supabase/service';
import { loadRemediations } from '@/lib/diagnosis/remediation';
import { toQuestion } from '@/lib/diagnosis/grade';
import RemediationPlayer from './RemediationPlayer';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login?next=/student/remediation');

  const { id } = await searchParams;
  const list = (await loadRemediations(user.id)) ?? [];
  const isOpen = (r: (typeof list)[number]) =>
    r.status === 'practice' || (r.status === 'test' && (!r.test_open_at || Date.parse(r.test_open_at) <= Date.now()));
  const current = list.find((r) => r.id === id && isOpen(r));

  if (current) {
    const isTest = current.status === 'test';
    const ids = isTest ? current.test_ids : current.practice_ids;
    const { data } = await getServiceSupabase().from('hi_naesin_drills').select('id, drill_type, payload').in('id', ids);
    const questions = (data ?? []).map((d) => toQuestion(d.id, d.drill_type, d.payload ?? {}));
    return (
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
        <Link href="/student/remediation" className="text-xs text-neutral-500">
          ← 목록
        </Link>
        <h1 className="text-xl font-bold">
          {current.title} · {isTest ? '확인 시험' : 'drill'}
        </h1>
        <RemediationPlayer key={`${current.id}-${current.status}`} id={current.id} isTest={isTest} questions={questions} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-3 px-4 py-8">
      <h1 className="text-xl font-bold">내가 고칠 것</h1>
      {!list.length && (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-neutral-400">배정된 과제가 없어요.</p>
      )}
      {list.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border bg-white p-4">
          <div>
            <p className="text-sm font-semibold">{r.title}</p>
            <p className="text-xs text-neutral-500">
              {r.status === 'practice' && `drill ${r.practice_ids.length}문항`}
              {r.status === 'test' &&
                (isOpen(r)
                  ? `확인 시험 ${r.test_ids.length}문항`
                  : `확인 시험은 ${new Date(r.test_open_at!).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}에 열려요`)}
              {r.status === 'resolved' && `해결 · ${r.test_score}점`}
              {r.status === 'failed' && `시험 ${r.test_score}점 · 선생님과 다시 해 봐요`}
            </p>
          </div>
          {isOpen(r) && (
            <Link href={`/student/remediation?id=${r.id}`} className="shrink-0 rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white">
              시작
            </Link>
          )}
        </div>
      ))}
    </main>
  );
}
