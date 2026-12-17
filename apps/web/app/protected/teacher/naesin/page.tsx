import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserAndProfile } from '@/lib/getUserAndProfile';

export const dynamic = 'force-dynamic';

const STEPS = [
  { n: 1, href: '/teacher/naesin/scope', title: '학교별 시험 범위 입력', desc: '학교·시험기간·학년별로 범위를 정합니다. 그 학교 학생 전원의 일정에 반영됩니다.' },
  { n: 2, href: '/teacher/naesin/generate', title: '범위로 drill 만들기', desc: '범위의 지문을 고르고 원하는 drill을 만든 뒤, 검수해서 학생에게 배정합니다.' },
  { n: 3, href: '/teacher/students', title: '학생별 진행 확인', desc: '학생 평가에서 실행률과 약점, 피드백을 봅니다.' },
];

export default async function NaesinPrepHome() {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) redirect('/auth/forbidden');
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <header>
        <h1 className="text-xl font-bold text-slate-900">내신 준비</h1>
        <p className="text-xs text-slate-500">학교마다 다른 시험 범위에 맞춰 drill을 준비하고 배정하는 순서입니다.</p>
      </header>
      <ol className="space-y-3">
        {STEPS.map((s) => (
          <li key={s.n}>
            <Link href={s.href} className="flex gap-3 rounded-2xl border bg-white p-4 hover:bg-slate-50">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">{s.n}</span>
              <span>
                <span className="block text-sm font-bold text-slate-900">{s.title}</span>
                <span className="block text-xs text-slate-500">{s.desc}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-xs text-slate-400">지문 직접 입력과 중학 단원 준비는 다음 단계에서 이어집니다.</p>
    </main>
  );
}
