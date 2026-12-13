import { NextRequest, NextResponse } from 'next/server';
import { deviceSettings, requireKioskDevice } from '@/lib/kiosk/device';

export async function POST(request: NextRequest) {
  const { supabase, device, denied } = await requireKioskDevice(request);
  if (denied) return denied;
  if (!device.is_active) {
    return NextResponse.json({ error: '비활성화된 기기입니다' }, { status: 403 });
  }

  await supabase.from('kiosk_devices').update({ last_sync: new Date().toISOString() }).eq('id', device.id);
  return NextResponse.json(deviceSettings(device));
}
