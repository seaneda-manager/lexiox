import { contextBridge, ipcRenderer } from 'electron';
import axios from 'axios';
import { createHash } from 'crypto';

/**
 * Preload 스크립트
 * 보안을 위해 메인 프로세스와 렌더러 프로세스 사이의 통신을 제한
 */

interface KioskAPI {
  // IPC 리스너
  onAutoLogout: (callback: () => void) => void;
  onShowPasswordPrompt: (callback: () => void) => void;
  onHidePasswordPrompt: (callback: () => void) => void;

  // API 호출
  register: (pinCode: string) => Promise<{ success: boolean; message: string }>;
  sync: () => Promise<SyncData | null>;
  login: (studentId?: string) => Promise<{ success: boolean; sessionId?: string }>;
  logout: (exitMethod: string) => Promise<boolean>;
  verifyPassword: (hash: string, salt: string, input: string) => boolean;

  // 기기 정보
  getDeviceInfo: () => { deviceId: string; deviceType: string };
}

interface SyncData {
  device_id: string;
  password_hash: string;
  password_salt: string;
  auto_logout_minutes: number;
  password_mode: 'universal' | 'individual';
}

const SERVER_URL = process.env.REACT_APP_SERVER_URL || 'http://localhost:3000';
const DEVICE_ID = process.env.REACT_APP_DEVICE_ID || 'WINDOWS-001';
const DEVICE_TYPE = 'windows';

const kioskAPI: KioskAPI = {
  // IPC 리스너
  onAutoLogout: (callback) => {
    ipcRenderer.on('kiosk:auto-logout', callback);
  },

  onShowPasswordPrompt: (callback) => {
    ipcRenderer.on('kiosk:show-password-prompt', callback);
  },

  onHidePasswordPrompt: (callback) => {
    ipcRenderer.on('kiosk:hide-password-prompt', callback);
  },

  // API: 기기 등록
  register: async (pinCode: string) => {
    try {
      const response = await axios.post(`${SERVER_URL}/api/kiosk/register`, {
        device_id_unique: DEVICE_ID,
        device_type: DEVICE_TYPE,
        pin_code: pinCode,
      });
      return { success: true, message: response.data.message };
    } catch (error: any) {
      return { success: false, message: error.response?.data?.error || '등록 실패' };
    }
  },

  // API: 비밀번호 동기화
  sync: async () => {
    try {
      const response = await axios.post(`${SERVER_URL}/api/kiosk/sync`, {
        device_id_unique: DEVICE_ID,
        device_type: DEVICE_TYPE,
      });

      if (response.status === 200) {
        return {
          device_id: response.data.device_id,
          password_hash: response.data.password_hash,
          password_salt: response.data.password_salt,
          auto_logout_minutes: response.data.auto_logout_minutes,
          password_mode: response.data.password_mode,
        };
      }
      return null;
    } catch (error) {
      console.error('Sync failed:', error);
      return null;
    }
  },

  // API: 로그인
  login: async (studentId?: string) => {
    try {
      const response = await axios.post(`${SERVER_URL}/api/kiosk/login`, {
        device_id_unique: DEVICE_ID,
        device_type: DEVICE_TYPE,
        student_id: studentId,
      });
      return { success: true, sessionId: response.data.session_id };
    } catch (error) {
      return { success: false };
    }
  },

  // API: 로그아웃
  logout: async (exitMethod: string) => {
    try {
      const response = await axios.post(`${SERVER_URL}/api/kiosk/logout`, {
        device_id_unique: DEVICE_ID,
        device_type: DEVICE_TYPE,
        exit_method: exitMethod,
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  },

  // 로컬: 비밀번호 검증
  verifyPassword: (hash: string, salt: string, input: string) => {
    const inputHash = createHash('sha256')
      .update(input + salt)
      .digest('hex');
    return inputHash === hash;
  },

  // 기기 정보
  getDeviceInfo: () => ({
    deviceId: DEVICE_ID,
    deviceType: DEVICE_TYPE,
  }),
};

// Context Bridge를 통해 API 노출
contextBridge.exposeInMainWorld('kioskAPI', kioskAPI);
