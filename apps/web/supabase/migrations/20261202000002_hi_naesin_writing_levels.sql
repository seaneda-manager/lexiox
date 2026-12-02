-- 서술형 영작 난이도(하/중/상) 기록
-- ⚠️ 수동 적용 필요 (Supabase SQL Editor). 컬럼 추가만 하며 여러 번 실행해도 안전하다.

alter table public.hi_naesin_writing_attempts
  add column if not exists composition_level text check (composition_level in ('easy', 'mid', 'hard')),
  add column if not exists passed_level      text check (passed_level in ('easy', 'mid', 'hard'));
