-- 리스닝 랩 음성 클립(대화 합성 결과) 저장
--   유닛 콘텐츠는 코드에 있고, 합성한 mp3 의 공개 URL 만 여기에 둔다.
--   script_hash 가 코드의 스크립트와 다르면 낡은 음성이므로 쓰지 않는다(다시 생성 필요).
-- 생성: npx tsx scripts/listening-lab/generate-audio.ts <unitKey> --run
-- 추가만 한다. 여러 번 실행해도 안전하다. 수동 적용 필요(Supabase SQL editor).

BEGIN;

CREATE TABLE IF NOT EXISTS public.listening_lab_clips (
  unit_key    text NOT NULL,
  clip_id     text NOT NULL,          -- 유닛 안의 문항 id (d1, p1, q1 …)
  script_hash text NOT NULL,
  url         text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (unit_key, clip_id)
);

ALTER TABLE public.listening_lab_clips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "llc_read" ON public.listening_lab_clips;
CREATE POLICY "llc_read" ON public.listening_lab_clips
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "llc_staff_write" ON public.listening_lab_clips;
CREATE POLICY "llc_staff_write" ON public.listening_lab_clips
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

COMMIT;
