import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getStaffId } from '@/lib/diagnosis/auth';
import { loadDiagnosis } from '@/lib/diagnosis/load';
import { loadRemediations } from '@/lib/diagnosis/remediation';
import DiagnosisView from './DiagnosisView';

export default async function DiagnosisPage({ studentId, backHref }: { studentId: string; backHref: string }) {
  if (!(await getStaffId())) redirect('/auth/forbidden');
  // id 가 필터 문자열에 들어가므로 uuid 만 받는다
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) redirect('/teacher/students');
  const data = await loadDiagnosis(studentId);
  const remediations = await loadRemediations(data.studentId);
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 pt-4">
        <Link href={backHref} className="text-sm text-slate-500 hover:text-slate-800">
          ← 학생 화면으로
        </Link>
      </div>
      <DiagnosisView data={data} remediations={remediations} />
    </div>
  );
}
