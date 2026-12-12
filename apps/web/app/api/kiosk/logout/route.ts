import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

interface LogoutRequest {
  device_id_unique: string;
  device_type: 'windows' | 'android';
  exit_method?: 'timeout' | 'password' | 'manual' | 'admin';
  session_duration_seconds?: number;
}

export async function POST(request: NextRequest) {
  try {
    const body: LogoutRequest = await request.json();
    const { device_id_unique, device_type, exit_method = 'manual', session_duration_seconds } = body;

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

    // 가장 최근의 로그인 기록 찾기
    const { data: latestLog } = await supabase
      .from('kiosk_access_logs')
      .select('id')
      .eq('kiosk_device_id', device.id)
      .is('logout_time', null)
      .order('login_time', { ascending: false })
      .limit(1)
      .single();

    if (latestLog) {
      // 로그아웃 시간 및 세션 정보 업데이트
      await supabase
        .from('kiosk_access_logs')
        .update({
          logout_time: new Date().toISOString(),
          exit_method,
          session_duration_seconds,
        })
        .eq('id', latestLog.id);
    }

    return NextResponse.json(
      {
        status: 'success',
        message: '로그아웃되었습니다',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/kiosk/logout error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
