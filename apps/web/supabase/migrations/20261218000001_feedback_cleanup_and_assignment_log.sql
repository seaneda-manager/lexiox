-- 밀린 피드백 일괄 정리 기록 / 쓰기·말하기 정리 표시 / 지난 배정 제거 기록 (추가 전용)

-- 일괄 정리를 언제 누가 얼마나 했는지
create table if not exists public.feedback_cleanup_log (
  id            uuid primary key default gen_random_uuid(),
  cutoff        timestamptz not null,
  wrong_closed  integer not null default 0,
  writing_closed  integer not null default 0,
  speaking_closed integer not null default 0,
  closed_by     uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);

-- 쓰기·말하기 리뷰를 "정리됨"으로 닫은 항목 (결과 자체는 그대로 둔다)
create table if not exists public.feedback_dismissals (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('writing', 'speaking')),
  item_id      uuid not null,
  dismissed_by uuid references auth.users(id) on delete set null,
  dismissed_at timestamptz not null default now(),
  unique (kind, item_id)
);

-- 학생 계정에서 배정을 제거한 기록. rows 에 제거 전 내용을 그대로 보관해 다시 만들 수 있다.
create table if not exists public.assignment_removal_log (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null,
  kind        text not null,
  rows        jsonb not null,
  reason      text,
  removed_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists idx_assignment_removal_log_student
  on public.assignment_removal_log (student_id, created_at desc);

alter table public.feedback_cleanup_log enable row level security;
alter table public.feedback_dismissals enable row level security;
alter table public.assignment_removal_log enable row level security;
grant all on public.feedback_cleanup_log to service_role;
grant all on public.feedback_dismissals to service_role;
grant all on public.assignment_removal_log to service_role;
