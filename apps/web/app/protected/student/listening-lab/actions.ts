'use server';

import { getServerSupabase } from '@/lib/supabase/server';
import { getUnit } from '@/lib/listening-lab';

type SavedItem = { qid: string; picked: number; correct: boolean; cause: string | null };

// 유닛 한 번의 결과(드릴·퀴즈 점수 + 오답 원인)를 저장한다.
export async function saveListeningAttemptAction(input: {
  unitKey: string;
  drillCorrect: number;
  drillTotal: number;
  items: SavedItem[];
}): Promise<{ ok: true } | { error: string }> {
  const unit = getUnit(input.unitKey);
  if (!unit) return { error: '유닛을 찾을 수 없습니다.' };
  const supabase = await getServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: '로그인이 필요합니다.' };

  // 정답 여부는 서버에서 다시 계산한다(클라이언트 값을 믿지 않는다).
  const items = unit.quiz.map((q) => {
    const got = input.items.find((i) => i.qid === q.id);
    const picked = Number.isInteger(got?.picked) ? (got!.picked as number) : -1;
    const correct = picked === q.answer;
    const cause = !correct && got?.cause && /^E[1-7]$/.test(got.cause) ? got.cause : null;
    return { qid: q.id, picked, correct, cause };
  });
  const drillTotal = unit.drillDictation.length + unit.drillPick.length;

  const { error } = await supabase.from('student_listening_unit_attempts').insert({
    student_id: user.id,
    unit_key: unit.key,
    drill_correct: Math.max(0, Math.min(drillTotal, Math.round(input.drillCorrect) || 0)),
    drill_total: drillTotal,
    quiz_correct: items.filter((i) => i.correct).length,
    quiz_total: items.length,
    items,
  });
  if (error) return { error: error.message };
  return { ok: true };
}
