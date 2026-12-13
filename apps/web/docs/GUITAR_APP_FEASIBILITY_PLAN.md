# Guitar 음악학교 앱 — 기술 요구·경쟁앱 분석·실현 가능성 (2026-11-25)

> 상태: 기획 전 단계의 조사 문서. 코드 작성 없음.
> 표기: **[조사]** = 웹 검색 근거 있음 / **[판단]** = 검색 근거 없이 제가 추정한 것(검증 필요).
> 가격·수치는 제3자 글이라 도입 전 공식 확인 필요.

## 0. 제품 정의 (사용자 확정 방향)
"모바일 온라인 음악 학교". 시간표(앱 제안 + 직접 편집) → 수업(Gym/Repertoire/Theory/Jam/Style) → 숙제·복습(저하 곡선) → 녹음 제출 → 첨삭/리뷰/마스터클래스 → 성적표·이력. 타깃: 정체기 중급, 손 작은 초보(딸), 입시(Berklee 등).

## 1. 기능별 필요 기술 · 타 앱 · 실현 가능성

| # | 기능 | 필요 기술 | 타 앱 사례 | 가능성 |
|---|---|---|---|---|
| 1 | 시간표·학기·온보딩 | 스케줄 엔진, 배치테스트 | LEXiOX 자체 자산(학생 스케줄러, 레벨테스트, 시험대비) | 높음 [판단] |
| 2 | 이력·성적표·포트폴리오 | 이벤트 로그, 시각화 | 경쟁앱은 진도/스트릭 수준. 곡·기술·녹음을 묶은 포트폴리오는 검색에서 못 찾음 | 높음 [판단] |
| 3 | 복습 스케줄(저하 곡선) | 숙련도 지표 + 스케줄러 | 음악용 SRS는 검색에서 못 찾음 | 중 — 아래 §2 |
| 4 | Gym / 패턴 연습 | 메트로놈, 지판 UI, 청음 판정(선택) | Yousician·Simply Guitar(마이크 기반 채점) | 중~높음 |
| 5 | 연주 채점·코드 인식 | 폴리포닉 인식(온디바이스) | Yousician·Simply Guitar는 마이크 입력 기본 [조사] | 중 (정확도 한계) |
| 6 | 곡 cover / 새 곡 제시 | 코드차트·탭 콘텐츠, 라이선스 | Yousician 대중곡 라이선스 보유 주장, Fender Songs는 Apple Music 연동·마스터 계약, Uberchord는 Universal 계약 [조사] | 기술은 쉬움 / **법무가 병목** |
| 7 | 화성학 + 적용 문제(연주·목소리) | 단음 피치 검출(목소리), 문제 생성, 검수 | 이론 레슨은 흔함. 연주·노래로 푸는 적용형은 검색에서 못 찾음 | 높음 (단음은 성숙 기술) [판단] |
| 8 | 녹음·편집 | 네이티브 녹음, 파형 편집 | BandLab·Soundtrap(비동기 협업, 검색 근거 없음) | 중 |
| 9 | Jam | 백킹트랙 + 클릭 동기, (옵션) 실시간 합주 | JamKazam·Jamulus: 서버 핑 40ms 이하 권장·대역폭 1Mbps 필요 [조사] | 백킹트랙 Jam=높음 / 실시간 원격 합주=낮음 |
| 10 | 첨삭 / 리뷰 / 마스터클래스 | 녹음 업로드, 구간 마킹, 검수 워크플로 | 경쟁앱 대부분 자동 채점만. 사람 첨삭 중심 구조는 못 찾음 | 높음 (LEXiOX 검수 파이프라인 재사용) |
| 11 | 입시 트랙 | 학교별 요건 DB, 역산 스케줄 | — | §4 |
| 12 | 스타일별 코드진행 경험 | 코드진행 DB, 반주 생성 | — | 높음 [판단] |

## 2. 핵심 기술 쟁점 상세

### 2-1. 연주 인식 (가장 큰 기술 위험)
- 경쟁앱은 마이크 입력이 기본이며, 정확도는 환경(소음, 마이크)에 좌우된다. 직결(iRig 등)은 오히려 지연 문제를 일으킨 리뷰가 있다 [조사]. Simply Guitar 지원 문서도 "앰프를 마이크 가까이", "헤드폰 사용", "아르페지오로 뮤트 확인"을 권한다 [조사].
- 100% 정확한 음 인식 알고리즘은 없다는 학술 언급 [조사]. Yousician 내부 알고리즘·지연 수치는 공개 자료 없음.
- 오픈 옵션: Spotify **Basic Pitch**(폴리포닉, 기타 데이터로 학습, TS/TensorFlow.js 포트 있음, 22050Hz 가정) [조사]. 단 "한 악기씩 처리가 최선"이라는 서드파티 언급 [조사]. 모바일 온디바이스 지연·정확도는 **직접 측정 필요**.
- 코드 인식 연구는 소수 코드에서 정확도 저하, 희귀 코드는 약함(2025 프리프린트) [조사]. 기타 코드 데이터셋은 공개 연구 있음 [조사].
- **결론**: v1은 "채점"보다 "기록·자기평가·템포/타이밍 보조 지표"로. 코드 판정은 한정 어휘(오픈 코드 ~20종)부터 PoC.

### 2-2. 오디오 지연 / 모바일 스택
- React Native/Expo: 메트로놈은 네이티브 스케줄링 필요(expo-av 시절 부정확 보고). `react-native-audio-api`(Web Audio 규격, 샘플 정확 스케줄), `expo-precision-metronome`(Oboe/AVAudioEngine, 개발 빌드 필요) 등이 후보 [조사]. 기타 튜너 사례는 JS+네이티브(C++/Swift/Kotlin) 혼합 [조사].
- **결론**: 순수 JS로는 부족할 수 있음. 오디오 코어(메트로놈·녹음·백킹 동기)는 네이티브 모듈 전제. 블루투스 지연은 별도 측정 [조사 근거: 블루투스 해제 시 오디오 중단 문서].
- 대안: Flutter/네이티브. 선택은 LEXiOX mobile과 공통화 여부로 결정 (§5).

### 2-3. 복습 곡선(망각 곡선)
- 간격 효과의 문헌은 대부분 언어 학습. 운동기능은 전체의 10% 미만, 음악은 거의 없음 [조사]. 운동 과제 메타분석은 효과 큼(d≈0.76–0.79), 17음 피아노 시퀀스는 간격 효과 없음 [조사]. 클라리넷 연구는 인터리빙이 반복 연습보다 유리 [조사]. FSRS를 음악에 적용한 연구는 못 찾음.
- **결론**: "저하 곡선을 보여 준다"는 가설 기반 기능이지 검증된 과학이 아님. 정직하게는 "데이터를 쌓아 우리 곡선을 만든다"로 설계. 초기엔 곡 숙련도를 `템포 달성률 + 정확도 + 자기평가`로 정의하고, 복습 간격은 규칙 기반(LEXiOX 복습 정책 응용) → 데이터 축적 후 모델화.

### 2-4. 라이선스
- 곡에는 작곡(출판)·음원(마스터) 두 권리가 있고, 영상 결합 시 싱크 라이선스도 관여 [조사]. 경쟁앱은 음반사/출판사와 계약(Fender↔Warner·Apple Music, Uberchord↔Universal, SX Works 행정 대행) [조사].
- **결론**: 초기에 대중곡 cover는 불가에 가깝다고 봐야 함 [판단]. 대안: 퍼블릭도메인 곡, 자체 작곡·편곡 연습곡, 코드진행 중심(진행 자체는 저작권 이슈 적음 — 법률 확인 필요), 사용자가 소유한 곡 업로드. 이는 변호사 확인 필요 사항.

### 2-5. 실시간 합주(Jam)
- 일반 화상 회의 도구는 지연이 커서 합주 불가. 전용 도구도 네트워크 상태에 좌우되며 "모든 경우에 동시 청취는 불가" [조사]. Jamulus는 서버 핑 40ms 이하·1Mbps 권장 [조사].
- **결론**: v1 Jam = **백킹트랙/루프 + 클릭에 맞춰 연주 + 녹음 비동기 공유**. 실시간 원격 합주는 보류.

### 2-6. 첨삭 파이프라인
- 흐름: 제출(녹음) → 자동 지표(템포·타이밍) → 초안 → 선생님 검수 → 학생 확인 → 복습 일정 반영. LEXiOX의 초안→검수→확정 구조 재사용 [판단]. 학생 화면에 "AI" 표기 금지 규칙 유지.
- 마스터클래스: 익명화한 제출물+피드백을 콘텐츠화. 학생 동의·초상/음성 권리 정리 필요.

## 3. 타 앱에서 배울 점 / 비워진 곳 (요약)
- 게임화 채점형(Yousician, Simply Guitar): 습관 형성은 강함, 깊이·사람 피드백 약함. 정면 승부 비추천.
- 영상 커리큘럼형(Guitar Tricks, Fender Play, TrueFire): 콘텐츠 품질 높음, 개인화·이력 약함.
- 무료 정석(JustinGuitar): 커리큘럼 구성 참고.
- **빈틈 가설**: 학교형 시간표 + 이력/포트폴리오 + 저하곡선 복습 + 사람 첨삭 + 입시 트랙의 결합. (검색 한계로 "없다"가 아니라 "못 찾았다".)

## 4. 입시 트랙 (Berklee 예)
- BM 지원은 라이브 오디션+인터뷰, 온라인 오디션도 가능 [조사]. 기타 상세 요건은 이번에 확보 못 함 — 공식 페이지(Audition Guidelines, Additional Guidelines by Instrument) 직접 확인 필요. 서드파티에는 "5분 준비곡, 솔로/플레이얼롱/듀오" 언급 [조사, 2차 자료].
- **결론**: 학교별 요건을 DB화하려면 공식 문서 수집이 선행. 학교 5~10곳 수동 큐레이션 + 연 1회 갱신 [판단].

## 5. 구현 로드맵 제안
**Phase 0 — 검증 (2~4주, 코드는 PoC만)**
1. 오디오 PoC: 모바일에서 마이크 입력 → Basic Pitch/단음 검출 지연·정확도 측정(기기 3종, 어쿠스틱/일렉).
2. 메트로놈+백킹+녹음 동기 PoC(네이티브 모듈 후보 2개 비교).
3. 라이선스 상담(변호사) + 콘텐츠 전략 확정.
4. 사용자 본인·딸 파일럿 인터뷰, 숙련도 지표 정의.
**Phase 1 — MVP (학교 골격)**: 온보딩·배치, 시간표, Repertoire(자체 곡), Gym, 자기평가 기반 복습, 이력 화면, 녹음 제출.
**Phase 2 — 첨삭·화성학**: 첨삭 워크플로, 화성학+적용 문제(단음/목소리), 코드진행·스타일.
**Phase 3 — 채점·입시·Jam**: 코드 판정(한정 어휘), 입시 트랙, 백킹트랙 Jam, 마스터클래스.

## 6. 결정이 필요한 것
1. 모바일 스택: React Native(Expo 개발 빌드)+네이티브 오디오 모듈 vs Flutter vs 네이티브. LEXiOX mobile과 코드 공유 여부가 기준.
2. 콘텐츠 전략: 대중곡 라이선스를 추진할지, 자체 콘텐츠로 시작할지.
3. 채점의 위상: v1 보조 지표 vs 핵심 기능.
4. 사람 첨삭의 공급: 사용자 본인/선생님 풀, 비용 구조.
5. 규모: LEXiOX 내 신규 트랙으로 둘지, 별도 앱·브랜드로 분리할지.

## 7. 오디오 인터페이스 · MIDI 연동 (11-25 추가 조사)

### 7-1. 타 앱은 어떻게 하나
- **Yousician**: 공식 호환 목록 없음. 원칙은 "OS가 입력 장치로 인식하면 앱도 인식". 연결 후 고급 오디오 설정에서 입력 장치를 직접 선택(내장 마이크가 아닌 인터페이스 확인). Windows는 ASIO 지원, 일부 기능은 ASIO에서 제한. 직결 시 지연 문제 리뷰가 있었음 [조사]. MIDI 키보드 지원 여부는 확인 못 함.
- **Rocksmith+**: PC/콘솔은 Real Tone Cable(1/4"→USB, WASAPI 장치로 인식), **모바일 앱은 케이블이 아니라 폰 마이크가 감지 수단**(Connect 앱, 어쿠스틱 또는 앰프 연주, 내장 마이크는 C3–C7 49건반 범위에서 최상) [조사, 2021~22 자료].
- 시사점: 주요 앱도 모바일에서는 "마이크 기본 + 인터페이스는 선택 옵션" 구조. 인터페이스 연동은 **고급 옵션**으로 시작하는 것이 업계 관행과 같다.

### 7-2. 플랫폼별 현실
| 항목 | 내용 |
|---|---|
| Android 오디오 | 권장 경로 Oboe(AAudio). Google 측정표: 권장 설정 시 왕복 약 20ms, 저지연 모드 없으면 약 205ms. CDD 목표는 USB 오디오 왕복 10ms 이하이나 모든 기기가 충족하진 않음 [조사] |
| Android USB 인터페이스 | USB Audio Class 지원·OTG 필요. 일부 기기 비호환 [조사] |
| iOS 오디오 | 지연은 앱 버퍼보다 **인터페이스에 좌우**(Overloud 테스트: 64샘플@48kHz에서 약 9ms~15ms). Apple 드라이버는 Audio Class 4 미지원 [조사] |
| iPhone USB-C | 클래스 컴플라이언트 인터페이스에서 "재생은 되나 녹음 실패/끊김" 사용자 보고가 있음(일화적) → **캡처 포함 실기기 검증 필수** [조사] |
| Web MIDI | Android Chrome만 지원. **iOS(Safari/모든 브라우저) 미지원**, Firefox Android도 미지원 [조사] → 웹앱만으로 iOS MIDI 불가, 네이티브 필요 |
| RN MIDI | `react-native-midi`는 Android USB만. `@motiz88/react-native-midi`(Web MIDI 폴리필, Android+iOS)는 실험적이고 iOS 이슈 보고 있음. Expo 모듈로 BLE MIDI 직접 구현한 사례 있음 [조사] → 자체 네이티브 모듈 가능성 열어 둘 것 |
| MIDI 기타 | Fishman TriplePlay Connect(헥사포닉 픽업+iPad 앱, 어댑터 필요), TriplePlay Wireless(MIDI 호환 앱 어디서나), Express(USB-C) [조사]. 학습앱이 TriplePlay MIDI를 읽는지는 확인 못 함 |

### 7-3. 입력 경로 3가지와 앱의 역할
1. **마이크(기본)**: 모든 사용자. 환경 의존. 오디오→피치/코드 분석(§2-1).
2. **오디오 인터페이스(USB/Lightning)**: 깨끗한 신호 → 분석 정확도↑, 일렉 사용자·녹음·입시 트랙용. 입력 장치 선택 UI, 지연 보정(캘리브레이션) 필요.
3. **MIDI(헥사포닉 픽업/MIDI 기타/키보드)**: **분석 불필요, 노트가 정확히 들어옴** → 채점·코드판정 정확도 최고, 화성학 적용 문제에 유리. 단 보급률 낮은 고급 옵션.

### 7-4. 설계 시사점
- **지연 캘리브레이션 화면이 필수**: 소리 내어 박자에 맞춰 탭/연주 → 기기·인터페이스별 보정값을 저장. 모든 경로에 공통.
- 오디오 코어는 입력 소스를 추상화(마이크/인터페이스/MIDI → 공통 "노트 이벤트" 스트림)해 채점·복습 로직은 소스와 무관하게.
- 녹음은 인터페이스 사용 시 무손실(WAV/FLAC) 보관 옵션, 첨삭용은 압축본.
- 지원 범위 선언: "검증된 인터페이스 목록"을 운영하며 늘려 가기(경쟁앱처럼 전체 보증은 하지 않음).
- Phase 배치 제안: Phase 0에 입력 경로 3종 PoC(마이크, 클래스 컴플라이언트 인터페이스 1~2종, MIDI 1종), Phase 1은 마이크+녹음, Phase 2~3에 인터페이스·MIDI 정식화.
- 알려진 위험: iOS 최신 기기+USB-C 인터페이스 캡처 문제, Android 기기 편차, MIDI 라이브러리 성숙도 → 모두 실기기 검증 전에는 약속하지 않는다.

### 7-5. Bluetooth (11-25 추가)
Bluetooth는 용도가 셋으로 갈리고 결과가 다르다.
| 용도 | 평가 |
|---|---|
| **BT 헤드폰/이어폰으로 모니터링·백킹 재생** | 일반 BT 오디오 종단 지연 약 150~250ms, 실측 SBC/aptX 약 300ms대, AirPods 약 150ms 수준 [조사]. 박자에 맞춘 연주·녹음 동기에 **부적합**. aptX LL은 약 40ms이나 iOS 미지원 [조사] |
| **BT 무선 오디오 송신기(무선 기타 시스템)** | 별도 규격이라 BT A2DP와 다름. 이번 조사에서 근거 못 찾음 — 별도 확인 필요 |
| **BLE MIDI(무선 MIDI 컨트롤러/픽업)** | 메시지가 작아 오디오보다 유리할 것으로 추정되나 **지연 수치는 이번 검색에서 못 찾음** [판단]. 병목은 BLE 연결 간격과 앱 타이밍. Expo에서 BLE MIDI 직접 구현한 사례 있음 |

설계 시사점
- **지연 캘리브레이션이 BT 출력도 포함해야 함**: iOS/Android 모두 BT 출력 지연을 정확히 알기 어렵다는 개발자 질문이 있음 [조사]. 사용자가 직접 보정하는 방식이 현실적.
- **BT 헤드폰 감지 시 경고 + 유선 권장 안내**: "박자 연습·녹음 시 유선 또는 기기 스피커 권장". 단순 감상·이론 수업은 BT 허용.
- 채점은 "들은 소리"가 아니라 **녹음 입력과 클릭을 같은 오디오 클럭에서 비교**해야 출력 지연의 영향이 줄어든다(입력 경로가 BT가 아닐 때). 입력(마이크/인터페이스)과 출력(BT)이 다른 클럭일 때의 동기화는 PoC 검증 항목.
- 입력 경로 표에 BT 마이크(헤드셋)는 음질·지연 때문에 **지원 제외** 권장 [판단].
- Phase 0 PoC 항목 추가: BLE MIDI 왕복 지연·지터 측정, BT 출력 지연 보정 UI.

## 출처
- Bluetooth 지연: https://soundguys.com/android-bluetooth-latency-22732 , https://www.rtings.com/headphones/learn/research/latency , https://www.aes.org/e-lib/browse.cfm?elib=17406 , https://developer.apple.com/forums/thread/126277
- Yousician 설정: https://support.yousician.com/hc/en-us/articles/201723651-Choosing-your-set-up-for-guitar
- Rocksmith+ 오디오: https://www.ubisoft.com/en-ca/game/rocksmith/plus/news-updates/1Zcwvdcw0IwhBEYoCGCQtt/rocksmith-dev-diary-february-2022-audio-updates
- Android 오디오 지연: https://source.android.com/docs/core/audio/latency/app , https://developer.android.com/games/sdk/oboe/low-latency-audio
- Android 프로 오디오 요건: https://android.googlesource.com/platform/compatibility/cdd/+/refs/tags/aml_tz3_312511010/5_multimedia/5_10_professional-audio.md
- iOS 지연(Overloud): https://overloud.com/node/325 , Apple USB 오디오: https://developer.apple.com/tutorials/data/documentation/technotes/tn3190-usb-audio-device-design-considerations.md
- iPhone 16 USB-C 보고: https://discussions.apple.com/thread/256097027
- Web MIDI 지원: https://caniuse.com/midi
- RN MIDI: https://github.com/motiz88/react-native-midi , https://expo.dev/blog/building-a-midi-over-bluetooth-app-using-expo-modules
- Fishman TriplePlay: https://www.guitarworld.com/gear/review-fishmans-tripleplay-connect-is-the-most-affordable-and-easy-to-use-guitar-synth-system-around
- Basic Pitch: https://engineering.atspotify.com/meet-basic-pitch/ , https://github.com/spotify/basic-pitch-ts
- Simply Guitar 인식 개선 문서: https://guitar-help.hellosimply.com/en/articles/5135082-improve-note-recognition-in-simply-guitar
- Expo 실시간 오디오: https://expo.dev/blog/real-time-audio-processing-with-expo-and-native-code
- react-native-audio-api: https://docs.swmansion.com/react-native-audio-api/docs/fundamentals/introduction
- expo-precision-metronome: https://www.pkgstats.com/pkg:expo-precision-metronome
- 간격 효과(피아노): https://pmc.ncbi.nlm.nih.gov/articles/PMC5553926
- 간격/인터리빙 음악 연구: https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01251/full
- Berklee 오디션: https://college.berklee.edu/node/1035892 , https://college.berklee.edu/node/2455311
- Fender Songs: https://www.musicbusinessworldwide.com/fender-partners-with-apple-music-on-subscription-app-fender-songs/
- Uberchord–Universal: https://www.musicradar.com/news/guitars/uberchord-guitar-learning-app-adds-universal-music-songs-644702
- 원격 합주 비교: https://en.wikipedia.com/wiki/Comparison_of_Remote_Music_Performance_Software , https://www.makingmusic.org.uk/node/15462
- 코드 인식 연구: https://arxiv.org/abs/2512.22621v1 , https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7663498/
