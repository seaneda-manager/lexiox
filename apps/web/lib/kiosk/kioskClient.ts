import { createHash } from 'crypto';

interface KioskConfig {
  serverUrl: string; // http://localhost:3000
  deviceIdUnique: string; // 기기 고유 ID
  deviceType: 'windows' | 'android';
}

interface SyncData {
  device_id: string;
  password_hash: string;
  password_salt: string;
  auto_logout_minutes: number;
  password_mode: 'universal' | 'individual';
}

/**
 * Kiosk 클라이언트
 * 기기(Windows/Android)에서 렉시옥스 연결
 */
export class KioskClient {
  private config: KioskConfig;
  private syncData: SyncData | null = null;
  private syncTimer: NodeJS.Timeout | null = null;
  private sessionStartTime: number = 0;

  constructor(config: KioskConfig) {
    this.config = config;
  }

  /**
   * 기기 등록 (초기 설정)
   */
  async register(pinCode: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${this.config.serverUrl}/api/kiosk/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id_unique: this.config.deviceIdUnique,
          device_type: this.config.deviceType,
          pin_code: pinCode,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return { success: false, message: data.error || '등록 실패' };
      }

      return { success: true, message: '기기가 등록되었습니다' };
    } catch (error) {
      console.error('Registration failed:', error);
      return { success: false, message: '네트워크 오류' };
    }
  }

  /**
   * 비밀번호 & 설정 동기화 (매 60초)
   */
  async sync(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.serverUrl}/api/kiosk/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id_unique: this.config.deviceIdUnique,
          device_type: this.config.deviceType,
        }),
      });

      if (!response.ok) {
        console.error('Sync failed:', response.status);
        return false;
      }

      const data = await response.json();
      this.syncData = {
        device_id: data.device_id,
        password_hash: data.password_hash,
        password_salt: data.password_salt,
        auto_logout_minutes: data.auto_logout_minutes,
        password_mode: data.password_mode,
      };

      return true;
    } catch (error) {
      console.error('Sync error:', error);
      return false;
    }
  }

  /**
   * 자동 동기화 시작 (매 60초)
   */
  startAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }

    // 초기 동기화
    this.sync();

    // 매 60초마다 동기화
    this.syncTimer = setInterval(() => {
      this.sync();
    }, 60000);
  }

  /**
   * 자동 동기화 중지
   */
  stopAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * 로그인 (렉시옥스 세션 시작)
   */
  async login(studentId?: string): Promise<{ success: boolean; sessionId?: string }> {
    try {
      const response = await fetch(`${this.config.serverUrl}/api/kiosk/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id_unique: this.config.deviceIdUnique,
          device_type: this.config.deviceType,
          student_id: studentId,
        }),
      });

      if (!response.ok) {
        return { success: false };
      }

      const data = await response.json();
      this.sessionStartTime = Date.now();

      return { success: true, sessionId: data.session_id };
    } catch (error) {
      console.error('Login failed:', error);
      return { success: false };
    }
  }

  /**
   * 로그아웃 (세션 종료)
   */
  async logout(exitMethod: 'timeout' | 'password' | 'manual' = 'manual'): Promise<boolean> {
    try {
      const sessionDuration = this.sessionStartTime
        ? Math.floor((Date.now() - this.sessionStartTime) / 1000)
        : 0;

      const response = await fetch(`${this.config.serverUrl}/api/kiosk/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id_unique: this.config.deviceIdUnique,
          device_type: this.config.deviceType,
          exit_method: exitMethod,
          session_duration_seconds: sessionDuration,
        }),
      });

      this.sessionStartTime = 0;
      return response.ok;
    } catch (error) {
      console.error('Logout failed:', error);
      return false;
    }
  }

  /**
   * 비밀번호 검증 (로컬에서)
   */
  verifyPassword(userInput: string): boolean {
    if (!this.syncData) {
      return false;
    }

    const inputHash = createHash('sha256')
      .update(userInput + this.syncData.password_salt)
      .digest('hex');

    return inputHash === this.syncData.password_hash;
  }

  /**
   * 자동 로그아웃 시간 (분)
   */
  getAutoLogoutMinutes(): number {
    return this.syncData?.auto_logout_minutes || 30;
  }

  /**
   * 비밀번호 모드
   */
  getPasswordMode(): 'universal' | 'individual' {
    return this.syncData?.password_mode || 'universal';
  }

  /**
   * 동기화 데이터 가져오기
   */
  getSyncData(): SyncData | null {
    return this.syncData;
  }
}
