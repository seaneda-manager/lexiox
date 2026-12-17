import DiagnosisPage from '@/components/diagnosis/DiagnosisPage';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DiagnosisPage studentId={id} backHref={`/admin/students/${id}`} />;
}
