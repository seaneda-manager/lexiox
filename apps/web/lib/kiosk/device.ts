import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase/service';

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

// 기기에는 로그인 세션이 없으므로 토큰을 확인한 뒤 service role 로 처리한다.
// 401 을 받은 앱은 연결을 해제하므로, DB 오류는 반드시 401 이 아닌 500 이어야 한다.
export async function requireKioskDevice(request: NextRequest) {
  const supabase = getServiceSupabase();
  const unauthorized = { supabase, device: null, denied: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };

  const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) return unauthorized;

  const { data: device, error } = await supabase
    .from('kiosk_devices')
    .select('id, device_name, is_active, auto_logout_minutes, kiosk_password_hash, kiosk_password_salt')
    .eq('device_token_hash', sha256(token))
    .maybeSingle();

  if (error) {
    console.error('Kiosk device lookup error:', error);
    return { supabase, device: null, denied: NextResponse.json({ error: 'Lookup failed' }, { status: 500 }) };
  }
  if (!device) return unauthorized;

  return { supabase, device, denied: null };
}

export function deviceSettings(device: {
  device_name: string;
  auto_logout_minutes: number;
  kiosk_password_hash: string;
  kiosk_password_salt: string;
}) {
  return {
    device_name: device.device_name,
    auto_logout_minutes: device.auto_logout_minutes,
    password_hash: device.kiosk_password_hash,
    password_salt: device.kiosk_password_salt,
  };
}
