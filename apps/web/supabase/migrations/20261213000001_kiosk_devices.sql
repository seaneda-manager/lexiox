-- Kiosk 기기 등록 및 관리 테이블
CREATE TABLE kiosk_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  device_name VARCHAR NOT NULL,
  device_type VARCHAR NOT NULL CHECK (device_type IN ('windows', 'android')),
  device_id_unique VARCHAR UNIQUE,
  kiosk_password_hash VARCHAR,
  kiosk_password_salt VARCHAR,
  is_active BOOLEAN DEFAULT true,
  auto_logout_minutes INT DEFAULT 30,
  password_mode VARCHAR DEFAULT 'universal' CHECK (password_mode IN ('universal', 'individual')),
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now(),
  last_sync TIMESTAMP
);

CREATE TABLE kiosk_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kiosk_device_id UUID NOT NULL REFERENCES kiosk_devices(id) ON DELETE CASCADE,
  student_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  login_time TIMESTAMP NOT NULL DEFAULT now(),
  logout_time TIMESTAMP,
  exit_method VARCHAR CHECK (exit_method IN ('timeout', 'password', 'manual', 'admin')) DEFAULT 'manual',
  session_duration_seconds INT,
  created_at TIMESTAMP DEFAULT now()
);

-- 인덱스
CREATE INDEX idx_kiosk_devices_org ON kiosk_devices(organization_id);
CREATE INDEX idx_kiosk_devices_active ON kiosk_devices(organization_id, is_active);
CREATE INDEX idx_kiosk_access_logs_device ON kiosk_access_logs(kiosk_device_id);
CREATE INDEX idx_kiosk_access_logs_student ON kiosk_access_logs(student_id);
CREATE INDEX idx_kiosk_access_logs_time ON kiosk_access_logs(login_time);

-- 테이블 주석
COMMENT ON TABLE kiosk_devices IS '학원 교실 등에 설치된 렉시옥스 Kiosk 기기 정보';
COMMENT ON TABLE kiosk_access_logs IS 'Kiosk 기기 접속/로그아웃 기록';
COMMENT ON COLUMN kiosk_devices.password_mode IS 'universal=전체동일암호, individual=기기별개별암호';
COMMENT ON COLUMN kiosk_devices.auto_logout_minutes IS '무활동 자동로그아웃 시간(분)';

-- RLS 정책: Organization Admin만 볼 수 있음
ALTER TABLE kiosk_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE kiosk_access_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view kiosk_devices" ON kiosk_devices
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.organization_id = kiosk_devices.organization_id
      AND organization_members.user_id = auth.uid()
      AND organization_members.role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Admins can insert kiosk_devices" ON kiosk_devices
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.organization_id = kiosk_devices.organization_id
      AND organization_members.user_id = auth.uid()
      AND organization_members.role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Admins can update kiosk_devices" ON kiosk_devices
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.organization_id = kiosk_devices.organization_id
      AND organization_members.user_id = auth.uid()
      AND organization_members.role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Admins can delete kiosk_devices" ON kiosk_devices
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.organization_id = kiosk_devices.organization_id
      AND organization_members.user_id = auth.uid()
      AND organization_members.role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Admins can view kiosk_access_logs" ON kiosk_access_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM kiosk_devices
      WHERE kiosk_devices.id = kiosk_access_logs.kiosk_device_id
      AND EXISTS (
        SELECT 1 FROM organization_members
        WHERE organization_members.organization_id = kiosk_devices.organization_id
        AND organization_members.user_id = auth.uid()
        AND organization_members.role IN ('admin', 'owner')
      )
    )
  );
