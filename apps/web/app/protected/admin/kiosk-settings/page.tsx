'use client';

import { useEffect, useState } from 'react';
import { KioskDevice } from '@/lib/types/kiosk';
import KioskDeviceList from './components/KioskDeviceList';
import KioskDeviceForm from './components/KioskDeviceForm';
import QRModal from './components/QRModal';

export default function KioskSettingsPage() {
  const [devices, setDevices] = useState<KioskDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingDevice, setEditingDevice] = useState<KioskDevice | null>(null);
  const [qrDevice, setQrDevice] = useState<KioskDevice | null>(null);

  useEffect(() => {
    fetchDevices();
  }, []);

  const fetchDevices = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/kiosk/devices');
      if (!response.ok) {
        throw new Error('기기 목록을 가져올 수 없습니다');
      }
      const data = await response.json();
      setDevices(data.devices || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddDevice = () => {
    setEditingDevice(null);
    setShowForm(true);
  };

  const handleEditDevice = (device: KioskDevice) => {
    setEditingDevice(device);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingDevice(null);
  };

  const handleDeviceSaved = () => {
    fetchDevices();
    handleCloseForm();
  };

  const handleDeleteDevice = async (deviceId: string) => {
    if (!confirm('이 기기를 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/admin/kiosk/devices/${deviceId}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error('기기 삭제 실패');
      }
      fetchDevices();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* QR 모달 */}
      {qrDevice && (
        <QRModal
          device={qrDevice}
          onClose={() => setQrDevice(null)}
        />
      )}

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* 헤더 */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Kiosk 설정</h1>
          <p className="text-gray-600">교실 내 Kiosk 기기를 관리합니다.</p>
        </div>

        {/* 에러 메시지 */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* 기기 추가 버튼 */}
        <div className="mb-6 flex justify-end">
          <button
            onClick={handleAddDevice}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            + 기기 추가
          </button>
        </div>

        {/* 폼 */}
        {showForm && (
          <div className="mb-8">
            <KioskDeviceForm
              device={editingDevice}
              onClose={handleCloseForm}
              onSaved={handleDeviceSaved}
            />
          </div>
        )}

        {/* 기기 목록 */}
        <div>
          {loading ? (
            <div className="text-center py-12">
              <p className="text-gray-500">로딩 중...</p>
            </div>
          ) : devices.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
              <p className="text-gray-500">등록된 기기가 없습니다.</p>
              <button
                onClick={handleAddDevice}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                첫 기기 추가
              </button>
            </div>
          ) : (
            <KioskDeviceList
              devices={devices}
              onEdit={handleEditDevice}
              onDelete={handleDeleteDevice}
              onShowQR={setQrDevice}
            />
          )}
        </div>
      </div>
    </div>
  );
}
