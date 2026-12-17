-- 학생별 정규 수업 시간 + 1:1 세션 로그 (추가 전용 마이그레이션)

-- 학생이 매주 오는 수업 요일·시간 (첫 장의 '수업 시간별 학생 리스트'가 사용)
create table if not exists public.student_class_times (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.academy_students(id) on delete cascade,
  weekday     int  not null check (weekday between 0 and 6), -- 0=일 .. 6=토
  start_time  time not null,
  end_time    time not null,
  created_at  timestamptz not null default now(),
  check (end_time > start_time),
  unique (student_id, weekday, start_time)
);
create index if not exists idx_student_class_times_weekday
  on public.student_class_times (weekday, start_time);

-- 그날 1:1 수업을 한 학생의 로그.
-- items: [{ title, corrected: 'yes'|'partial'|'no', actions: text[], note }]
create table if not exists public.student_one_on_one_logs (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references auth.users(id) on delete cascade,
  log_date    date not null,
  teacher_id  uuid references auth.users(id) on delete set null,
  items       jsonb not null default '[]'::jsonb,
  memo        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (student_id, log_date)
);
create index if not exists idx_one_on_one_logs_date
  on public.student_one_on_one_logs (log_date desc);

-- 서버(service role)에서만 읽고 쓴다.
alter table public.student_class_times enable row level security;
alter table public.student_one_on_one_logs enable row level security;
grant all on public.student_class_times to service_role;
grant all on public.student_one_on_one_logs to service_role;
