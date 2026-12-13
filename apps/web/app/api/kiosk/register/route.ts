import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { device_id_unique, device_type, pin_code } = body;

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

    // 기기가 이미 등록되어 있는지 확인
    const { data: existing } = await supabase
      .from('kiosk_devices')
      .select('id, organization_id')
      .eq('device_id_unique', device_id_unique)
      .single();

    if (existing) {
      return NextResponse.json(
        {
          status: 'already_registered',
          device_id: existing.id,
          organization_id: existing.organization_id,
          message: '이미 등록된 기기입니다.',
        },
        { status: 200 }
      );
    }

    // PIN 코드가 유효한지 확인
    // (실제로는 Admin이 발급한 임시 PIN을 검증해야 함)
    // 여기서는 단순 예시 - 실제 구현 필요

    return NextResponse.json(
      {
        status: 'success',
        message: '기기가 등록되었습니다.',
        device_id: device_id_unique,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/kiosk/register error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
