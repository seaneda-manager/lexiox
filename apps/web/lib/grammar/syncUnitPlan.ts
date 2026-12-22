import "server-only";
import { getServiceSupabase } from "@/lib/supabase/service";
import { planGrammarSchedule, todayKst, type PlanUnit } from "@/lib/grammar/planSchedule";

type Result = { created: number } | { error: string };

type PlanRow = {
  id: string;
  student_id: string;
  book_id: string | null;
  current_unit_id: string | null;
  level: number;
  start_date: string;
  weekdays: number[] | null;
  units_per_session: number | null;
  is_enabled: boolean;
  is_paused: boolean;
};

/** 책 유닛 id → 그 유닛에 연결된 개념 id 목록 */
async function loadUnitConcepts(unitIds: string[]): Promise<Map<string, string[]>> {
  const db = getServiceSupabase();
  const map = new Map<string, string[]>();
  if (unitIds.length === 0) return map;
  const { data } = await db.from("grammar_unit_concepts").select("unit_id, concept_id").in("unit_id", unitIds);
  for (const l of (data ?? []) as { unit_id: string; concept_id: string }[]) {
    const arr = map.get(l.unit_id) ?? [];
    arr.push(l.concept_id);
    map.set(l.unit_id, arr);
  }
  return map;
}

/** 유닛 완료 = 연결된 개념이 하나 이상이고 전부 플랜 레벨로 끝남. */
export function isUnitDone(conceptIds: string[] | undefined, doneConcepts: Set<string>): boolean {
  return !!conceptIds && conceptIds.length > 0 && conceptIds.every((c) => doneConcepts.has(c));
}

/** 책 유닛에 날짜를 붙여 저장한다(회당 units_per_session 개). 이미 있는 배정은 건드리지 않는다. */
export async function syncUnitPlan(planId: string): Promise<Result> {
  const db = getServiceSupabase();
  const { data: planData, error: planErr } = await db.from("student_grammar_concept_plans").select("*").eq("id", planId).single();
  if (planErr || !planData) return { error: planErr?.message ?? "플랜을 찾을 수 없습니다." };
  const plan = planData as PlanRow;
  if (!plan.is_enabled || plan.is_paused) return { created: 0 };
  if (!plan.book_id) return { error: "유닛 단위 배정은 교재가 필요합니다." };

  const { data: unitData } = await db.from("grammar_book_units").select("id, sort_order").eq("book_id", plan.book_id).order("sort_order");
  const bookUnits = (unitData ?? []) as { id: string; sort_order: number }[];
  if (bookUnits.length === 0) return { created: 0 };
  const cur = plan.current_unit_id ? bookUnits.find((u) => u.id === plan.current_unit_id) : null;
  const startOrder = cur ? cur.sort_order : bookUnits[0].sort_order;
  const order = bookUnits.filter((u) => u.sort_order >= startOrder).map((u) => u.id);

  const [conceptsOf, { data: done }, { data: existing }] = await Promise.all([
    loadUnitConcepts(bookUnits.map((u) => u.id)),
    db.from("student_grammar_concept_done").select("concept_id").eq("student_id", plan.student_id).eq("level", plan.level),
    db.from("student_grammar_unit_assignments").select("book_unit_id, scheduled_date, seq").eq("plan_id", planId),
  ]);
  const doneConcepts = new Set(((done ?? []) as { concept_id: string }[]).map((d) => d.concept_id));
  const completedIds = new Set(bookUnits.filter((u) => isUnitDone(conceptsOf.get(u.id), doneConcepts)).map((u) => u.id));

  const units: PlanUnit[] = bookUnits.map((u) => ({ id: u.id, order_index: u.sort_order, level: "all", status: "final" }));
  const rows = planGrammarSchedule({
    units,
    plan: {
      start_date: plan.start_date,
      weekdays: plan.weekdays ?? [],
      units_per_session: plan.units_per_session ?? 1,
      level: "all",
      start_unit_id: null,
      textbook_chapter_order: order,
    },
    completedIds,
    existing: ((existing ?? []) as { book_unit_id: string; scheduled_date: string; seq: number }[]).map((e) => ({
      unit_id: e.book_unit_id,
      scheduled_date: e.scheduled_date,
      seq: e.seq,
    })),
    todayIso: todayKst(),
  });
  if (rows.length === 0) return { created: 0 };

  const { error } = await db
    .from("student_grammar_unit_assignments")
    .insert(rows.map((r) => ({ book_unit_id: r.unit_id, scheduled_date: r.scheduled_date, seq: r.seq, plan_id: planId, student_id: plan.student_id })));
  if (error) return { error: error.message };
  return { created: rows.length };
}

/** 오늘부터 다시 잡는다: 끝내지 않은 유닛 배정을 지우고 새로 만든다. 끝낸 유닛 배정은 기록으로 남긴다. */
export async function rescheduleUnitPlan(planId: string): Promise<Result> {
  const db = getServiceSupabase();
  const { data: plan } = await db.from("student_grammar_concept_plans").select("student_id, level").eq("id", planId).maybeSingle();
  if (!plan) return { error: "플랜을 찾을 수 없습니다." };

  const [{ data: done }, { data: current }] = await Promise.all([
    db.from("student_grammar_concept_done").select("concept_id").eq("student_id", plan.student_id).eq("level", plan.level),
    db.from("student_grammar_unit_assignments").select("id, book_unit_id").eq("plan_id", planId),
  ]);
  const doneConcepts = new Set(((done ?? []) as { concept_id: string }[]).map((d) => d.concept_id));
  const cur = (current ?? []) as { id: string; book_unit_id: string }[];
  const conceptsOf = await loadUnitConcepts(cur.map((a) => a.book_unit_id));
  const dropIds = cur.filter((a) => !isUnitDone(conceptsOf.get(a.book_unit_id), doneConcepts)).map((a) => a.id);
  if (dropIds.length > 0) {
    const { error } = await db.from("student_grammar_unit_assignments").delete().in("id", dropIds);
    if (error) return { error: error.message };
  }
  return syncUnitPlan(planId);
}
