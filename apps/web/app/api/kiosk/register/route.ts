import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { deviceSettings, sha256 } from '@/lib/kiosk/device';
import { getServiceSupabase } from '@/lib/supabase/service';

export async function POST(request: NextRequest) {
  const { pin_code, device_type } = await request.json().catch(() => ({}));
  if (typeof pin_code !== 'string' || !/^\d{8}$/.test(pin_code) || !['windows', 'android'].includes(device_type)) {
    return NextResponse.json({ error: 'PIN 8자리를 입력하세요' }, { status: 400 });
  }

  const token = randomBytes(32).toString('hex');
  // 조건부 update 한 번으로 처리해 PIN 은 한 번만 쓸 수 있다.
  const { data: device, error } = await getServiceSupabase()
    .from('kiosk_devices')
    .update({
      device_token_hash: sha256(token),
      pairing_pin_hash: null,
      pairing_pin_expires_at: null,
      last_sync: new Date().toISOString(),
    })
    .eq('pairing_pin_hash', sha256(pin_code))
    .gt('pairing_pin_expires_at', new Date().toISOString())
    .eq('device_type', device_type)
    .eq('is_active', true)
    .select('device_name, auto_logout_minutes, kiosk_password_hash, kiosk_password_salt')
    .maybeSingle();

  if (error) {
    console.error('POST /api/kiosk/register error:', error);
    return NextResponse.json({ error: '서버 오류' }, { status: 500 });
  }
  if (!device) {
    return NextResponse.json({ error: 'PIN이 틀렸거나 만료되었습니다' }, { status: 404 });
  }

  return NextResponse.json({ token, ...deviceSettings(device) }, { status: 201 });
}
