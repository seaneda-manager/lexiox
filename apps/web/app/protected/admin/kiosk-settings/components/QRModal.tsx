'use client';

import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { KioskDevice } from '@/lib/types/kiosk';

interface QRModalProps {
  device: KioskDevice | null;
  onClose: () => void;
}

interface QRData {
  pin_code: string;
  qr_data: string;
  expires_at: string;
}

export default function QRModal({ device, onClose }: QRModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrData, setQrData] = useState<QRData | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(600); // 10분 (초)
  const [copied, setCopied] = useState(false);

  if (!device) return null;

  useEffect(() => {
    // QR 코드 생성
    generateQR();
  }, [device]);

  useEffect(() => {
    // 타이머
    if (!qrData) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setError('PIN이 만료되었습니다');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [qrData]);

  const generateQR = async () => {
    try {
      setLoading(true);
      setError(null);
      setTimeRemaining(600);

      const response = await fetch('/api/admin/kiosk/generate-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: device.id }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'QR 생성 실패');
      }

      const data = await response.json();
      setQrData({
        pin_code: data.pin_code,
        qr_data: data.qr_data,
        expires_at: data.expires_at,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const copyPIN = () => {
    if (qrData) {
      navigator.clipboard.writeText(qrData.pin_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-500px w-full">
        {/* 헤더 */}
        <h2 className="text-2xl font-bold mb-6">기기 등록 - QR/PIN</h2>

        {/* 기기 정보 */}
        <div className="mb-6 p-4 bg-blue-50 rounded-lg">
          <p className="text-sm font-medium text-gray-600">기기명</p>
          <p className="text-lg font-bold text-gray-900">{device.device_name}</p>
        </div>

        {error ? (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        ) : loading ? (
          <div className="text-center py-12">
            <p className="text-gray-500">QR 코드 생성 중...</p>
          </div>
        ) : qrData ? (
          <>
            {/* QR 코드 */}
            <div className="mb-6 flex justify-center p-4 bg-gray-100 rounded-lg">
              <QRCodeSVG value={qrData.qr_data} size={256} level="H" />
            </div>

            {/* PIN 코드 */}
            <div className="mb-6">
              <p className="text-sm font-medium text-gray-600 mb-2">PIN 코드</p>
              <div className="flex gap-2">
                <div className="flex-1 p-4 bg-gray-100 rounded-lg text-center">
                  <p className="text-3xl font-bold text-gray-900 font-mono">
                    {qrData.pin_code}
                  </p>
                </div>
                <button
                  onClick={copyPIN}
                  className={`px-4 py-2 rounded-lg font-medium transition ${
                    copied
                      ? 'bg-green-600 text-white'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {copied ? '✓ 복사됨' : '복사'}
                </button>
              </div>
            </div>

            {/* 타이머 */}
            <div className="mb-6">
              <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                <span className="text-sm font-medium text-gray-600">유효시간</span>
                <span className="text-2xl font-bold text-yellow-600">
                  {formatTime(timeRemaining)}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                기기에서 PIN을 입력해주세요 (10분 유효)
              </p>
            </div>

            {/* 가이드 */}
            <div className="mb-6 p-4 bg-blue-50 rounded-lg text-sm text-gray-700">
              <p className="font-medium mb-2">📱 등록 방법:</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>기기에서 Kiosk 앱 실행</li>
                <li>PIN 입력 화면에서 위의 PIN 코드 입력</li>
                <li>Windows 앱은 PIN 숫자를 직접 입력</li>
                <li>자동 등록 완료!</li>
              </ol>
            </div>

            {/* 버튼 */}
            <div className="flex gap-3">
              <button
                onClick={generateQR}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition"
              >
                새 PIN 발급
              </button>
              <button
                onClick={onClose}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 font-medium transition"
              >
                닫기
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
