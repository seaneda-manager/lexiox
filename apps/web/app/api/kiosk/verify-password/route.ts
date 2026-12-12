import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';

interface VerifyPasswordRequest {
  password_hash: string;
  password_salt: string;
  user_input: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: VerifyPasswordRequest = await request.json();
    const { password_hash, password_salt, user_input } = body;

    if (!password_hash || !password_salt || !user_input) {
      return NextResponse.json({ error: '필수 정보 누락' }, { status: 400 });
    }

    // 사용자 입력 비밀번호를 같은 방식으로 해싱
    const inputHash = createHash('sha256')
      .update(user_input + password_salt)
      .digest('hex');

    // 저장된 해시와 비교
    const isValid = inputHash === password_hash;

    return NextResponse.json(
      {
        status: 'success',
        valid: isValid,
        message: isValid ? '비밀번호가 맞습니다' : '비밀번호가 틀렸습니다',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/kiosk/verify-password error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
