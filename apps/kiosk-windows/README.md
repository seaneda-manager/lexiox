# LEXiOX Kiosk - Windows (Electron)

교실 내 컴퓨터를 렉시옥스 Kiosk 모드로 실행하는 Windows용 Electron 애플리케이션

## 특징

- 🖥️ **전체 화면 Kiosk 모드** - 렉시옥스만 실행
- 🔒 **보안** - 시스템 단축키 차단 (Alt+Tab, Windows 키 등)
- 🔑 **비밀번호 보호** - 비밀번호로만 나갈 수 있음
- ⏱️ **자동 로그아웃** - 무활동 시 자동 종료 (기본 30분)
- 📡 **자동 동기화** - 60초마다 비밀번호 동기화
- ⚡ **오프라인 지원** - 비밀번호는 로컬에서 검증

## 설치

### 사전 요구사항
- Node.js 16+
- npm 또는 yarn

### 설치 및 실행

```bash
# 의존성 설치
npm install

# 개발 모드 실행
npm run dev

# 프로덕션 빌드
npm run build

# 배포판 빌드
npm run dist
```

## 환경 설정

`.env` 파일 생성 (`.env.example` 참고):

```env
# 서버 URL
REACT_APP_SERVER_URL=http://localhost:3000

# 기기 고유 ID (각 컴퓨터마다 다르게 설정)
REACT_APP_DEVICE_ID=CLASSROOM-01-PC-001
```

## 아키텍처

```
Electron App
├── Main Process (main.ts)
│   ├── 윈도우 관리
│   ├── 단축키 차단
│   └── 비활동 타이머
│
├── Preload (preload.ts)
│   ├── API 호출 (register, sync, login, logout)
│   └── 비밀번호 검증
│
└── Renderer (renderer.ts)
    ├── UI 로직
    ├── IPC 통신
    └── 비밀번호 프롬프트
```

## API

### 기기 등록
```
POST /api/kiosk/register
{
  "device_id_unique": "WINDOWS-001",
  "device_type": "windows",
  "pin_code": "1234"
}
```

### 비밀번호 동기화
```
POST /api/kiosk/sync
{
  "device_id_unique": "WINDOWS-001",
  "device_type": "windows"
}
응답: { password_hash, password_salt, auto_logout_minutes, ... }
```

### 로그인
```
POST /api/kiosk/login
{
  "device_id_unique": "WINDOWS-001",
  "device_type": "windows",
  "student_id": "optional"
}
```

### 로그아웃
```
POST /api/kiosk/logout
{
  "device_id_unique": "WINDOWS-001",
  "device_type": "windows",
  "exit_method": "password",
  "session_duration_seconds": 1234
}
```

## 파일 구조

```
apps/kiosk-windows/
├── src/
│   ├── main.ts         - Electron 메인 프로세스
│   ├── preload.ts      - 보안 브릿지 & API
│   └── renderer.ts     - UI 로직
├── public/
│   └── index.html      - 메인 페이지
├── package.json
├── tsconfig.json
└── .env.example
```

## 보안 사항

- ✅ Alt+Tab 차단
- ✅ Windows 키 차단
- ✅ Alt+F4 차단
- ✅ F11 (전체화면) 차단
- ✅ F12 (개발자 도구) 차단
- ✅ 우클릭 메뉴 차단
- ✅ 메뉴바 제거
- ✅ Context Isolation 활성화
- ✅ Node Integration 비활성화

## 개발 모드

개발 중에는 개발자 도구를 사용할 수 있습니다:
- Ctrl+R: 새로고침
- F12: 개발자 도구 (개발 모드에서만)

프로덕션에서는 모든 개발 도구가 비활성화됩니다.

## 배포

### Windows 설치 프로그램 생성

```bash
npm run dist
```

생성된 파일:
- `dist/LEXiOX Kiosk Setup.exe` - 설치 프로그램
- `dist/LEXiOX Kiosk.exe` - 휴대용 버전

## 트러블슈팅

### "렉시옥스 페이지가 로드되지 않음"
- 서버 URL 확인: `.env` 파일의 `REACT_APP_SERVER_URL`
- 개발 서버 실행 확인: `npm run dev` (web 디렉토리)

### "비밀번호가 작동하지 않음"
- 비밀번호 동기화 확인: 콘솔 로그 확인
- 서버 연결 확인: 네트워크 탭 확인

### "단축키가 먹지 않음"
- 윈도우 10/11 보안 설정 확인
- Electron 버전 업그레이드 시도

## 라이선스

LEXiOX Internal
