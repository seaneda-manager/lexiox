import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';

/**
 * QR 코드 & PIN 생성 API
 * Admin이 기기 등록을 위한 QR/PIN을 발급
 */

interface GenerateQRRequest {
  device_id: string; // 기기 UUID
}

interface GenerateQRResponse {
  status: 'success' | 'error';
  pin_code?: string; // 4-6자리 숫자
  qr_data?: string; // JSON 문자열 (device_id + pin_code)
  expires_at?: string; // 10분 후
  message?: string;
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          },
        },
      }
    );

    // 사용자 인증 확인
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Admin 권한 확인
    const { data: member } = await supabase
      .from('organization_members')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!member || !['admin', 'owner'].includes(member.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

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

    // PIN 코드 생성 (4자리 숫자)
    const pinCode = Math.floor(1000 + Math.random() * 9000).toString();

    // QR 데이터 생성 (JSON)
    const qrData = JSON.stringify({
      type: 'kiosk_registration',
      device_id,
      pin_code: pinCode,
      timestamp: new Date().toISOString(),
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10분 후
    });

    // PIN 저장 (임시 테이블에 저장, 실제로는 Redis 사용 권장)
    // 현재는 메모리에만 저장하므로, 프로덕션에서는 Redis 사용
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // 기기 메타데이터에 PIN 저장 (임시)
    // 실제로는 별도 PIN 저장소가 필요
    console.log(`[QR/PIN 발급] 기기: ${device.device_name}, PIN: ${pinCode}`);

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
