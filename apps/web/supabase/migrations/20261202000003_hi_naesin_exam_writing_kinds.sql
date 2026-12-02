-- 시험형 서답 종류 추가: rewrite(바꿔 쓴 문장 어구 배열), cond(제시어·단어 수 조건 요약 영작)
-- ⚠️ 수동 적용 필요 (Supabase SQL Editor). CHECK 제약만 넓히며 여러 번 실행해도 안전하다.

alter table public.hi_naesin_writing_targets
  drop constraint if exists hi_naesin_writing_targets_kind_check;

alter table public.hi_naesin_writing_targets
  add constraint hi_naesin_writing_targets_kind_check
  check (kind in ('original', 'summary', 'rewrite', 'cond'));
