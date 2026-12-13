import { NextRequest, NextResponse } from 'next/server';
import { requireKioskDevice } from '@/lib/kiosk/device';

export async function POST(request: NextRequest) {
  const { supabase, device, denied } = await requireKioskDevice(request);
  if (denied) return denied;

  const { data: log } = await supabase
    .from('kiosk_access_logs')
    .select('id, login_time')
    .eq('kiosk_device_id', device.id)
    .is('logout_time', null)
    .order('login_time', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (log) {
    // login_time 은 시간대 없는 UTC 값이다.
    const startedAt = new Date(`${log.login_time}Z`).getTime();
    await supabase
      .from('kiosk_access_logs')
      .update({
        logout_time: new Date().toISOString(),
        exit_method: 'password',
        session_duration_seconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      })
      .eq('id', log.id);
  }
  return NextResponse.json({ status: 'success' });
}
