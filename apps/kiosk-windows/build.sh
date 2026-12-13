#!/bin/bash

# LEXiOX Kiosk Windows - 배포 빌드 스크립트
# 사용법: ./build.sh [release|portable|draft]

set -e

echo "🔨 LEXiOX Kiosk Windows 빌드 시작..."
echo ""

# 색상 정의
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# 1. 의존성 확인
echo -e "${YELLOW}📦 의존성 확인 중...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js가 설치되어 있지 않습니다${NC}"
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ npm이 설치되어 있지 않습니다${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Node.js ${$(node -v)} 확인됨${NC}"
echo -e "${GREEN}✓ npm $(npm -v) 확인됨${NC}"
echo ""

# 2. 패키지 설치
echo -e "${YELLOW}📥 패키지 설치 중...${NC}"
npm install
echo -e "${GREEN}✓ 패키지 설치 완료${NC}"
echo ""

# 3. TypeScript 컴파일
echo -e "${YELLOW}🔧 TypeScript 컴파일 중...${NC}"
npm run build
echo -e "${GREEN}✓ 컴파일 완료${NC}"
echo ""

# 4. 빌드 옵션 선택
BUILD_TYPE=${1:-release}

case $BUILD_TYPE in
    release)
        echo -e "${YELLOW}📦 Release 빌드 중 (NSIS + Portable)...${NC}"
        npm run release
        echo -e "${GREEN}✓ Release 빌드 완료${NC}"
        ;;
    portable)
        echo -e "${YELLOW}📦 Portable 빌드 중...${NC}"
        npx electron-builder --win portable
        echo -e "${GREEN}✓ Portable 빌드 완료${NC}"
        ;;
    draft)
        echo -e "${YELLOW}📦 Draft 빌드 중 (테스트용)...${NC}"
        npm run release:draft
        echo -e "${GREEN}✓ Draft 빌드 완료${NC}"
        ;;
    *)
        echo -e "${RED}❌ 알 수 없는 옵션: $BUILD_TYPE${NC}"
        echo "사용법: ./build.sh [release|portable|draft]"
        exit 1
        ;;
esac

echo ""

# 5. 빌드 결과 확인
echo -e "${YELLOW}✅ 빌드 결과:${NC}"
ls -lh dist/*.exe 2>/dev/null || echo "빌드 파일을 찾을 수 없습니다"

echo ""
echo -e "${GREEN}🎉 빌드 완료!${NC}"
echo ""
echo "📍 배포 파일:"
echo "   - NSIS 설치: dist/LEXiOX\\ Kiosk-*-setup.exe"
echo "   - Portable: dist/LEXiOX\\ Kiosk-portable-*.exe"
echo ""
echo "📖 배포 가이드: DEPLOYMENT.md 참고"
