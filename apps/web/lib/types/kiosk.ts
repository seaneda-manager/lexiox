export type KioskDeviceType = 'windows' | 'android';
export type KioskPasswordMode = 'universal' | 'individual';
export type KioskExitMethod = 'timeout' | 'password' | 'manual' | 'admin';

export interface KioskDevice {
  id: string;
  organization_id: string;
  device_name: string;
  device_type: KioskDeviceType;
  device_id_unique?: string;
  is_active: boolean;
  auto_logout_minutes: number;
  password_mode: KioskPasswordMode;
  created_at: string;
  updated_at: string;
  last_sync?: string;
}

export interface KioskAccessLog {
  id: string;
  kiosk_device_id: string;
  student_id?: string;
  login_time: string;
  logout_time?: string;
  exit_method: KioskExitMethod;
  session_duration_seconds?: number;
  created_at: string;
}

export interface CreateKioskDeviceInput {
  device_name: string;
  device_type: KioskDeviceType;
  kiosk_password: string;
  auto_logout_minutes?: number;
  password_mode: KioskPasswordMode;
}

export interface UpdateKioskDeviceInput {
  device_name?: string;
  is_active?: boolean;
  auto_logout_minutes?: number;
  password_mode?: KioskPasswordMode;
  kiosk_password?: string;
}

export interface KioskRegistrationResponse {
  device_id: string;
  device_name: string;
  registered_at: string;
  sync_key: string;
}

export interface KioskSyncRequest {
  device_id_unique: string;
  sync_key: string;
  device_type: KioskDeviceType;
}

export interface KioskSyncResponse {
  status: 'success' | 'error';
  password_hash?: string;
  password_salt?: string;
  auto_logout_minutes: number;
  last_sync: string;
  next_sync_in_seconds: number;
}

export interface KioskPasswordVerifyRequest {
  device_id: string;
  password: string;
}

export interface KioskPasswordVerifyResponse {
  valid: boolean;
  message?: string;
}
