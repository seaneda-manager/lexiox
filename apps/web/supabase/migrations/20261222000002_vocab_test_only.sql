-- 단어 "시험만" 방식 (고등 등): 학습(깜지 등) 없이 단어책 Day 시험만 본다.
--   test_only      : true 면 학습 확인을 면제하고, 뜻 시험 + 스펠링 시험 + 전날 오답 복습으로 시험을 구성한다.
--   meaning_count  : 뜻 시험 단어 수 (비어 있으면 기본 50)
--   spelling_count : 스펠링 시험 단어 수 (비어 있으면 기본 25)
-- 학생 > 반 > 전역 순으로 덮는다(test_only 는 하나라도 true 면 적용).
-- 추가만 한다. 여러 번 실행해도 안전하다.

BEGIN;

ALTER TABLE public.vocab_test_configs
  ADD COLUMN IF NOT EXISTS test_only boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS meaning_count integer,
  ADD COLUMN IF NOT EXISTS spelling_count integer;

DO $$ BEGIN
  ALTER TABLE public.vocab_test_configs
    ADD CONSTRAINT vtc_test_only_counts_chk CHECK (
      (meaning_count IS NULL OR meaning_count BETWEEN 1 AND 300)
      AND (spelling_count IS NULL OR spelling_count BETWEEN 1 AND 300)
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

COMMIT;
