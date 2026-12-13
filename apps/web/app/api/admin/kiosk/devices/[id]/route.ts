import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomBytes } from 'crypto';
import { UpdateKioskDeviceInput } from '@/lib/types/kiosk';

function hashPassword(password: string, salt: string): string {
  return createHash('sha256').update(password + salt).digest('hex');
}

function generateSalt(): string {
  return randomBytes(16).toString('hex');
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    // 기기 소유권 확인
    const { data: device } = await supabase
      .from('kiosk_devices')
      .select('organization_id')
      .eq('id', id)
      .single();

    if (!device) {
      return NextResponse.json({ error: 'Device not found' }, { status: 404 });
    }

    const { data: member } = await supabase
      .from('organization_members')
      .select('role')
      .eq('user_id', user.id)
      .eq('organization_id', device.organization_id)
      .single();

    if (!member || !['admin', 'owner'].includes(member.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body: UpdateKioskDeviceInput = await request.json();
    const updateData: any = {};

    if (body.device_name) updateData.device_name = body.device_name;
    if (body.is_active !== undefined) updateData.is_active = body.is_active;
    if (body.auto_logout_minutes !== undefined)
      updateData.auto_logout_minutes = body.auto_logout_minutes;
    if (body.password_mode) updateData.password_mode = body.password_mode;

    // 비밀번호 변경
    if (body.kiosk_password) {
      const salt = generateSalt();
      updateData.kiosk_password_hash = hashPassword(body.kiosk_password, salt);
      updateData.kiosk_password_salt = salt;
    }

    updateData.updated_at = new Date().toISOString();

    const { data: updated, error } = await supabase
      .from('kiosk_devices')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Kiosk device update error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // 비밀번호 해시 필드 제거
    const { kiosk_password_hash, kiosk_password_salt, ...sanitized } = updated;

    return NextResponse.json(
      { status: 'success', device: sanitized, message: '기기 설정이 업데이트되었습니다.' },
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/admin/kiosk/devices/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    // 기기 소유권 확인
    const { data: device } = await supabase
      .from('kiosk_devices')
      .select('organization_id')
      .eq('id', id)
      .single();

    if (!device) {
      return NextResponse.json({ error: 'Device not found' }, { status: 404 });
    }

    const { data: member } = await supabase
      .from('organization_members')
      .select('role')
      .eq('user_id', user.id)
      .eq('organization_id', device.organization_id)
      .single();

    if (!member || !['admin', 'owner'].includes(member.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 기기 삭제
    const { error } = await supabase.from('kiosk_devices').delete().eq('id', id);

    if (error) {
      console.error('Kiosk device deletion error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { status: 'success', message: '기기가 삭제되었습니다.' },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/admin/kiosk/devices/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
