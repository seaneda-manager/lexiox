-- 문법 스케줄: 책 유닛 단위 배정 (예: 뉴런을 회당 4유닛씩)
--   student_grammar_concept_plans.schedule_unit = 'concept'(기존: 개념 단위) | 'book_unit'(책 유닛 단위)
--   book_unit 플랜은 현재 단원부터 책 순서대로 유닛(grammar_book_units)에 날짜를 붙인다. units_per_session = 회당 유닛 수.
--   유닛 완료 = 그 유닛에 연결된 개념(grammar_unit_concepts)을 플랜 레벨로 모두 끝낸 상태(student_grammar_concept_done).
-- 추가만 한다. 여러 번 실행해도 안전하다. 기존 플랜은 모두 'concept' 로 남는다.

BEGIN;

ALTER TABLE public.student_grammar_concept_plans
  ADD COLUMN IF NOT EXISTS schedule_unit text NOT NULL DEFAULT 'concept';

DO $$ BEGIN
  ALTER TABLE public.student_grammar_concept_plans
    ADD CONSTRAINT sgcp_schedule_unit_chk CHECK (schedule_unit IN ('concept', 'book_unit'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.student_grammar_unit_assignments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id        uuid NOT NULL REFERENCES public.student_grammar_concept_plans(id) ON DELETE CASCADE,
  student_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_unit_id   uuid NOT NULL REFERENCES public.grammar_book_units(id) ON DELETE CASCADE,
  scheduled_date date NOT NULL,
  seq            int NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, book_unit_id)
);
CREATE INDEX IF NOT EXISTS idx_sgua_student_date ON public.student_grammar_unit_assignments (student_id, scheduled_date);

ALTER TABLE public.student_grammar_unit_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sgua_staff_all" ON public.student_grammar_unit_assignments;
CREATE POLICY "sgua_staff_all" ON public.student_grammar_unit_assignments
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "sgua_own_select" ON public.student_grammar_unit_assignments;
CREATE POLICY "sgua_own_select" ON public.student_grammar_unit_assignments
  FOR SELECT TO authenticated USING (student_id = auth.uid());

COMMIT;
