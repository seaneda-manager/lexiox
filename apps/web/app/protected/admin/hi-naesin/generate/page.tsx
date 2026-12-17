import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import { locatePassage, type RangePassage } from '@/lib/hi-naesin/examRange';
import { AI_VARIANT_TYPES, aiTypeLabel } from '@/lib/hi-naesin/variant-generator';
import GenerateClient from './GenerateClient';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export default async function RangeGeneratePage() {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) redirect('/');

  const { data: students } = await getServiceSupabase()
    .from('profiles').select('id, full_name, email').eq('role', 'student').order('full_name');

  const { data, error } = await getServiceSupabase()
    .from('hi_naesin_passages')
    .select('id, title, source_type, school_name, textbook_name, unit_label, book_name, book_unit, exam_year, exam_month, question_number')
    .limit(1000);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">범위로 드릴 만들기</h1>
        <p className="mt-1 text-sm text-neutral-500">
          범위를 정하고 원하는 드릴을 골라 만듭니다.{' '}
          {profile?.role === 'admin' && <Link href="/admin/hi-naesin/writing" className="underline">서술형 문장 검수·공개</Link>}
        </p>
      </div>
      {error ? (
        <p className="text-sm text-red-600">{error.message}</p>
      ) : (
        <GenerateClient
          students={(students ?? []).map((s) => ({ id: s.id as string, name: (s.full_name || s.email || '이름 없음') as string }))}
          passages={((data ?? []) as RangePassage[]).map(locatePassage)}
          variants={AI_VARIANT_TYPES.map((key) => ({ key, label: aiTypeLabel(key) }))}
        />
      )}
    </div>
  );
}
