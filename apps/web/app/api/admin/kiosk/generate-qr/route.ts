import { NextRequest, NextResponse } from 'next/server';
import { requireKioskAdmin } from '@/lib/kiosk/requireKioskAdmin';
import { randomInt } from 'crypto';
import { sha256 } from '@/lib/kiosk/device';

/**
 * QR 코드 & PIN 생성 API
 * Admin이 기기 등록을 위한 QR/PIN을 발급
 */

interface GenerateQRRequest {
  device_id: string; // 기기 UUID
}

interface GenerateQRResponse {
  status: 'success' | 'error';
  pin_code?: string; // 8자리 숫자
  qr_data?: string; // JSON 문자열 (device_id + pin_code)
  expires_at?: string; // 10분 후
  message?: string;
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, denied } = await requireKioskAdmin();
    if (denied) return denied;

    const body: GenerateQRRequest = await request.json();
    const { device_id } = body;

    if (!device_id) {
      return NextResponse.json({ error: '기기 ID 필요' }, { status: 400 });
    }

    // 기기 존재 확인
    const { data: device } = await supabase
      .from('kiosk_devices')
      .select('id, device_name')
      .eq('id', device_id)
      .single();

    if (!device) {
      return NextResponse.json({ error: '기기를 찾을 수 없습니다' }, { status: 404 });
    }

    // PIN 은 해시만 저장한다. 10분 동안 한 번만 쓸 수 있다.
    const pinCode = randomInt(10_000_000, 100_000_000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const { error: pinError } = await supabase
      .from('kiosk_devices')
      .update({ pairing_pin_hash: sha256(pinCode), pairing_pin_expires_at: expiresAt.toISOString() })
      .eq('id', device_id);
    if (pinError) {
      console.error('Kiosk PIN save error:', pinError);
      return NextResponse.json({ error: pinError.message }, { status: 500 });
    }

    const qrData = JSON.stringify({ type: 'kiosk_registration', device_id, pin_code: pinCode });

    const response: GenerateQRResponse = {
      status: 'success',
      pin_code: pinCode,
      qr_data: qrData,
      expires_at: expiresAt.toISOString(),
      message: `PIN: ${pinCode} (10분 유효)`,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/admin/kiosk/generate-qr error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
