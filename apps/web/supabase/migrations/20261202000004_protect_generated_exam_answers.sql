-- 예상문제 시험의 정답·해설 노출 차단.
-- ⚠️ 코드 배포가 끝난 뒤에 Supabase SQL Editor에서 실행할 것.
--    (이전 코드는 학생 권한으로 generated_exams 를 읽으므로, 먼저 실행하면 학생 시험 화면이 404가 된다.)
-- 여러 번 실행해도 안전하다.

begin;

-- 1) 학생의 generated_exams 직접 조회 제거.
--    questions 컬럼에 answer/explanation 이 함께 있어 행 조회를 허용할 수 없다.
--    학생 화면은 서버에서 service role 로 읽고 정답을 제거해 내려준다.
--    작성자(선생님) 정책 "teacher own exams *" 는 그대로 둔다.
drop policy if exists "student view assigned exams" on public.generated_exams;
drop function if exists public.student_can_view_exam(uuid);

-- 2) 배정은 자기가 만든 시험만. (기존에는 아무나 남의 시험을 자기에게 배정할 수 있었다.)
create or replace function public.owns_generated_exam(p_exam_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.generated_exams
    where id = p_exam_id
      and created_by = auth.uid()
  );
$$;

drop policy if exists "teacher assign own exams" on public.generated_exam_assignments;
create policy "teacher assign own exams" on public.generated_exam_assignments
  for all using (assigned_by = auth.uid())
  with check (assigned_by = auth.uid() and public.owns_generated_exam(exam_id));

-- 3) 응답: 제출 후에는 학생이 수정·삭제할 수 없다.
--    (제출하면 정답이 공개되므로, 되돌려서 다시 푸는 것을 막는다.)
drop policy if exists "student own responses" on public.generated_exam_responses;
drop policy if exists "student select own responses" on public.generated_exam_responses;
drop policy if exists "student insert own responses" on public.generated_exam_responses;
drop policy if exists "student update open responses" on public.generated_exam_responses;

create policy "student select own responses" on public.generated_exam_responses
  for select using (student_id = auth.uid());

create policy "student insert own responses" on public.generated_exam_responses
  for insert with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.generated_exam_assignments a
      where a.id = assignment_id and a.student_id = auth.uid()
    )
  );

create policy "student update open responses" on public.generated_exam_responses
  for update using (student_id = auth.uid() and submitted_at is null)
  with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.generated_exam_assignments a
      where a.id = assignment_id and a.student_id = auth.uid()
    )
  );

commit;

-- ── 실행 후 확인 (각각 따로 실행) ─────────────────────────────
-- a) 정책 목록. generated_exams 에 "teacher own exams *" 외의 select 정책이 남아 있으면
--    (콘솔에서 직접 만든 것 등) 내용을 확인할 것.
-- select tablename, policyname, cmd, qual, with_check
--   from pg_policies
--  where schemaname = 'public' and tablename like 'generated_exam%'
--  order by tablename, policyname;
--
-- b) 시험 작성자가 아닌 사람이 만든 기존 배정(스스로 배정한 흔적). 정상이라면 0건.
-- select a.*
--   from public.generated_exam_assignments a
--   join public.generated_exams e on e.id = a.exam_id
--  where a.assigned_by <> e.created_by;
