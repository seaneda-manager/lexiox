import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomBytes } from 'crypto';
import {
  CreateKioskDeviceInput,
  KioskDevice,
} from '@/lib/types/kiosk';

function hashPassword(password: string, salt: string): string {
  return createHash('sha256').update(password + salt).digest('hex');
}

function generateSalt(): string {
  return randomBytes(16).toString('hex');
}

function generateDeviceId(): string {
  return randomBytes(8).toString('hex').toUpperCase();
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

    // 조직 ID 조회
    const { data: orgMember } = await supabase
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', user.id)
      .single();

    if (!orgMember) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 400 });
    }

    const body: CreateKioskDeviceInput = await request.json();

    // 비밀번호 해싱
    const salt = generateSalt();
    const passwordHash = hashPassword(body.kiosk_password, salt);
    const deviceId = generateDeviceId();

    // 기기 생성
    const { data: device, error } = await supabase
      .from('kiosk_devices')
      .insert({
        organization_id: orgMember.organization_id,
        device_name: body.device_name,
        device_type: body.device_type,
        device_id_unique: deviceId,
        kiosk_password_hash: passwordHash,
        kiosk_password_salt: salt,
        auto_logout_minutes: body.auto_logout_minutes || 30,
        password_mode: body.password_mode,
      })
      .select()
      .single();

    if (error) {
      console.error('Kiosk device creation error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        status: 'success',
        device,
        device_id: deviceId,
        message: '기기가 등록되었습니다.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/admin/kiosk/devices error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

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

    // 기기 목록 조회
    const { data: devices, error } = await supabase
      .from('kiosk_devices')
      .select('*')
      .eq('organization_id', orgMember.organization_id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Kiosk devices fetch error:', error);
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // 비밀번호 해시 필드 제거
    const sanitizedDevices = devices.map((device: any) => {
      const { kiosk_password_hash, kiosk_password_salt, ...rest } = device;
      return rest;
    });

    return NextResponse.json({ devices: sanitizedDevices }, { status: 200 });
  } catch (error) {
    console.error('GET /api/admin/kiosk/devices error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
