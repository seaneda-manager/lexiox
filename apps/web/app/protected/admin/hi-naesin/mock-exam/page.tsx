import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import { locatePassage, type RangePassage } from '@/lib/hi-naesin/examRange';
import { listFormats } from '@/lib/hi-naesin/mockExam/formatStore';
import MockExamClient from './MockExamClient';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export default async function MockExamPage() {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) redirect('/');

  const [{ formats, tableMissing }, { data, error }] = await Promise.all([
    listFormats(),
    getServiceSupabase()
      .from('hi_naesin_passages')
      .select('id, title, source_type, school_name, textbook_name, unit_label, book_name, book_unit, exam_year, exam_month, question_number')
      .limit(1000),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">내신 모의고사 만들기</h1>
        <p className="mt-1 text-sm text-neutral-500">
          범위와 학교 형식을 고르면 설계표가 짜이고, 이미 만들어 둔 변형문제·서술형을 먼저 써서 시험지를 채웁니다.{' '}
          <Link href="/admin/hi-naesin/exam-formats" className="underline">학교별 형식 설정</Link>
          {' · '}
          <Link href="/teacher/exam-generator/saved" className="underline">저장된 시험</Link>
        </p>
        {tableMissing && (
          <p className="mt-2 text-xs text-amber-700">형식 테이블이 아직 없어 기본 형식(신송고 1학년)만 쓸 수 있습니다.</p>
        )}
      </div>
      {error ? (
        <p className="text-sm text-red-600">{error.message}</p>
      ) : (
        <MockExamClient passages={((data ?? []) as RangePassage[]).map(locatePassage)} formats={formats} />
      )}
    </div>
  );
}
