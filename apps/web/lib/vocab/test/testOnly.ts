// "시험만" 방식 (고등 등): 학습(깜지 등) 없이 Day 시험만 본다.
//   뜻 시험 = Day 단어 중 meaning_count 개(기본 50), 스펠링 시험 = 그중 spelling_count 개(기본 25).
//   복습 = 전날(오늘 이전 가장 최근) 시험에서 틀린 문제를 같은 유형으로 다시 낸다(최대 TEST_ONLY_REVIEW_CAP 개 단어).
import { TEST_ONLY_REVIEW_CAP } from "@/lib/vocab/test/testConfig";

export type TestOnlyPlan = { meaning: string[]; spelling: string[] };

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 학원 기준(한국 시간) 오늘 0시의 ISO. 전날 시험을 가르는 기준. */
function startOfTodayKstISO(now: Date = new Date()): string {
  const day = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  return new Date(`${day}T00:00:00+09:00`).toISOString();
}

/** 오늘 이전에 마지막으로 채점된 Day 시험에서 틀린 문제 → 유형별 단어 id. 없으면 비어 있다. */
export async function getPreviousWrong(
  admin: any,
  userId: string,
  sessionCount = 1,
): Promise<{ meaning: string[]; spelling: string[] }> {
  const empty = { meaning: [] as string[], spelling: [] as string[] };
  const { data: prevList } = await admin
    .from("vocab_test_sessions")
    .select("id")
    .eq("student_id", userId)
    .eq("status", "graded")
    .eq("mode", "day")
    .lt("submitted_at", startOfTodayKstISO())
    .order("submitted_at", { ascending: false })
    .limit(Math.max(1, Math.min(10, sessionCount)));
  const ids = ((prevList as any[]) ?? []).map((s) => s.id);
  if (ids.length === 0) return empty;

  const { data: wrong } = await admin
    .from("vocab_test_questions")
    .select("word_id, question_type")
    .in("session_id", ids)
    .eq("is_correct", false);
  const meaning = new Set<string>();
  const spelling = new Set<string>();
  for (const q of (wrong as any[]) ?? []) {
    if (q.question_type === "meaning_to_word") spelling.add(String(q.word_id));
    else if (q.question_type === "word_to_meaning") meaning.add(String(q.word_id));
  }
  return { meaning: [...meaning], spelling: [...spelling] };
}

/** 오늘의 시험 구성. 복습(전날 오답)은 단어 기준으로 TEST_ONLY_REVIEW_CAP 개까지, 새 단어 뒤에 붙인다. */
export function composeTestOnly(
  dayWordIds: string[],
  counts: { meaning: number; spelling: number; review?: number },
  prevWrong: { meaning: string[]; spelling: string[] },
): { plan: TestOnlyPlan; wordIds: string[]; reviewWordCount: number } {
  const meaningNew = shuffle(dayWordIds).slice(0, counts.meaning);
  const spellingNew = shuffle(meaningNew).slice(0, counts.spelling);

  // 복습 단어: 전날 오답 단어를 섞어서 최대 20개. 새 단어와 겹치면 이미 나가므로 복습에서 뺀다.
  const inNew = new Set(meaningNew);
  const wrongWords = shuffle([...new Set([...prevWrong.meaning, ...prevWrong.spelling])]).filter((id) => !inNew.has(id));
  const reviewWords = wrongWords.slice(0, counts.review ?? TEST_ONLY_REVIEW_CAP);
  const rm = new Set(prevWrong.meaning);
  const rs = new Set(prevWrong.spelling);

  const meaning = [...meaningNew, ...reviewWords.filter((id) => rm.has(id))];
  const spelling = [...spellingNew, ...reviewWords.filter((id) => rs.has(id))];
  const wordIds = [...new Set([...meaning, ...spelling])];
  return { plan: { meaning, spelling }, wordIds, reviewWordCount: reviewWords.length };
}

/** "시험만" 학생이 시험을 제출하면 그 Day 를 완료로 기록하고 진도(cursor)를 다음 Day 로 전진한다. 학습 완료 때의 처리(completeVocabDayAction)와 같은 신호다. */
export async function completeTestOnlyDay(
  admin: any,
  input: { academyStudentId: string; trackId: string; dayNumber: number },
): Promise<void> {
  const nowISO = new Date().toISOString();
  await admin
    .from("student_vocab_assignments")
    .update({ completed_at: nowISO })
    .eq("student_id", input.academyStudentId)
    .eq("track_id", input.trackId)
    .eq("day_index", input.dayNumber)
    .is("completed_at", null)
    .is("canceled_at", null);

  const { data: plan } = await admin
    .from("student_vocab_plans")
    .select("id, cursor_day_index")
    .eq("student_id", input.academyStudentId)
    .eq("track_id", input.trackId)
    .maybeSingle();
  if (plan?.id) {
    const cur = Number(plan.cursor_day_index) || 1;
    const next = Math.max(cur, input.dayNumber + 1);
    if (next !== cur) await admin.from("student_vocab_plans").update({ cursor_day_index: next, updated_at: nowISO }).eq("id", plan.id);
  }
}
