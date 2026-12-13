import { NextRequest, NextResponse } from 'next/server';
import { requireKioskDevice } from '@/lib/kiosk/device';

export async function POST(request: NextRequest) {
  const { supabase, device, denied } = await requireKioskDevice(request);
  if (denied) return denied;

  const { error } = await supabase.from('kiosk_access_logs').insert({ kiosk_device_id: device.id });
  if (error) {
    console.error('POST /api/kiosk/login error:', error);
    return NextResponse.json({ error: '기록 실패' }, { status: 500 });
  }
  return NextResponse.json({ status: 'success' });
}
