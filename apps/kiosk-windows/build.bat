@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

REM LEXiOX Kiosk Windows - 배포 빌드 스크립트 (Windows)
REM 사용법: build.bat [release|portable|draft]

set BUILD_TYPE=%1
if "%BUILD_TYPE%"=="" set BUILD_TYPE=release

echo.
echo =====================================================
echo   LEXiOX Kiosk Windows 빌드 시작
echo =====================================================
echo.

REM 1. 의존성 확인
echo [1/4] 의존성 확인 중...
where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js가 설치되어 있지 않습니다.
    exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
    echo [ERROR] npm이 설치되어 있지 않습니다.
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
for /f "tokens=*" %%i in ('npm -v') do set NPM_VERSION=%%i
echo [OK] Node.js %NODE_VERSION% 확인됨
echo [OK] npm %NPM_VERSION% 확인됨
echo.

REM 2. 패키지 설치
echo [2/4] 패키지 설치 중...
call npm install
if errorlevel 1 (
    echo [ERROR] 패키지 설치 실패
    exit /b 1
)
echo [OK] 패키지 설치 완료
echo.

REM 3. TypeScript 컴파일
echo [3/4] TypeScript 컴파일 중...
call npm run build
if errorlevel 1 (
    echo [ERROR] 컴파일 실패
    exit /b 1
)
echo [OK] 컴파일 완료
echo.

REM 4. 빌드 옵션 처리
echo [4/4] %BUILD_TYPE% 빌드 중...
if "%BUILD_TYPE%"=="release" (
    call npm run release
) else if "%BUILD_TYPE%"=="portable" (
    call npx electron-builder --win portable
) else if "%BUILD_TYPE%"=="draft" (
    call npm run release:draft
) else (
    echo [ERROR] 알 수 없는 옵션: %BUILD_TYPE%
    echo 사용법: build.bat [release^|portable^|draft]
    exit /b 1
)

if errorlevel 1 (
    echo [ERROR] 빌드 실패
    exit /b 1
)
echo [OK] 빌드 완료
echo.

REM 5. 빌드 결과 표시
echo =====================================================
echo   빌드 결과
echo =====================================================
echo.
dir dist\*.exe 2>nul
if errorlevel 1 (
    echo [WARNING] 빌드 파일을 찾을 수 없습니다.
)
echo.
echo [SUCCESS] 빌드 완료!
echo.
echo 📍 배포 파일:
echo    - NSIS 설치: dist\LEXiOX Kiosk-*-setup.exe
echo    - Portable: dist\LEXiOX Kiosk-portable-*.exe
echo.
echo 📖 배포 가이드: DEPLOYMENT.md 참고
echo.
pause
