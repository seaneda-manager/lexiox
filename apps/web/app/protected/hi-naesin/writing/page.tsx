import Link from 'next/link';
import { getServiceSupabase } from '@/lib/supabase/service';
import { passageSourceLabel } from '@/lib/hi-naesin/passageLabel';
import { LEVELS, LEVEL_INFO, levelBank, targetStatus, type TargetStatus } from '@/lib/hi-naesin/writingTargets';
import { isExamKind, publicBlanks } from '@/lib/hi-naesin/examWriting';
import ExamPractice, { type ExamView } from './ExamPractice';
import { loadVisibleTargets, type AttemptRecord } from './data';
import WritingPractice, { type PracticeView } from './WritingPractice';

export const dynamic = 'force-dynamic';

const STATUS: Record<TargetStatus, { label: string; cls: string }> = {
  new:    { label: '새 문장', cls: 'bg-neutral-100 text-neutral-600' },
  doing:  { label: '진행중', cls: 'bg-amber-100 text-amber-800' },
  review: { label: '복습',   cls: 'bg-red-100 text-red-700' },
  done:   { label: '완료',   cls: 'bg-emerald-100 text-emerald-700' },
};

export default async function WritingPracticePage({
  searchParams,
}: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const visible = await loadVisibleTargets();
  if ('error' in visible) return <p className="p-6 text-sm text-neutral-500">{visible.error}</p>;

  const { targets, userId } = visible;
  const db = getServiceSupabase();
  const passageIds = [...new Set(targets.map((x) => x.passage_id))];
  const [{ data: passages }, { data: attemptData }] = await Promise.all([
    passageIds.length
      ? db.from('hi_naesin_passages')
          .select('id, title, passage_text, source_type, school_name, textbook_name, unit_label, book_name, book_unit, exam_year, exam_month, question_number')
          .in('id', passageIds)
      : Promise.resolve({ data: [] }),
    db.from('hi_naesin_writing_attempts').select('*').eq('student_id', userId),
  ]);
  const passageById = new Map((passages ?? []).map((p) => [p.id as string, p]));
  const attempts = new Map(((attemptData ?? []) as AttemptRecord[]).map((a) => [a.target_id, a]));
  const statusOf = (id: string) => {
    const target = targets.find((x) => x.id === id)!;
    return targetStatus(attempts.get(id), target.payload.parts, !!target.payload.chunks);
  };

  const current = targets.find((x) => x.id === t);

  if (current) {
    const a = attempts.get(current.id);
    const passage = passageById.get(current.passage_id);
    const index = targets.indexOf(current);
    const exam = current.payload.exam;
    if (isExamKind(current.kind) && exam) {
      let submitted: Record<string, string> = {};
      try { submitted = a?.composition ? JSON.parse(a.composition) : {}; } catch { /* 옛 형식 */ }
      // 모범 답안은 제출한 뒤에만 내려보낸다.
      const examView: ExamView = {
        id: current.id,
        kind: current.kind,
        sourceLabel: passageSourceLabel(passage),
        context: exam.context,
        frame: exam.frame,
        blanks: publicBlanks(current.kind, exam, current.id),
        result: a?.composition
          ? { answers: submitted, score: a.composition_score ?? 0, feedback: a.composition_feedback ?? '', modelEn: current.sentence_en, modelKo: current.translation_ko }
          : null,
      };
      return (
        <div className="mx-auto max-w-3xl space-y-4 p-6">
          <Link href="/hi-naesin/writing" className="text-sm text-neutral-500">← 문장 목록</Link>
          <ExamPractice key={current.id} view={examView} nextId={targets[index + 1]?.id ?? null} />
        </div>
      );
    }
    const answers = current.payload.parts.map((_, i) => a?.part_answers?.[i] ?? null);
    // 정답은 학생이 그 단계를 제출한 뒤에만 내려보낸다.
    const view: PracticeView = {
      id: current.id,
      kind: current.kind as 'original' | 'summary',
      sentenceEn: current.sentence_en,
      sourceLabel: passageSourceLabel(passage),
      passageText: (passage?.passage_text as string) ?? '',
      translation: a?.translation
        ? { text: a.translation, score: a.translation_score ?? 0, feedback: a.translation_feedback ?? '', modelKo: current.translation_ko }
        : null,
      parts: current.payload.parts.map((p, i) => ({
        en: p.en,
        options: p.options,
        result: answers[i] === null ? null : { chosen: answers[i] as number, correct: p.correct },
      })),
      // 5단계 흐름(청크 정보가 있는 문장). 청크 한글 뜻은 해석을 제출한 뒤에만 내려보낸다.
      chunks: current.payload.chunks && a?.translation ? current.payload.chunks : null,
      orderNote: current.payload.chunks && a?.translation ? (current.payload.orderNote ?? '') : null,
      chunkFlow: !!current.payload.chunks,
      promptKo: a?.translation ? current.translation_ko : '',
      banks: LEVELS.map((level) => ({ level, words: levelBank(current.payload, current.sentence_en, level, current.id) })),
      passedLevel: a?.passed_level ?? null,
      composition: a?.composition
        ? { text: a.composition, score: a.composition_score ?? 0, feedback: a.composition_feedback ?? '', modelEn: current.sentence_en, level: a.composition_level ?? 'easy' }
        : null,
    };
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <Link href="/hi-naesin/writing" className="text-sm text-neutral-500">← 문장 목록</Link>
        <WritingPractice key={current.id} view={view} nextId={targets[index + 1]?.id ?? null} />
      </div>
    );
  }

  const firstOpen = targets.find((x) => statusOf(x.id) !== 'done');

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">서술형 예상 문장</h1>
        <p className="mt-1 text-sm text-neutral-500">해석 → 청크 배열 → 청크 빌딩 → 배열 논리 설명 → 전체 문장 쓰기 순서로 연습합니다. (청크 정보가 없는 문장은 해석 → 부분별 해설 → 영작(하·중·상))</p>
      </div>
      {targets.length === 0 ? (
        <p className="rounded-xl border border-neutral-200 p-5 text-sm text-neutral-500">아직 준비된 문장이 없습니다.</p>
      ) : (
        <>
          {firstOpen && (
            <Link href={`/hi-naesin/writing?t=${firstOpen.id}`}
              className="inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
              이어서 연습하기
            </Link>
          )}
          {passageIds.map((pid) => (
            <section key={pid} className="rounded-xl border border-neutral-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-neutral-700">{passageSourceLabel(passageById.get(pid))}</h2>
              <ul className="mt-2 space-y-2">
                {targets.filter((x) => x.passage_id === pid).map((x) => {
                  const s = STATUS[statusOf(x.id)];
                  const passed = attempts.get(x.id)?.passed_level;
                  return (
                    <li key={x.id}>
                      <Link href={`/hi-naesin/writing?t=${x.id}`}
                        className="flex items-start gap-2 rounded-lg border border-neutral-100 p-3 hover:bg-neutral-50">
                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] ${s.cls}`}>{s.label}</span>
                        {passed && (
                          <span className="shrink-0 rounded bg-sky-100 px-1.5 py-0.5 text-[11px] text-sky-700">영작 {LEVEL_INFO[passed].label} 통과</span>
                        )}
                        <span className="text-sm text-neutral-800">
                          {x.kind === 'original' ? x.sentence_en
                            : x.kind === 'summary' ? '요약 문장 연습'
                            : x.kind === 'rewrite' ? '시험형 서답 · 바꿔 쓴 문장 배열'
                            : '시험형 서답 · 조건 요약 영작'}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
