-- Hi-내신 서술형 예상 문장 + 학생 연습 기록
-- ⚠️ 수동 적용 필요 (Supabase SQL Editor). 추가만 하며 여러 번 실행해도 안전하다.

create table if not exists public.hi_naesin_writing_targets (
  id             uuid primary key default gen_random_uuid(),
  passage_id     uuid not null references public.hi_naesin_passages(id) on delete cascade,
  kind           text not null check (kind in ('original', 'summary')),  -- 원문 문장 / 요약 문장
  order_index    integer not null default 0,
  sentence_en    text not null,
  translation_ko text not null,
  tags           text[] not null default '{}'::text[],
  reason         text,
  payload        jsonb not null default '{}'::jsonb,  -- { parts:[{en,options[],correct}], bank:[정답 순서 어구] }
  is_published   boolean not null default false,
  created_at     timestamptz not null default now()
);

create index if not exists idx_hi_naesin_writing_targets_passage
  on public.hi_naesin_writing_targets (passage_id);

create table if not exists public.hi_naesin_writing_attempts (
  id                   uuid primary key default gen_random_uuid(),
  target_id            uuid not null references public.hi_naesin_writing_targets(id) on delete cascade,
  student_id           uuid not null references auth.users(id) on delete cascade,
  translation          text,
  translation_score    integer,
  translation_feedback text,
  part_answers         jsonb not null default '[]'::jsonb,  -- 부분별 첫 선택 (index | null)
  composition          text,
  composition_score    integer,
  composition_feedback text,
  completed_at         timestamptz,
  updated_at           timestamptz not null default now(),
  unique (target_id, student_id)
);

create index if not exists idx_hi_naesin_writing_attempts_student
  on public.hi_naesin_writing_attempts (student_id);

-- 정책을 만들지 않는다: 정답이 들어 있으므로 서버(service role)로만 읽고 쓴다.
alter table public.hi_naesin_writing_targets enable row level security;
alter table public.hi_naesin_writing_attempts enable row level security;
