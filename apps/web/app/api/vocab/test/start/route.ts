export const dynamic = "force-dynamic";

import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { type TestStartRequest, type TestStartResponse } from "@/models/vocab/test.types";
import { NextRequest, NextResponse } from "next/server";
import { getDueReviewItems } from "@/lib/vocab/review/reviewItems";
import { getTestConfig } from "@/lib/vocab/test/testConfig";
import { composeTestOnly, getPreviousWrong, type TestOnlyPlan } from "@/lib/vocab/test/testOnly";
import {
  DEFAULT_TOTAL_EXAM_WORDS,
  getTotalExamStatus,
  pickTotalExamWordIds,
} from "@/lib/vocab/review/totalExam";

/**
 * POST /api/vocab/test/start
 * 시험 세션 시작 및 문제 생성 (v2)
 */
export async function POST(req: NextRequest) {
  try {
    // 1. 인증 확인
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookies) => {
            cookies.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          },
        },
      }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const body: TestStartRequest = await req.json();
    const { track_id, day_number, use_wrong_only = false } = body;

    if (!track_id || day_number === undefined) {
      return NextResponse.json(
        { error: "Missing track_id or day_number" },
        { status: 400 }
      );
    }

    // 1.5. academy_students.id 확인 (student_vocab_assignments 등은 auth uid가 아니라 이 id를 씀)
    const { data: studentRow } = await admin
      .from("academy_students")
      .select("id")
      .or(`user_id.eq.${user.id},auth_user_id.eq.${user.id},profile_id.eq.${user.id}`)
      .maybeSingle();

    const studentId = studentRow?.id ?? user.id;

    // ── 복습 시험: Day 가 아니라 "오늘 복습할 단어"(prescreen 모름 + speed 오답, 회차 규칙)로 출제 ──
    if ((body as any).mode === "review") {
      const due = await getDueReviewItems(admin, { studentId, trackId: track_id });
      if (due.length === 0) {
        return NextResponse.json({ error: "오늘 복습할 단어가 없어요" }, { status: 404 });
      }
      const reviewWordIds = shuffle(due.map((d) => d.wordId));

      const { data: reviewMembership } = await admin
        .from("academy_class_students")
        .select("class_id")
        .eq("student_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const reviewConfig = await getTestConfig(admin, user.id, reviewMembership?.class_id ?? null);

      const { data: reviewSession, error: reviewSessionError } = await admin
        .from("vocab_test_sessions")
        .insert({
          student_id: user.id,
          class_id: reviewMembership?.class_id ?? "",
          track_id,
          day_number: 0,
          total_words_count: reviewWordIds.length,
          words_count: reviewWordIds.length,
          use_wrong_only: false,
          status: "in_progress",
          started_at: new Date().toISOString(),
          mode: "review",
        })
        .select()
        .single();

      if (reviewSessionError || !reviewSession) {
        return NextResponse.json(
          { error: "복습 시험을 만들지 못했어요. (DB 마이그레이션이 적용됐는지 확인해 주세요)" },
          { status: 500 }
        );
      }

      const reviewQuestions = await generateQuestions(
        admin,
        reviewSession.id,
        reviewWordIds,
        reviewConfig.arrangement
      );

      return NextResponse.json({
        session_id: reviewSession.id,
        questions: reviewQuestions,
        total_count: reviewQuestions.length,
      } as TestStartResponse);
    }

    // ── 총 시험(누적): 기본 30일마다. 마지막 총 시험 이후(또는 처음부터) 학습한 단어 + 복습에서 못 맞힌 단어 ──
    if ((body as any).mode === "total") {
      const { data: totalMembership } = await admin
        .from("academy_class_students")
        .select("class_id")
        .eq("student_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const totalConfig = await getTestConfig(admin, user.id, totalMembership?.class_id ?? null);

      const status = await getTotalExamStatus(admin, {
        studentId,
        authUserId: user.id,
        trackId: track_id,
        intervalDays: totalConfig.total_exam_interval_days,
      });
      if (!status.due) {
        return NextResponse.json(
          {
            error: status.nextDueOn
              ? `아직 총 시험 시기가 아니에요. (${status.nextDueOn} 이후)`
              : "총 시험을 볼 학습 기록이 아직 없어요.",
          },
          { status: 403 }
        );
      }

      const cap = totalConfig.max_words ?? DEFAULT_TOTAL_EXAM_WORDS;
      // 마지막 총 시험 날(KST 0시) 이후에 학습한 Day 부터. 한 번도 안 봤으면 전체.
      const sinceISO = status.lastTotalOn ? new Date(`${status.lastTotalOn}T00:00:00+09:00`).toISOString() : null;
      const totalWordIds = await pickTotalExamWordIds(admin, {
        studentId,
        trackId: track_id,
        sinceISO,
        cap,
      });
      if (totalWordIds.length === 0) {
        return NextResponse.json({ error: "총 시험에 낼 단어가 없어요" }, { status: 404 });
      }

      const { data: totalSession, error: totalSessionError } = await admin
        .from("vocab_test_sessions")
        .insert({
          student_id: user.id,
          class_id: totalMembership?.class_id ?? "",
          track_id,
          day_number: -1,
          total_words_count: totalWordIds.length,
          words_count: totalWordIds.length,
          use_wrong_only: false,
          status: "in_progress",
          started_at: new Date().toISOString(),
          mode: "total",
        })
        .select()
        .single();
      if (totalSessionError || !totalSession) {
        return NextResponse.json({ error: "총 시험을 만들지 못했어요" }, { status: 500 });
      }

      const totalQuestions = await generateQuestions(admin, totalSession.id, totalWordIds, totalConfig.arrangement);
      return NextResponse.json({
        session_id: totalSession.id,
        questions: totalQuestions,
        total_count: totalQuestions.length,
      } as TestStartResponse);
    }

    // 2. Day의 단어 목록 가져오기
    // Step 1: student_vocab_assignments에서 set_id 찾기 (학습 완료 확인에도 필요해서 먼저 조회)
    const { data: dayAssignment, error: dayAssignmentError } = await admin
      .from("student_vocab_assignments")
      .select("id, set_id, completed_at")
      .eq("student_id", studentId)
      .eq("track_id", track_id)
      .eq("day_index", day_number)
      .single();

    if (dayAssignmentError || !dayAssignment) {
      return NextResponse.json(
        { error: "No day set found for this track" },
        { status: 404 }
      );
    }

    // 3. 학습 확인 스킵 여부 — 학생별/반별/전역 설정을 함께 본다 ("시험만" 학생·반 지원)
    // Class ID 조회 (academy_class_students.student_id는 auth uid를 참조함)
    const { data: membership } = await admin
      .from("academy_class_students")
      .select("class_id")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const configResult = await getTestConfig(admin, user.id, membership?.class_id ?? null);
    const skipLearningCheck = configResult.skip_learning_check;

    // 학습 완료 상태 확인 (skip_learning_check가 false일 때만)
    // 권위 신호: 해당 Day assignment.completed_at (깜지까지 끝내면 completeVocabDayAction이 기록).
    // 구데이터/누락 대비로 vocab_learning_attempts(know/spelling/speed) 폴백도 유지.
    const dayFullyCompleted = (dayAssignment as any).completed_at != null;
    if (!skipLearningCheck && !dayFullyCompleted) {
      const learningComplete = await checkLearningCompletion(
        admin,
        studentId,
        dayAssignment.set_id
      );

      if (!learningComplete.ok) {
        return NextResponse.json(
          { error: learningComplete.error },
          { status: 403 }
        );
      }
    }

    // Step 2: vocab_set_items에서 word_id들 찾기
    const { data: dayWords, error: wordsError } = await admin
      .from("vocab_set_items")
      .select("word_id")
      .eq("set_id", dayAssignment.set_id)
      .order("sort_order", { ascending: true });

    if (wordsError || !dayWords || dayWords.length === 0) {
      return NextResponse.json(
        { error: "No words found for this day" },
        { status: 404 }
      );
    }

    const total_words_count = dayWords.length;
    let wordIds = dayWords.map((w: any) => w.word_id);

    // 4. "틀린 것만 보기" 옵션 처리
    if (use_wrong_only) {
      const wrongCheckResult = await checkWrongOnlyOption(
        admin,
        studentId,
        track_id,
        day_number,
        total_words_count
      );

      if (!wrongCheckResult.ok) {
        return NextResponse.json(
          { error: wrongCheckResult.error, reason: wrongCheckResult.reason },
          { status: 400 }
        );
      }

      wordIds = wrongCheckResult.wordIds!;
    }

    // 5. 포함 범위 결정 (위 3번에서 읽은 학생/반/전역 설정을 그대로 쓴다)
    const coverage_ratio = configResult.coverage_ratio;
    const arrangement = configResult.arrangement;
    const maxWords = configResult.max_words;

    // 출제 범위: 학습 중 약점 단어 위주
    //  - prescreen(know)에서 "모른다"고 한 단어 + speed에서 틀린 단어 (각 단계의 가장 최근 시도 기준)
    //  - 약점 단어가 하나도 없으면(전부 알고 다 맞힘/기록 없음) 설정된 비율(coverage_ratio)만큼 무작위로 출제
    // 예전엔 계산식(max)이 항상 Day의 전체 단어를 고르게 해서 Day 단어가 100개 넘는 교재는
    // 한 번에 300문제 이상 나왔다.
    let words_count: number;
    // "시험만" 방식: 뜻 시험 N개 + 스펠링 시험 M개 + 전날 오답 복습(최대 20단어)
    let testOnlyPlan: TestOnlyPlan | null = null;
    if (configResult.test_only && !use_wrong_only) {
      const prevWrong = await getPreviousWrong(admin, user.id, configResult.review_sessions);
      const composed = composeTestOnly(
        wordIds,
        { meaning: configResult.meaning_count, spelling: configResult.spelling_count, review: configResult.review_count },
        prevWrong
      );
      testOnlyPlan = composed.plan;
      wordIds = composed.wordIds;
      words_count = wordIds.length;
    } else if (use_wrong_only) {
      words_count = Math.min(wordIds.length, dayWords.length);
    } else {
      const weakIds = await getWeakWordIds(admin, studentId, dayAssignment.set_id, wordIds);
      if (maxWords != null) {
        // admin/teacher가 정한 개수: 약점 단어 우선, 모자라면 같은 Day의 나머지 단어로 채움
        const weakSet = new Set(weakIds);
        const rest = shuffle(wordIds.filter((id: string) => !weakSet.has(id)));
        wordIds = [...weakIds, ...rest].slice(0, maxWords);
        words_count = wordIds.length;
      } else if (weakIds.length > 0) {
        wordIds = weakIds;
        words_count = weakIds.length;
      } else {
        wordIds = shuffle(wordIds);
        words_count = Math.min(
          wordIds.length,
          Math.max(1, Math.ceil((total_words_count * coverage_ratio) / 100))
        );
      }
    }

    // 7. 시험 세션 생성
    const { data: session, error: sessionError } = await admin
      .from("vocab_test_sessions")
      .insert({
        student_id: user.id,
        class_id: membership?.class_id ?? "",
        track_id,
        day_number,
        total_words_count,
        words_count,
        use_wrong_only,
        status: "in_progress",
        started_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (sessionError || !session) {
      return NextResponse.json(
        { error: "Failed to create test session" },
        { status: 500 }
      );
    }

    // 8. 문제 생성
    const questions = await generateQuestions(
      admin,
      session.id,
      wordIds.slice(0, words_count),
      arrangement,
      testOnlyPlan
    );

    return NextResponse.json({
      session_id: session.id,
      questions,
      total_count: questions.length,
    } as TestStartResponse);
  } catch (error) {
    console.error("Test start error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// ─────────────────────────────────────────────────────
// Helper Functions
// ─────────────────────────────────────────────────────

async function checkLearningCompletion(
  admin: any,
  studentId: string,
  setId: string
): Promise<{ ok: boolean; error?: string }> {
  // 권위 신호는 completeVocabDayAction 이 찍는 student_vocab_assignments.completed_at.
  // 다만 구데이터/누락 대비로 vocab_learning_attempts 폴백도 둔다 —
  // saveVocabAttemptAction 이 매 단계(know/spelling/speed) 무조건 기록하므로,
  // "그 단계 시도 기록이 존재하는지"로 학습 진행 여부를 가늠할 수 있다.
  const requiredStages = ["know", "spelling", "speed"];

  for (const stage of requiredStages) {
    const { data: attempt } = await admin
      .from("vocab_learning_attempts")
      .select("id")
      .eq("student_id", studentId)
      .eq("set_id", setId)
      .eq("stage", stage)
      .limit(1)
      .maybeSingle();

    if (!attempt) {
      return { ok: false, error: `Stage ${stage} not completed` };
    }
  }

  return { ok: true };
}

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 이 Day 학습에서 약점이었던 단어: prescreen(know) 모름 + speed 오답 (단계별 가장 최근 시도) */
async function getWeakWordIds(
  admin: any,
  studentId: string,
  setId: string,
  dayWordIds: string[]
): Promise<string[]> {
  const { data } = await admin
    .from("vocab_learning_attempts")
    .select("stage, wrong_word_ids, attempted_at")
    .eq("student_id", studentId)
    .eq("set_id", setId)
    .in("stage", ["know", "speed"])
    .order("attempted_at", { ascending: false });

  const seenStage = new Set<string>();
  const weak = new Set<string>();
  for (const r of (data as any[]) ?? []) {
    if (seenStage.has(r.stage)) continue;
    seenStage.add(r.stage);
    for (const id of Array.isArray(r.wrong_word_ids) ? r.wrong_word_ids : []) weak.add(String(id));
  }
  // Day의 단어 순서를 유지하면서 이 Day에 속한 것만
  return dayWordIds.filter((id) => weak.has(String(id)));
}

async function checkWrongOnlyOption(
  admin: any,
  studentId: string,
  trackId: string,
  dayNumber: number,
  totalWordsCount: number
): Promise<{
  ok: boolean;
  error?: string;
  reason?: string;
  wordIds?: string[];
}> {
  // vocab_learning_attempts에서 PreScreen(stage='know')의 틀린 단어 가져오기
  const { data: attempts } = await admin
    .from("vocab_learning_attempts")
    .select("wrong_word_ids")
    .eq("student_id", studentId)
    .eq("stage", "know")
    .order("attempted_at", { ascending: false })
    .limit(1)
    .single();

  if (!attempts?.wrong_word_ids || attempts.wrong_word_ids.length === 0) {
    return { ok: false, error: "No wrong words found" };
  }

  const wrongCount = attempts.wrong_word_ids.length;
  const minimumRequired = Math.ceil(totalWordsCount * 0.7);

  if (wrongCount < 10 || wrongCount < minimumRequired) {
    return {
      ok: false,
      error: "Wrong words are less than minimum required",
      reason: `Minimum ${minimumRequired} words required, but only ${wrongCount} wrong words`,
    };
  }

  return { ok: true, wordIds: attempts.wrong_word_ids };
}

async function generateQuestions(
  admin: any,
  sessionId: string,
  wordIds: string[],
  arrangement: string,
  plan?: TestOnlyPlan | null
): Promise<any[]> {
  try {
    const { generateTestQuestions } = await import("@/lib/vocab/test/questionGenerator");

    // 1. 단어 상세 정보 조회
    const { data: words } = await admin
      .from("words")
      .select("id, text, meanings_ko, meanings_en_simple")
      .in("id", wordIds);

    if (!words || words.length === 0) {
      console.error("No words found for question generation");
      return [];
    }

    // 1.5. 동의어 조회 (words.synonyms_en_simple은 항상 비어있어 실제 데이터가 있는
    // word_synonyms 테이블에서 가져온다 - 동의어 게임(synonym-game)과 같은 소스)
    const { data: synonymRows } = await admin
      .from("word_synonyms")
      .select("word_id, synonym:words!word_synonyms_synonym_word_id_fkey(text)")
      .in("word_id", wordIds)
      .eq("tier", 1);

    const synonymsByWordId = new Map<string, string[]>();
    for (const row of synonymRows || []) {
      const text = (row as any).synonym?.text;
      if (!text) continue;
      const list = synonymsByWordId.get(row.word_id) ?? [];
      list.push(text);
      synonymsByWordId.set(row.word_id, list);
    }

    const wordDataMap = new Map(
      words.map((w: any) => [
        w.id,
        {
          id: w.id,
          text: w.text,
          meanings_ko: w.meanings_ko || [],
          meanings_en: w.meanings_en_simple || [],
          synonyms: synonymsByWordId.get(w.id) || [],
          audio_url: null,
        },
      ])
    );

    // 2. 문제 생성
    const questions = await generateTestQuestions(
      sessionId,
      wordIds,
      wordDataMap,
      arrangement as "grouped" | "random",
      plan ?? undefined
    );

    // 3. DB에 저장
    if (questions.length > 0) {
      const { error: insertError } = await admin
        .from("vocab_test_questions")
        .insert(questions.map(q => ({
          id: q.id,
          session_id: q.session_id,
          question_number: q.question_number,
          word_id: q.word_id,
          word_text: q.word_text,
          question_type: q.question_type,
          options: q.options,
          correct_answer: q.correct_answer,
          meaning_ko: q.meaning_ko,
          audio_url: q.audio_url,
        })));

      if (insertError) {
        console.error("Failed to insert questions:", insertError);
        // 저장 실패해도 클라이언트에는 문제 반환 (메모리 기반)
      }
    }

    return questions;
  } catch (error) {
    console.error("Question generation error:", error);
    return [];
  }
}
