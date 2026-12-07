-- 리스닝 랩(Jr/중등/고등 온라인 리스닝) 학생 풀이 기록
--   유닛 콘텐츠는 코드(lib/listening-lab/units)에 두고, 학생의 시도(드릴·퀴즈 결과·오답 원인)만 저장한다.
--   오답 원인 코드(E1~E7)는 docs/LISTENING_CURRICULUM_SPEC.md §4 참고.
-- 추가만 한다. 여러 번 실행해도 안전하다. 수동 적용 필요(Supabase SQL editor).

BEGIN;

CREATE TABLE IF NOT EXISTS public.student_listening_unit_attempts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  unit_key      text NOT NULL,                       -- 예: M-A3-02
  drill_correct smallint NOT NULL DEFAULT 0,
  drill_total   smallint NOT NULL DEFAULT 0,
  quiz_correct  smallint NOT NULL DEFAULT 0,
  quiz_total    smallint NOT NULL DEFAULT 0,
  items         jsonb NOT NULL DEFAULT '[]'::jsonb,  -- [{qid, picked, correct, cause}]
  completed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_slua_student_unit
  ON public.student_listening_unit_attempts (student_id, unit_key, completed_at DESC);

ALTER TABLE public.student_listening_unit_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "slua_staff_all" ON public.student_listening_unit_attempts;
CREATE POLICY "slua_staff_all" ON public.student_listening_unit_attempts
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "slua_own_select" ON public.student_listening_unit_attempts;
CREATE POLICY "slua_own_select" ON public.student_listening_unit_attempts
  FOR SELECT TO authenticated USING (student_id = auth.uid());
DROP POLICY IF EXISTS "slua_own_insert" ON public.student_listening_unit_attempts;
CREATE POLICY "slua_own_insert" ON public.student_listening_unit_attempts
  FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid());

COMMIT;
