export const dynamic = "force-dynamic";

import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { getTestConfig } from "@/lib/vocab/test/testConfig";

/**
 * GET /api/vocab/test/eligibility?track_id=<trackId>&day=<dayNumber>
 *
 * 해당 Day의 "단어 학습 숙제(깜지까지)"가 완료되어 학원 단어 시험을 볼 수 있는지,
 * 그리고 이미 시험을 봤다면 점수를 반환한다.
 *
 * day 미지정 시: 가장 최근에 학습 완료한 Day를 대상으로 판정한다.
 */
export async function GET(req: NextRequest) {
  try {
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

    const { searchParams } = new URL(req.url);
    const trackId = searchParams.get("track_id");
    const dayParam = searchParams.get("day");

    if (!trackId) {
      return NextResponse.json({ error: "Missing track_id" }, { status: 400 });
    }

    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // academy_students.id (student_vocab_assignments 등은 auth uid가 아니라 이 id를 씀)
    const { data: studentRow } = await admin
      .from("academy_students")
      .select("id")
      .or(`user_id.eq.${user.id},auth_user_id.eq.${user.id},profile_id.eq.${user.id}`)
      .maybeSingle();

    const academyStudentId = studentRow?.id ?? user.id;

    // 대상 Day 결정
    let day: number | null =
      dayParam != null && Number.isFinite(Number(dayParam)) ? Math.floor(Number(dayParam)) : null;

    if (day == null) {
      const { data: latest } = await admin
        .from("student_vocab_assignments")
        .select("day_index")
        .eq("student_id", academyStudentId)
        .eq("track_id", trackId)
        .not("completed_at", "is", null)
        .order("day_index", { ascending: false })
        .limit(1)
        .maybeSingle();
      day = typeof latest?.day_index === "number" ? latest.day_index : null;
    }

    // skip_learning_check — 학생별/반별/전역 설정을 함께 본다 (test/start 와 같은 규칙)
    // (academy_class_students.student_id 는 auth uid 를 참조함)
    const { data: membership } = await admin
      .from("academy_class_students")
      .select("class_id")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const testConfig = await getTestConfig(admin, user.id, membership?.class_id ?? null);
    const skipLearningCheck = testConfig.skip_learning_check;

    // 학습 없이 보는 학생은 완료한 Day 가 없을 수 있으므로 현재 진도(cursor) Day 로 정한다.
    // "시험만"은 제출할 때마다 cursor 가 전진하므로, 완료 Day 가 있어도 cursor 를 따른다.
    if (dayParam == null && (testConfig.test_only || (day == null && skipLearningCheck))) {
      const { data: plan } = await admin
        .from("student_vocab_plans")
        .select("cursor_day_index")
        .eq("student_id", academyStudentId)
        .eq("track_id", trackId)
        .maybeSingle();
      const cursor = Number(plan?.cursor_day_index);
      if (Number.isInteger(cursor) && cursor > 0) day = cursor;
    }

    // 해당 Day assignment 완료 여부
    let dayComplete = skipLearningCheck;
    if (day != null && !dayComplete) {
      const { data: asg } = await admin
        .from("student_vocab_assignments")
        .select("completed_at")
        .eq("student_id", academyStudentId)
        .eq("track_id", trackId)
        .eq("day_index", day)
        .maybeSingle();
      dayComplete = asg?.completed_at != null;
    }

    // 시험 응시/점수 (vocab_test_sessions.student_id는 auth uid)
    let testTaken = false;
    let score: number | null = null;
    let testDate: string | null = null;
    if (day != null) {
      const { data: sess } = await admin
        .from("vocab_test_sessions")
        .select("score, submitted_at")
        .eq("student_id", user.id)
        .eq("track_id", trackId)
        .eq("day_number", day)
        .eq("status", "graded")
        .order("submitted_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (sess) {
        testTaken = true;
        score = typeof sess.score === "number" ? sess.score : null;
        testDate = sess.submitted_at ?? null;
      }
    }

    return NextResponse.json(
      {
        ok: true,
        trackId,
        day,
        dayComplete,
        testTaken,
        score,
        testDate,
        skipLearningCheck,
        // "시험만" 학생: 학습 없이 Day 시험만 본다 (단어 허브가 학습 카드를 숨긴다)
        testOnly: testConfig.test_only,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("test/eligibility error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
