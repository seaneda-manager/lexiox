-- 학교별 내신 모의고사 형식 (문항 유형·수·배점)
-- ⚠️ 수동 적용 필요 (Supabase SQL Editor). 추가만 하며 여러 번 실행해도 안전하다.
-- 화면(/admin/hi-naesin/exam-formats)은 서버에서 service role 로 읽고 쓴다. 그래서 RLS 를 켜고 정책은 두지 않는다.
-- 이 테이블이 없어도 모의고사 출제 화면은 코드에 들어 있는 기본 형식(신송고 1학년)으로 동작한다.

create table if not exists public.hi_exam_formats (
  id           uuid primary key default gen_random_uuid(),
  school_name  text not null,               -- 지문의 school_name 과 같은 글자 (예: 신송고등학교)
  grade        text not null default '',    -- H1 / H2 / H3 (비우면 학년 무관)
  name         text not null,               -- 예: 2학기 중간 (2026-09 기출 기준)
  -- [{ "kind": "title", "count": 2, "points": 3.1 }, ...]  kind 는 lib/hi-naesin/mockExam/catalog.ts
  rows         jsonb not null default '[]'::jsonb,
  one_passage_per_question boolean not null default true,  -- 지문 하나에 한 문항만 (신송고 기출 방식)
  note         text,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists idx_hi_exam_formats_school on public.hi_exam_formats (school_name, grade);

alter table public.hi_exam_formats enable row level security;

-- 신송고 1학년 (2026-09-29 2학기 중간 기출: 선다 25문항 82점 + 서답 4문항 18점)
insert into public.hi_exam_formats (school_name, grade, name, rows, one_passage_per_question, note)
select '신송고등학교', 'H1', '2학기 중간 (2026-09 기출 기준)',
  '[
    {"kind":"title","count":1,"points":3.0},
    {"kind":"title","count":1,"points":3.1},
    {"kind":"topic","count":2,"points":3.2},
    {"kind":"negative_fact","count":1,"points":3.3},
    {"kind":"negative_fact","count":1,"points":3.0},
    {"kind":"grammar","count":2,"points":3.5},
    {"kind":"blank","count":4,"points":3.4},
    {"kind":"vocab","count":2,"points":3.3},
    {"kind":"ordering","count":3,"points":3.3},
    {"kind":"idiom","count":1,"points":3.1},
    {"kind":"irrelevant","count":2,"points":3.1},
    {"kind":"fact","count":1,"points":3.2},
    {"kind":"insertion","count":2,"points":3.3},
    {"kind":"summary","count":2,"points":3.5},
    {"kind":"first_letter","count":1,"points":3},
    {"kind":"rewrite","count":1,"points":4},
    {"kind":"cond1","count":1,"points":5},
    {"kind":"cond2","count":1,"points":6}
  ]'::jsonb,
  true,
  '기출 분석: docs/exam-analysis/SINSONG_H1_2026_2MID.md'
where not exists (
  select 1 from public.hi_exam_formats where school_name = '신송고등학교' and grade = 'H1'
);
