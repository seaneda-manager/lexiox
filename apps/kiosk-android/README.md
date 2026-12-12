# LEXiOX Kiosk - Android (Flutter)

스마트 태블릿을 렉시옥스 Kiosk 모드로 실행하는 Android용 Flutter 애플리케이션

## 특징

- 📱 **전체 화면 Kiosk 모드** - 렉시옥스만 실행
- 🔒 **보안** - 뒷버튼 차단, 시스템 UI 숨김
- 🔑 **비밀번호 보호** - 비밀번호로만 나갈 수 있음
- ⏱️ **자동 로그아웃** - 무활동 시 자동 종료 (기본 30분)
- 📡 **자동 동기화** - 60초마다 비밀번호 동기화
- ⚡ **오프라인 지원** - 비밀번호는 로컬에서 검증

## 설치

### 사전 요구사항
- Flutter SDK 3.0+
- Android Studio 또는 VS Code
- Android Device 또는 Emulator

### 설치 및 실행

```bash
# 의존성 설치
flutter pub get

# 개발 모드 실행
flutter run

# Release 빌드
flutter build apk --release

# Bundle 빌드 (Google Play)
flutter build appbundle --release
```

## 환경 설정

### android/app/build.gradle 수정

```gradle
android {
    compileSdk 34
    
    defaultConfig {
        applicationId "com.lexiox.kiosk"
        minSdkVersion 21
        targetSdkVersion 34
        versionCode 1
        versionName "1.0.0"
    }
}
```

### AndroidManifest.xml 권한

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.CHANGE_CONFIGURATION" />
<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
```

## 아키텍처

```
Flutter App
├── Main (main.dart)
│   ├── 상태바 숨김
│   ├── 화면 방향 고정 (세로)
│   └── Provider 초기화
│
├── Screens
│   ├── PinInputScreen
│   │   ├── PIN 입력 필드
│   │   ├── 등록 버튼
│   │   └── 가이드 텍스트
│   │
│   └── LexiOXScreen
│       ├── WebView (렉시옥스 로드)
│       ├── 나가기 버튼
│       └── 비밀번호 프롬프트
│
└── Services
    └── KioskService
        ├── register() - PIN 등록
        ├── sync() - 비밀번호 동기화
        ├── login() - 세션 시작
        ├── logout() - 세션 종료
        ├── verifyPassword() - 비밀번호 검증
        └── 비활동 타이머
```

## 파일 구조

```
apps/kiosk-android/
├── lib/
│   ├── main.dart                    - 진입점
│   ├── screens/
│   │   ├── pin_input_screen.dart   - PIN 입력
│   │   └── lexiox_screen.dart      - 렉시옥스 화면
│   ├── services/
│   │   └── kiosk_service.dart      - 상태 관리 & API
│   └── models/
│       └── (추후 추가)
├── android/
│   ├── app/
│   └── build.gradle
├── pubspec.yaml
└── README.md
```

## 주요 기능

### 1. PIN 입력 & 등록
```dart
await kioskService.register('1234');
```

### 2. 비밀번호 동기화
- 매 60초마다 자동 동기화
- 서버에서 비밀번호 해시/솔트 받음
- 로컬에서 비밀번호 검증

### 3. 나가기 보호
- 비밀번호 프롬프트
- 비밀번호 검증 후 로그아웃
- 세션 로그 기록

### 4. 비활동 로그아웃
- 사용자 활동 감지
- 타임아웃 후 자동 로그아웃
- 세션 지속 시간 기록

## 보안 사항

- ✅ 뒷버튼 차단
- ✅ 시스템 UI 숨김 (상태바 등)
- ✅ 화면 회전 금지
- ✅ 메뉴 버튼 비활성화
- ✅ WebView 보안 설정
- ✅ HTTPS 통신 (프로덕션)

## 개발 모드

개발 중에는:
- 로그 출력 활성화
- Hot Reload 지원
- 디버그 모드 활성화

프로덕션에서는:
- 디버그 정보 제거
- 성능 최적화
- 보안 강화

## 배포

### Google Play 배포

1. Release APK 빌드
```bash
flutter build apk --release
```

2. App Bundle 생성
```bash
flutter build appbundle --release
```

3. Google Play Console 업로드

### APK 직접 배포

1. Release APK 생성
```bash
flutter build apk --release
```

2. 기기에 설치
```bash
adb install build/app/outputs/apk/release/app-release.apk
```

## 트러블슈팅

### "렉시옥스 페이지가 로드되지 않음"
- 서버 URL 확인: `lib/services/kiosk_service.dart`의 `_serverUrl`
- Emulator에서는 `10.0.2.2:3000` 사용
- 실제 기기에서는 로컬 네트워크 IP 사용

### "PIN 입력이 작동하지 않음"
- 서버 연결 확인
- PIN 형식 확인 (숫자만)
- 콘솔 로그 확인

### "비밀번호가 먹지 않음"
- 비밀번호 동기화 확인
- 서버 연결 상태 확인
- 로컬 저장소 확인

## 라이선스

LEXiOX Internal
