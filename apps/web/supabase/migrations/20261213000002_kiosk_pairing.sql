-- 기기 연결(PIN)과 기기 인증(토큰). 원문은 저장하지 않고 해시만 저장한다.
ALTER TABLE public.kiosk_devices
  ADD COLUMN IF NOT EXISTS pairing_pin_hash       text,
  ADD COLUMN IF NOT EXISTS pairing_pin_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS device_token_hash      text;
