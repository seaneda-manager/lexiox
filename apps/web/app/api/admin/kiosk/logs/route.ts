import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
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

    // 조직 ID 조회
    const { data: orgMember } = await supabase
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id)
      .single();

    if (!orgMember) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 400 });
    }

    // 쿼리 파라미터
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('device_id');
    const days = parseInt(searchParams.get('days') || '30');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = (page - 1) * limit;

    // 기본 쿼리
    let query = supabase
      .from('kiosk_access_logs')
      .select(
        `
        id,
        kiosk_device_id,
        student_id,
        login_time,
        logout_time,
        exit_method,
        session_duration_seconds,
        created_at,
        kiosk_devices!inner(device_name, device_type, organization_id)
      `,
        { count: 'exact' }
      )
      .eq('kiosk_devices.organization_id', orgMember.organization_id);

    if (deviceId) {
      query = query.eq('kiosk_device_id', deviceId);
    }

    // 최근 N일
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - days);
    query = query.gte('login_time', daysAgo.toISOString());

    // 정렬 및 페이징
    const { data: logs, error, count } = await query
      .order('login_time', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Kiosk logs fetch error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        logs,
        pagination: {
          total: count || 0,
          page,
          limit,
          pages: Math.ceil((count || 0) / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/admin/kiosk/logs error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
