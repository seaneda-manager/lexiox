'use client';

import { useState } from 'react';
import { KioskDevice, CreateKioskDeviceInput, UpdateKioskDeviceInput } from '@/lib/types/kiosk';

interface KioskDeviceFormProps {
  device: KioskDevice | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function KioskDeviceForm({ device, onClose, onSaved }: KioskDeviceFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    device_name: device?.device_name || '',
    device_type: device?.device_type || 'windows',
    kiosk_password: '',
    auto_logout_minutes: device?.auto_logout_minutes || 30,
    password_mode: device?.password_mode || 'universal',
    is_active: device?.is_active !== false,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.device_name.trim()) {
      setError('기기명을 입력해주세요');
      return;
    }

    if (!device && !formData.kiosk_password) {
      setError('새 기기에는 비밀번호를 설정해야 합니다');
      return;
    }

    try {
      setLoading(true);

      if (device) {
        // 수정
        const updateData: UpdateKioskDeviceInput = {
          device_name: formData.device_name,
          is_active: formData.is_active,
          auto_logout_minutes: formData.auto_logout_minutes,
          password_mode: formData.password_mode,
        };

        if (formData.kiosk_password) {
          updateData.kiosk_password = formData.kiosk_password;
        }

        const response = await fetch(`/api/admin/kiosk/devices/${device.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updateData),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || '기기 수정 실패');
        }

        alert('기기 설정이 업데이트되었습니다');
      } else {
        // 신규 등록
        const createData: CreateKioskDeviceInput = {
          device_name: formData.device_name,
          device_type: formData.device_type as any,
          kiosk_password: formData.kiosk_password,
          auto_logout_minutes: formData.auto_logout_minutes,
          password_mode: formData.password_mode as any,
        };

        const response = await fetch('/api/admin/kiosk/devices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(createData),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || '기기 등록 실패');
        }

        const data = await response.json();
        alert(
          `기기가 등록되었습니다.\n기기 ID: ${data.device_id}\n\n이 ID를 기기에 입력하여 등록을 완료해주세요.`
        );
      }

      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-bold mb-6">
        {device ? '기기 설정 수정' : '새 기기 등록'}
      </h2>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="space-y-6">
          {/* 기기명 */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-2">
              기기명 <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              name="device_name"
              autoComplete="off"
              value={formData.device_name}
              onChange={handleChange}
              placeholder="예: 교실1-Windows-PC1"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>

          {/* 기기 타입 */}
          {!device && (
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-2">
                기기 타입 <span className="text-red-600">*</span>
              </label>
              <select
                name="device_type"
                value={formData.device_type}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="windows">Windows PC</option>
                <option value="android">Android Tab</option>
              </select>
            </div>
          )}

          {/* 비밀번호 */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-2">
              Kiosk 비밀번호 {device && '(변경 시에만 입력)'}
              {!device && <span className="text-red-600">*</span>}
            </label>
            <div className="flex gap-2">
              <input
                type={showPassword ? 'text' : 'password'}
                name="kiosk_password"
                autoComplete="new-password"
                value={formData.kiosk_password}
                onChange={handleChange}
                placeholder={device ? '변경하지 않으면 공백으로 두세요' : '비밀번호 입력'}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="shrink-0 px-4 py-2 border border-gray-300 rounded-lg text-gray-900 hover:bg-gray-50"
              >
                {showPassword ? '숨기기' : '보기'}
              </button>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              학생이 Kiosk를 나갈 때 입력해야 하는 비밀번호입니다.
            </p>
          </div>

          {/* 비밀번호 모드 */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-2">
              비밀번호 모드
            </label>
            <select
              name="password_mode"
              value={formData.password_mode}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="universal">전체 동일 비밀번호</option>
              <option value="individual">기기별 개별 비밀번호</option>
            </select>
            <p className="text-sm text-gray-500 mt-1">
              universal: 모든 기기가 같은 비밀번호 사용 | individual: 각 기기별 다른 비밀번호
            </p>
          </div>

          {/* 자동 로그아웃 시간 */}
          <div>
            <label className="block text-sm font-medium text-gray-900 mb-2">
              자동 로그아웃 시간 (분)
            </label>
            <select
              name="auto_logout_minutes"
              value={formData.auto_logout_minutes}
              onChange={handleChange}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value={15}>15분</option>
              <option value={30}>30분</option>
              <option value={60}>60분</option>
              <option value={90}>90분</option>
              <option value={120}>120분</option>
            </select>
          </div>

          {/* 활성화 상태 */}
          {device && (
            <div>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleChange}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
                <span className="ml-2 text-sm text-gray-900">기기 활성화</span>
              </label>
            </div>
          )}
        </div>

        {/* 버튼 */}
        <div className="mt-8 flex gap-4 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 border border-gray-300 rounded-lg text-gray-900 hover:bg-gray-50 transition"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {loading ? '저장 중...' : '저장'}
          </button>
        </div>
      </form>
    </div>
  );
}
