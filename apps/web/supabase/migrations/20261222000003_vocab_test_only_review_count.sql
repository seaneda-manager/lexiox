-- "시험만" 방식의 복습 분량(전날 틀린 단어 최대 개수). 비어 있으면 코드 기본값 20.
-- review_sessions: 복습에 모을 과거 시험 회차 수(비어 있으면 1 = 직전 시험만, 2~3 이면 최근 2~3회 오답).
-- review_count 0 이면 복습을 내지 않는다. 추가만 한다. 여러 번 실행해도 안전하다.

BEGIN;

ALTER TABLE public.vocab_test_configs
  ADD COLUMN IF NOT EXISTS review_count integer,
  ADD COLUMN IF NOT EXISTS review_sessions integer;

DO $$ BEGIN
  ALTER TABLE public.vocab_test_configs
    ADD CONSTRAINT vtc_review_count_chk CHECK (
      (review_count IS NULL OR review_count BETWEEN 0 AND 200)
      AND (review_sessions IS NULL OR review_sessions BETWEEN 1 AND 10)
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

COMMIT;
