import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

interface LoginRequest {
  device_id_unique: string;
  device_type: 'windows' | 'android';
  student_id?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: LoginRequest = await request.json();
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
    const { data: device } = await supabase
      .from('kiosk_devices')
      .select('id')
      .eq('device_id_unique', device_id_unique)
      .eq('device_type', device_type)
      .single();

    if (!device) {
      return NextResponse.json({ error: '기기를 찾을 수 없습니다' }, { status: 404 });
    }

    // 로그인 기록 (접속 시간)
    const { error: logError } = await supabase.from('kiosk_access_logs').insert({
      kiosk_device_id: device.id,
      student_id: body.student_id || null,
      login_time: new Date().toISOString(),
      exit_method: 'manual',
    });

    if (logError) {
      console.error('로그 기록 실패:', logError);
      // 로그 실패는 무시하고 진행
    }

    return NextResponse.json(
      {
        status: 'success',
        session_id: `${device.id}-${Date.now()}`,
        message: '로그인되었습니다',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/kiosk/login error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
