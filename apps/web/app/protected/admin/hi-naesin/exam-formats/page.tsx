import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import { listFormats } from '@/lib/hi-naesin/mockExam/formatStore';
import FormatsClient from './FormatsClient';

export const dynamic = 'force-dynamic';

export default async function ExamFormatsPage() {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) redirect('/');

  const [{ formats, tableMissing, error }, { data: schoolRows }] = await Promise.all([
    listFormats(),
    getServiceSupabase().from('hi_naesin_passages').select('school_name').not('school_name', 'is', null).limit(2000),
  ]);
  const schools = [...new Set((schoolRows ?? []).map((r) => (r.school_name as string).trim()).filter((s) => s && s !== '공통'))].sort();

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">학교별 시험 형식</h1>
        <p className="mt-1 text-sm text-neutral-500">
          학교·학년마다 문항 유형, 문항 수, 배점을 정해 둡니다. 모의고사를 만들 때 이 형식대로 설계표가 짜입니다.{' '}
          <Link href="/admin/hi-naesin/mock-exam" className="underline">모의고사 만들기</Link>
        </p>
      </div>
      {tableMissing && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          형식 테이블이 아직 없어 코드에 들어 있는 기본 형식(신송고 1학년)만 보입니다. 새 형식을 저장하려면
          마이그레이션 <code>20261210000001_hi_exam_formats.sql</code> 을 Supabase SQL Editor 에서 적용해 주세요.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <FormatsClient formats={formats} schools={schools} />
    </div>
  );
}
