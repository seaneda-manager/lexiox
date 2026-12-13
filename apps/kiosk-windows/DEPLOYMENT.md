# LEXiOX Kiosk Windows - 배포 가이드

## 🚀 배포 방식

### 1. NSIS 설치 프로그램 (권장)
- 한글 지원
- 설치 마법사
- 시작 메뉴 등록
- 제어판에서 제거 가능
- 자동 업데이트 지원

### 2. Portable (휴대용)
- 설치 불필요
- USB에서 실행 가능
- 임시 폴더에 압축 풀기

---

## 📋 준비 사항

### 필수 파일

```
apps/kiosk-windows/
└── assets/
    └── images/
        ├── icon.ico          (256x256)
        ├── installer-icon.ico (256x256)
        ├── uninstaller-icon.ico (256x256)
        └── installer-header.ico (150x57)
```

### 아이콘 생성 (온라인 도구 사용)

1. https://icoconvert.com/ 에서 PNG → ICO 변환
2. 각 아이콘별로 생성:
   - icon.png (256x256) → icon.ico
   - installer-icon.png (256x256) → installer-icon.ico
   - uninstaller-icon.png (256x256) → uninstaller-icon.ico
   - installer-header.png (150x57) → installer-header.ico

---

## 🏗️ 빌드 프로세스

### 1. 로컬 빌드

```bash
# 의존성 설치
npm install

# TypeScript 컴파일 & 빌드
npm run build

# Release 빌드 (NSIS + Portable)
npm run release
```

### 2. 빌드 결과

```
dist/
├── LEXiOX Kiosk-1.0.0-setup.exe    # NSIS 설치 프로그램
├── LEXiOX Kiosk-portable-1.0.0.exe # Portable
└── builder-effective-config.yaml   # 빌드 설정
```

### 3. 체크리스트

```
✅ dist/main.js 생성됨
✅ 아이콘 파일 준비됨
✅ package.json 수정됨
✅ NSIS 설정 추가됨
✅ 환경변수 설정됨
```

---

## 📦 NSIS 설치 프로그램 배포

### 특징

- **설치 마법사**
  - 설치 경로 선택 가능
  - 바탕화면 단축키 생성
  - 시작 메뉴 등록

- **자동 제거**
  - "프로그램 추가/제거"에서 제거 가능
  - 레지스트리 자동 정리

- **보안**
  - 관리자 권한 불필요
  - 서명 옵션 (선택사항)

### 배포 방법

```bash
# 설치 프로그램 생성
npm run release

# 결과 파일
dist/LEXiOX Kiosk-1.0.0-setup.exe
```

### 사용자 설치

1. `LEXiOX Kiosk-1.0.0-setup.exe` 실행
2. 설치 경로 선택
3. 설치 완료
4. 자동으로 실행됨

---

## 💾 Portable 버전 배포

### 특징

- **설치 불필요**
  - 단일 EXE 파일
  - USB에서 직접 실행 가능

- **관리 편리**
  - 임시 폴더에 자동 압축 해제
  - 자동 정리

- **배포 간단**
  - 단일 파일 배포
  - 메일/클라우드 공유 가능

### 배포 방법

```bash
# Portable 버전 생성
npm run release

# 결과 파일
dist/LEXiOX Kiosk-portable-1.0.0.exe
```

### 사용자 실행

1. EXE 파일 다운로드
2. 클릭해서 실행
3. 자동으로 임시 폴더에 압축 해제 후 실행

---

## 🔄 자동 업데이트 설정 (선택사항)

### GitHub Releases 활용

```bash
# Draft 버전 발표 (테스트용)
npm run release:draft

# 실제 발표 (사용자에게 배포)
npm run release:always
```

### 업데이트 프로세스

1. 새 버전 개발
2. GitHub에 Release 생성
3. 사용자가 앱 실행 시 자동 감지
4. 업데이트 알림
5. 자동 다운로드 & 설치

---

## 🧪 배포 전 테스트

### 로컬 테스트

```bash
# 개발 모드 실행
npm run dev

# 릴리스 빌드 테스트
npm run build
npm run start
```

### 설치 프로그램 테스트

1. `LEXiOX Kiosk-1.0.0-setup.exe` 실행
2. 설치 경로 선택 후 설치
3. 설치 완료 후 자동 실행 확인
4. 렉시옥스 페이지 로드 확인
5. "나가기" 버튼 작동 확인
6. 비밀번호 입력 확인
7. 제어판에서 제거 가능 확인

### Portable 테스트

1. `LEXiOX Kiosk-portable-1.0.0.exe` 실행
2. 자동으로 실행되는지 확인
3. 렉시옥스 페이지 로드 확인
4. 종료 후 임시 폴더에서 정리되는지 확인

---

## 📊 배포 체크리스트

### 코드 준비
- [ ] 최신 커밋이 main 브랜치에 반영됨
- [ ] TypeScript 컴파일 오류 없음
- [ ] 개발 모드에서 정상 작동 확인

### 빌드 준비
- [ ] 아이콘 파일 준비 완료
- [ ] package.json 버전 업데이트
- [ ] 환경변수 설정 확인
- [ ] node_modules 설치 완료

### 빌드 실행
- [ ] `npm run build` 성공
- [ ] `npm run release` 성공
- [ ] dist/ 폴더에 EXE 파일 생성됨

### 테스트 실행
- [ ] 설치 프로그램 설치 성공
- [ ] Portable 버전 실행 성공
- [ ] 렉시옥스 페이지 로드 확인
- [ ] 비밀번호 기능 작동 확인

### 배포 최종 확인
- [ ] 클라우드/서버에 업로드
- [ ] 다운로드 링크 테스트
- [ ] 사용자 가이드 준비 완료

---

## 🚨 문제 해결

### "빌드 실패"
```bash
# 1. 의존성 재설치
rm -rf node_modules
npm install

# 2. 캐시 정리
npm cache clean --force

# 3. 빌드 다시 시도
npm run build
npm run release
```

### "아이콘 로드 실패"
- 아이콘 파일 경로 확인
- 파일 형식 확인 (ICO 형식)
- 파일 크기 확인 (최소 32x32)

### "설치 시 오류"
- 관리자 권한 확인
- 디스크 공간 확인
- Windows Defender 제외 목록에 추가

---

## 📝 버전 관리

버전 체계: `MAJOR.MINOR.PATCH`

```json
{
  "version": "1.0.0"  // Phase 1 완료
}
```

### 버전 업데이트

```bash
# 패치 버전 (버그 수정)
npm version patch

# 마이너 버전 (기능 추가)
npm version minor

# 메이저 버전 (대규모 변경)
npm version major
```

---

## 📚 참고 자료

- [Electron Builder](https://www.electron.build/)
- [NSIS 설정](https://www.electron.build/configuration/nsis)
- [Windows Installer](https://docs.microsoft.com/en-us/windows/win32/msi/installer-database)
