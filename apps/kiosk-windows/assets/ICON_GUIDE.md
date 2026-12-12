# 아이콘 준비 가이드

## 📍 필요한 아이콘

```
assets/images/
├── icon.ico               # 메인 아이콘 (256x256)
├── installer-icon.ico     # 설치 프로그램 아이콘 (256x256)
├── uninstaller-icon.ico   # 제거 프로그램 아이콘 (256x256)
└── installer-header.ico   # 설치 헤더 아이콘 (150x57)
```

## 🎨 아이콘 생성 방법

### 방법 1: 온라인 도구 사용 (권장)

#### 1단계: 디자인 준비
1. PNG 형식의 이미지 준비
2. 각 아이콘별 사이즈:
   - 메인: 256x256 px
   - 설치: 256x256 px
   - 제거: 256x256 px
   - 헤더: 150x57 px

#### 2단계: PNG → ICO 변환

**온라인 도구:**
- https://icoconvert.com/
- https://convertio.co/
- https://cloudconvert.com/

**사용 방법:**
1. 웹사이트 방문
2. PNG 파일 선택
3. ICO 형식으로 변환
4. 다운로드

### 방법 2: 로컬 도구 사용

#### ImageMagick 사용 (Windows)

```bash
# 설치
choco install imagemagick

# PNG → ICO 변환
magick convert icon.png -define icon:auto-resize=256,128,96,64,48,32,16 icon.ico
```

#### Python PIL 사용

```python
from PIL import Image

# PNG를 ICO로 변환
img = Image.open('icon.png')
img_resized = img.resize((256, 256), Image.Resampling.LANCZOS)
img_resized.save('icon.ico')
```

#### Node.js 도구 사용

```bash
npm install -g ico
ico --input icon.png --output icon.ico
```

---

## 🎯 아이콘 디자인 가이드

### 색상 선정
- 메인 색상: 파란색 (#2563eb)
- 보조 색상: 하얀색 (#ffffff)
- 배경: 투명 (PNG) 또는 흰색 (JPG)

### 아이콘 요소
- 🏫 학교/교실 이미지
- 📱 태블릿 이미지
- 🔒 보안/자물쇠 이미지

### 샘플 디자인 (Figma)
1. https://figma.com 접속
2. 새 프로젝트 생성
3. 256x256 캔버스
4. 아이콘 디자인
5. PNG로 내보내기

---

## ✅ 아이콘 확인 체크리스트

```
메인 아이콘 (icon.ico)
- [ ] 256x256 픽셀
- [ ] ICO 형식
- [ ] 배경 투명
- [ ] 품질 양호

설치 아이콘 (installer-icon.ico)
- [ ] 256x256 픽셀
- [ ] ICO 형식
- [ ] 메인 아이콘과 동일 디자인

제거 아이콘 (uninstaller-icon.ico)
- [ ] 256x256 픽셀
- [ ] ICO 형식
- [ ] 약간 다른 디자인 (선택사항)

헤더 아이콘 (installer-header.ico)
- [ ] 150x57 픽셀
- [ ] ICO 형식
- [ ] 가로 배치
```

---

## 🔧 빌드 전 최종 확인

```bash
# 1. 아이콘 파일 확인
ls -la assets/images/

# 2. 각 파일이 ICO 형식인지 확인
file assets/images/*.ico

# 3. 파일 크기 확인 (일반적으로 10KB~100KB)
du -sh assets/images/

# 4. 빌드 실행
npm run release
```

---

## 🚨 문제 해결

### "아이콘 로드 실패" 에러

**원인:**
- 파일이 ICO 형식이 아님
- 파일 경로가 잘못됨
- 파일 권한 문제

**해결책:**
```bash
# 1. 파일 형식 확인
file assets/images/icon.ico

# 2. 올바른 형식으로 변환
magick convert icon.png icon.ico

# 3. 파일 권한 확인
chmod 644 assets/images/*.ico
```

### "아이콘 품질이 나쁨"

**원인:**
- 원본 이미지 품질 낮음
- 잘못된 크기로 변환됨

**해결책:**
- 고해상도 원본 이미지 준비 (최소 512x512)
- 올바른 크기로 리사이징

### "설치 프로그램에 아이콘이 나타나지 않음"

**원인:**
- 아이콘 파일명 오류
- package.json의 경로 오류

**확인:**
```json
{
  "build": {
    "win": {
      "icon": "assets/images/icon.ico"
    },
    "nsis": {
      "installerIcon": "assets/images/installer-icon.ico"
    }
  }
}
```

---

## 📚 참고 자료

- [Windows ICO 형식](https://en.wikipedia.org/wiki/ICO_(file_format))
- [Electron Builder - 아이콘](https://www.electron.build/icons)
- [NSIS - 설정](https://nsis.sourceforge.io/Docs)
