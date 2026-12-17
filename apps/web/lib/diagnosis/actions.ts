'use server';

import { revalidatePath } from 'next/cache';
import { getServiceSupabase } from '@/lib/supabase/service';
import { getStaffId } from './auth';
import { loadDiagnosis } from './load';
import { buildCards } from './summary';
import { pickSets } from './remediation';
import { classifyTranslations } from './analyze-translation';
import { CAUSES } from './taxonomy';

type Result = { ok: boolean; message: string };

const BATCH = 10;
const MAX_PER_RUN = 40;

function refresh() {
  revalidatePath('/protected/teacher/students/[studentId]/diagnosis', 'page');
  revalidatePath('/protected/admin/students/[id]/diagnosis', 'page');
}

export async function analyzeTranslationsAction(studentId: string): Promise<Result> {
  if (!(await getStaffId())) return { ok: false, message: '권한이 없습니다.' };
  try {
    const { items } = await loadDiagnosis(studentId);
    const todo = items
      .filter((i) => i.part === 'translation' && i.tags === null && i.myAnswer && i.sessionId)
      .sort((a, b) => Number(a.correct) - Number(b.correct) || b.at.localeCompare(a.at))
      .slice(0, MAX_PER_RUN);
    if (!todo.length) return { ok: true, message: '새로 분석할 해석이 없습니다.' };

    const svc = getServiceSupabase();
    let done = 0;
    for (let i = 0; i < todo.length; i += BATCH) {
      const part = todo.slice(i, i + BATCH);
      const tags = await classifyTranslations(
        part.map((it, n) => ({
          n: n + 1,
          en: it.question,
          model: it.correctAnswer ?? '',
          student: it.myAnswer!.slice(0, 500),
        })),
      );
      // 세션의 analytics_snapshot.errorTags 에 누적 저장
      for (const sessionId of new Set(part.map((p) => p.sessionId!))) {
        const { data } = await svc.from('hi_naesin_sessions').select('analytics_snapshot').eq('id', sessionId).single();
        const snapshot = (data?.analytics_snapshot ?? {}) as Record<string, any>;
        const errorTags = { ...(snapshot.errorTags ?? {}) };
        part.forEach((it, n) => {
          const t = tags.get(n + 1);
          if (it.sessionId === sessionId && t) {
            errorTags[it.drillId!] = t;
            done++;
          }
        });
        const { error } = await svc
          .from('hi_naesin_sessions')
          .update({ analytics_snapshot: { ...snapshot, errorTags } })
          .eq('id', sessionId);
        if (error) throw new Error(error.message);
      }
    }
    refresh();
    return { ok: true, message: `해석 ${done}문장을 분석했습니다.` };
  } catch (e) {
    console.error('[analyzeTranslations]', e);
    return { ok: false, message: '분석에 실패했습니다. 잠시 후 다시 시도해 주세요.' };
  }
}

export async function assignRemediationAction(studentId: string, cardKey: string, cause: string): Promise<Result> {
  const staffId = await getStaffId();
  if (!staffId) return { ok: false, message: '권한이 없습니다.' };
  if (!(CAUSES as readonly string[]).includes(cause)) return { ok: false, message: '원인을 골라 주세요.' };

  const data = await loadDiagnosis(studentId);
  const card = buildCards(data.items, data.peerSeconds).find((c) => c.key === cardKey);
  if (!card) return { ok: false, message: '약점 항목을 찾지 못했습니다. 기간을 "전체"로 바꿔 확인해 주세요.' };

  const svc = getServiceSupabase();
  const { data: open, error: openError } = await svc
    .from('student_remediations')
    .select('id')
    .eq('student_id', data.studentId)
    .eq('card_key', cardKey)
    .in('status', ['practice', 'test'])
    .limit(1);
  if (openError) return { ok: false, message: '배정 표가 아직 없습니다. 마이그레이션을 적용해 주세요.' };
  if (open?.length) return { ok: false, message: '이미 진행 중인 배정이 있습니다.' };

  const { practice, test } = await pickSets(data.studentId, card, data.items);
  if (!practice.length || !test.length) return { ok: false, message: '이 항목은 자동으로 만들 문항이 부족합니다.' };

  const { error } = await svc.from('student_remediations').insert({
    student_id: data.studentId,
    assigned_by: staffId,
    card_key: cardKey,
    title: card.title,
    cause,
    practice_ids: practice,
    test_ids: test,
  });
  if (error) return { ok: false, message: error.message };
  refresh();
  return { ok: true, message: `drill ${practice.length}문항, 시험 ${test.length}문항을 배정했습니다.` };
}
