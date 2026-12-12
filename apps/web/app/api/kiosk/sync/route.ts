import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

interface SyncRequest {
  device_id_unique: string;
  device_type: 'windows' | 'android';
  last_sync?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: SyncRequest = await request.json();
    const { device_id_unique, device_type } = body;

    if (!device_id_unique || !device_type) {
      return NextResponse.json({ error: '필수 정보 누락' }, { status: 400 });
    }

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

    // 기기 정보 조회
    const { data: device, error } = await supabase
      .from('kiosk_devices')
      .select('*')
      .eq('device_id_unique', device_id_unique)
      .eq('device_type', device_type)
      .single();

    if (error || !device) {
      return NextResponse.json(
        { error: '기기를 찾을 수 없습니다' },
        { status: 404 }
      );
    }

    if (!device.is_active) {
      return NextResponse.json(
        { error: '비활성화된 기기입니다', status: 'inactive' },
        { status: 403 }
      );
    }

    // 비밀번호 해시/솔트 반환
    // 기기는 로컬에서 사용자 입력 비밀번호를 해싱해서 비교
    return NextResponse.json(
      {
        status: 'success',
        device_id: device.id,
        organization_id: device.organization_id,
        password_hash: device.kiosk_password_hash,
        password_salt: device.kiosk_password_salt,
        auto_logout_minutes: device.auto_logout_minutes,
        password_mode: device.password_mode,
        last_sync: new Date().toISOString(),
        next_sync_in_seconds: 60, // 60초 후 다시 동기화
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/kiosk/sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
