export const dynamic = "force-dynamic";

import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

/**
 * GET /api/admin/vocab/test-config/students?q=이름
 * 학생별 시험 설정을 만들 학생 검색. 설정의 scope_id 는 로그인 계정 id(auth uid)라서 그것을 authId 로 돌려준다.
 */
export async function GET(req: NextRequest) {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (me?.role !== "admin" && me?.role !== "teacher") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  let query = admin
    .from("academy_students")
    .select("id, display_name, grade, school, user_id, auth_user_id, profile_id")
    .eq("is_active", true)
    .order("display_name")
    .limit(200);
  if (q) query = query.ilike("display_name", `%${q}%`);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = ((data as any[]) ?? [])
    .map((s) => ({
      authId: s.user_id ?? s.auth_user_id ?? s.profile_id ?? null,
      name: s.display_name ?? "",
      grade: s.grade ?? null,
      school: s.school ?? null,
    }))
    .filter((s) => s.authId);
  return NextResponse.json(rows);
}
