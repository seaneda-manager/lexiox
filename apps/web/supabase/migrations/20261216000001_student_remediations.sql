-- 약점 보완 배정 (drill → 2일 뒤 확인 시험)
create table if not exists public.student_remediations (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references auth.users(id) on delete cascade,
  assigned_by    uuid references auth.users(id) on delete set null,
  card_key       text not null,
  title          text not null,
  cause          text not null,
  status         text not null default 'practice'
    check (status in ('practice', 'test', 'resolved', 'failed')),
  practice_ids   uuid[] not null default '{}',
  test_ids       uuid[] not null default '{}',
  practice_score integer,
  test_score     integer,
  test_open_at   timestamptz,
  created_at     timestamptz not null default now()
);

create index if not exists student_remediations_student_idx
  on public.student_remediations (student_id, created_at desc);

-- 서버(service role)에서만 읽고 쓴다. 정답·점수 조작을 막기 위해 학생용 정책을 두지 않는다.
alter table public.student_remediations enable row level security;
grant all on public.student_remediations to service_role;
