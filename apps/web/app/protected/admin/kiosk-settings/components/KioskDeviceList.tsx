'use client';

import { KioskDevice } from '@/lib/types/kiosk';
import { formatDistanceToNow } from 'date-fns';
import { ko } from 'date-fns/locale';

interface KioskDeviceListProps {
  devices: KioskDevice[];
  onEdit: (device: KioskDevice) => void;
  onDelete: (deviceId: string) => void;
  onShowQR: (device: KioskDevice) => void;
}

export default function KioskDeviceList({
  devices,
  onEdit,
  onDelete,
  onShowQR,
}: KioskDeviceListProps) {
  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <table className="w-full">
        <thead className="bg-gray-100 border-b">
          <tr>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              기기명
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              타입
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              상태
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              로그아웃 시간
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              마지막 동기화
            </th>
            <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
              작업
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {devices.map((device) => (
            <tr key={device.id} className="hover:bg-gray-50">
              <td className="px-6 py-4 text-sm font-medium text-gray-900">
                {device.device_name}
              </td>
              <td className="px-6 py-4 text-sm text-gray-600">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  {device.device_type === 'windows' ? 'Windows PC' : 'Android Tab'}
                </span>
              </td>
              <td className="px-6 py-4 text-sm">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    device.is_active
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {device.is_active ? '활성' : '비활성'}
                </span>
              </td>
              <td className="px-6 py-4 text-sm text-gray-600">
                {device.auto_logout_minutes}분
              </td>
              <td className="px-6 py-4 text-sm text-gray-600">
                {device.last_sync
                  ? formatDistanceToNow(new Date(device.last_sync), {
                      addSuffix: true,
                      locale: ko,
                    })
                  : '없음'}
              </td>
              <td className="px-6 py-4 text-sm space-x-3">
                <button
                  onClick={() => onShowQR(device)}
                  className="text-green-600 hover:text-green-900 font-medium"
                  title="QR/PIN 발급"
                >
                  📱 QR
                </button>
                <button
                  onClick={() => onEdit(device)}
                  className="text-blue-600 hover:text-blue-900 font-medium"
                >
                  수정
                </button>
                <button
                  onClick={() => onDelete(device.id)}
                  className="text-red-600 hover:text-red-900 font-medium"
                >
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
