import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserAndProfile } from '@/lib/getUserAndProfile';
import { getServiceSupabase } from '@/lib/supabase/service';
import { passageGroup, passageSourceLabel, passageUnitLabel } from '@/lib/hi-naesin/passageLabel';
import type { ExamPayload } from '@/lib/hi-naesin/examWriting';
import type { WritingTargetPayload } from '@/lib/hi-naesin/writingTargets';
import { deleteTargetAction, fillChunkInfoAction, setPublishedAction } from './actions';
import SubmitButton from './SubmitButton';

export const dynamic = 'force-dynamic';

type TargetRow = {
  id: string; passage_id: string; kind: string; order_index: number; sentence_en: string;
  translation_ko: string; tags: string[]; reason: string | null;
  payload: WritingTargetPayload & { exam?: ExamPayload }; is_published: boolean;
};

export default async function WritingTargetsAdminPage({
  searchParams,
}: { searchParams: Promise<{ g?: string; msg?: string }> }) {
  const { user, profile } = await getUserAndProfile();
  if (!user || (profile?.role !== 'admin' && profile?.role !== 'teacher')) redirect('/');

  const { g, msg } = await searchParams;
  const db = getServiceSupabase();

  const [{ data: passages }, { data: counts, error: tableError }] = await Promise.all([
    db.from('hi_naesin_passages')
      .select('id, title, source_type, school_name, textbook_name, unit_label, book_name, book_unit, exam_year, exam_month, question_number'),
    db.from('hi_naesin_writing_targets').select('passage_id'),
  ]);

  const have = new Set((counts ?? []).map((r) => r.passage_id as string));
  const groups = new Map<string, { title: string; sortKey: string; ids: string[] }>();
  for (const p of passages ?? []) {
    const info = passageGroup(p);
    const entry = groups.get(info.key) ?? { title: info.title, sortKey: info.sortKey, ids: [] };
    entry.ids.push(p.id as string);
    groups.set(info.key, entry);
  }
  const sorted = [...groups.entries()].sort((a, b) => a[1].sortKey.localeCompare(b[1].sortKey));
  const key = g && groups.has(g) ? g : sorted[0]?.[0] ?? '';
  const current = groups.get(key);

  const collator = new Intl.Collator('ko', { numeric: true });
  const inGroup = (passages ?? [])
    .filter((p) => current?.ids.includes(p.id as string))
    .sort((a, b) => collator.compare(`${passageUnitLabel(a)} ${a.title ?? ''}`, `${passageUnitLabel(b)} ${b.title ?? ''}`));
  const ids = inGroup.map((p) => p.id as string);

  const { data: targetData } = ids.length
    ? await db.from('hi_naesin_writing_targets').select('*').in('passage_id', ids).order('order_index')
    : { data: [] };
  const targets = (targetData ?? []) as TargetRow[];
  const drafts = targets.filter((t) => !t.is_published).map((t) => t.id);
  // 5단계 연습(청크 한글 뜻 + 배열 설명)이 아직 없는 원문/요약 문장
  const noChunks = targets.filter((t) => (t.kind === 'original' || t.kind === 'summary') && !t.payload.chunks).map((t) => t.id);

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">서술형 예상 문장</h1>
        <p className="mt-1 text-sm text-neutral-500">
          지문마다 1~2문장입니다. 확인 후 공개하면, 그 지문을 배정받은 학생의 서술형 연습에 나타납니다.
        </p>
      </div>

      {tableError && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          저장 테이블이 없습니다. <code>supabase/migrations/20261202000001_hi_naesin_writing_targets.sql</code> 을 먼저 적용해 주세요.
        </p>
      )}
      {msg && <p className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm">{msg}</p>}

      <div className="flex flex-wrap gap-2">
        {sorted.map(([k, v]) => {
          const made = v.ids.filter((id) => have.has(id)).length;
          return (
            <Link key={k} href={`/admin/hi-naesin/writing?g=${encodeURIComponent(k)}`}
              className={`rounded-full border px-3 py-1 text-xs ${k === key ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-800' : 'border-neutral-200 text-neutral-600'}`}>
              {v.title} {made}/{v.ids.length}
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/hi-naesin/generate" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
          범위 정해서 만들기
        </Link>
        {noChunks.length > 0 && (
          <form action={fillChunkInfoAction.bind(null, key, noChunks)}>
            <SubmitButton className="rounded-lg border border-violet-600 px-4 py-2 text-sm font-semibold text-violet-700">
              5단계용 청크 정보 채우기 ({noChunks.length}문장)
            </SubmitButton>
          </form>
        )}
        {drafts.length > 0 && (
          <form action={setPublishedAction.bind(null, key, drafts, true)}>
            <SubmitButton className="rounded-lg border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700">
              이 묶음의 초안 {drafts.length}문장 모두 공개
            </SubmitButton>
          </form>
        )}
      </div>

      <div className="space-y-4">
        {inGroup.filter((p) => have.has(p.id as string)).map((p) => (
          <section key={p.id as string} className="rounded-xl border border-neutral-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-neutral-700">
              {passageSourceLabel(p)}{p.title ? ` — ${p.title}` : ''}
            </h2>
            <ul className="mt-3 space-y-3">
              {targets.filter((t) => t.passage_id === p.id).map((t) => (
                <li key={t.id} className="rounded-lg border border-neutral-100 bg-neutral-50 p-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-700">{({ original: '원문 문장', summary: '요약 문장', rewrite: '시험형 · 바꿔 쓴 배열', cond: '시험형 · 조건 요약' } as Record<string, string>)[t.kind] ?? t.kind}</span>
                    {t.tags.map((tag) => <span key={tag} className="rounded bg-neutral-200 px-1.5 py-0.5">{tag}</span>)}
                    {(t.kind === 'original' || t.kind === 'summary') && (
                      <span className={t.payload.chunks ? 'rounded bg-violet-100 px-1.5 py-0.5 text-violet-700' : 'rounded bg-neutral-200 px-1.5 py-0.5 text-neutral-500'}>
                        {t.payload.chunks ? '5단계' : '구방식(청크 정보 없음)'}
                      </span>
                    )}
                    <span className={t.is_published ? 'text-emerald-700' : 'text-amber-700'}>{t.is_published ? '공개' : '초안'}</span>
                  </div>
                  <p className="mt-2 text-sm text-neutral-900">{t.sentence_en}</p>
                  <p className="text-sm text-neutral-600">{t.translation_ko}</p>
                  {t.reason && <p className="mt-1 text-xs text-neutral-400">{t.reason}</p>}
                  {t.payload.exam && (
                    <div className="mt-2 space-y-1 rounded-lg border border-neutral-200 bg-white p-2 text-xs text-neutral-700">
                      <p className="whitespace-pre-wrap text-neutral-500">{t.payload.exam.context}</p>
                      <p className="font-semibold">{t.payload.exam.frame}</p>
                      {t.payload.exam.blanks.map((b) => (
                        <p key={b.label}>
                          ({b.label}) {b.wordCount}단어 · 제시어: {b.given.join(' / ')}
                          <br />
                          <span className="text-emerald-700">정답: {b.answer}</span>
                        </p>
                      ))}
                    </div>
                  )}
                  <details hidden={!!t.payload.exam} className="mt-2 text-xs text-neutral-600">
                    <summary className="cursor-pointer">부분별 해설과 영작 제시어</summary>
                    {t.payload.parts.map((part, i) => (
                      <div key={i} className="mt-2">
                        <p className="font-semibold">{part.en}</p>
                        {part.options.map((o, j) => (
                          <p key={j} className={j === part.correct ? 'text-emerald-700' : 'text-neutral-400'}>
                            {j === part.correct ? '✓' : '·'} {o}
                          </p>
                        ))}
                      </div>
                    ))}
                    {t.payload.chunks && (
                      <div className="mt-2 rounded-lg border border-violet-100 bg-violet-50/50 p-2">
                        <p className="font-semibold text-violet-800">청크 빌딩 (영어 → 학생에게 보이는 한글 뜻)</p>
                        {t.payload.chunks.map((c, i) => <p key={i}>{i + 1}. {c.en} <span className="text-neutral-500">← {c.ko}</span></p>)}
                        <p className="mt-1 font-semibold text-violet-800">배열 논리 설명 (학생에게 그대로 보임)</p>
                        <p className="whitespace-pre-wrap">{t.payload.orderNote}</p>
                      </div>
                    )}
                    <p className="mt-2">하(어구): {t.payload.bank.join(' / ')}</p>
                    <p className="mt-1">상(원형으로 제시): {t.payload.inflections?.map((i) => `${i.word} → ${i.base}`).join(', ') || '없음 (다시 생성해야 상 선택 가능)'}</p>
                  </details>
                  <div className="mt-2 flex gap-3 text-xs">
                    <form action={setPublishedAction.bind(null, key, [t.id], !t.is_published)}>
                      <SubmitButton className="text-emerald-700 underline">{t.is_published ? '비공개로' : '공개'}</SubmitButton>
                    </form>
                    <form action={deleteTargetAction.bind(null, key, t.id)}>
                      <SubmitButton confirmText="이 문장과 학생 연습 기록을 삭제할까요?" className="text-red-600 underline">삭제</SubmitButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
