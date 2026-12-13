# 작문·리스닝 자체 교재 맵 (초안 — 2026-11-16)

> 상태: **초안. 구현 전 확인 필요한 항목은 ❓로 표시.** 기본 가정: 대상=TOEFL 학생(우선), 유닛=설명→연습→과제, 작문=단어·구→단문→복문·중문 단계.
> 방향: 시중 교재 의존에서 **자체 콘텐츠 중심**으로(장기 목표). 기존 시험 모듈(Writing 2026 / Listening 2026)과는 별개의 "교재(커리큘럼)" 층이다.

## 1. 한 줄 요약
교재 = **레벨 → 유닛 → 활동**의 3단 구조. 유닛 하나는 "배우기 → 따라 하기 → 드릴 → 확인 → 과제"로 흐르고, 활동은 이미 있는 엔진(문법 레슨, Hi-내신 배열 드릴, Speaking 드릴, Listening 플레이어)을 재사용한다.

## 2. 이미 있는 재료 (새로 만들지 않고 연결)
| 필요한 것 | 이미 있는 것 |
|---|---|
| 설명/판서/음성 강의 | 문법 엔진 레슨(`/student/grammar`, 판서+TTS, 초안→검수→확정) |
| 청크 배열 → 문장 만들기 | Hi-내신 `translation_arrange`/`writing_arrange` 드릴, Writing 2026 `drill` (청크 배열→한영 작문) |
| 말하기로 체화 | Speaking 드릴(따라 말하기, 듣고 타이핑, 한글 보고 말하기) |
| 리스닝 재생·문항 | Listening 2026 플레이어(Choose a Response, Talk), TTS 오디오 생성 |
| 첨삭/리뷰 | Writing 리뷰(초안→검수→공개, 비용 통제) |
| 배정/진행 | 배정 시스템(`test_assignments`), 배지, 배정 캘린더 |
| 단어 연결 | vocab_sets/words (교재 유닛에 단어세트 연결) |

## 3. 작문 교재 (Writing)
### 레벨 (사용자 구상 "단어→구→단문→복문→중문", 이후 단락/TOEFL 유형)
| 레벨 | 단위 | 핵심 활동 | TOEFL 연결 |
|---|---|---|---|
| W1 | 단어·구 | 상황별 단어/구 **말하기**로 체화(Speaking 드릴) | — |
| W2 | 단문 | 구 → 문장 조합(청크 배열), 한영 | Build a Sentence |
| W3 | 복문 | 접속사·관계사로 두 문장 잇기, 문장 늘리기 | Build a Sentence 고난도 |
| W4 | 중문·단락 | 문장 연결·논리 흐름, 3~5문장 단락 | Email |
| W5 | 글 | 의견·이유·예시 구조의 글 | Discussion |
### 유닛 모양 (W2 예시)
1. 배우기(2~3분 강의): 핵심 패턴 1개 + 한글 해석 필수(판서 규칙 준수)
2. 따라 말하기 → 듣고 따라 쓰기
3. 청크 배열 → 한영 작문 드릴(자동 채점)
4. 확인 문제 5~8개
5. 과제: 내 문장 2개 쓰기(선생님 확인 or 자동 피드백) ❓
### ❓ 확정 필요
- 사용자의 "디테일(왜 revolutionary인지)"이 아직 미공개 — 이 부분이 W1~W3 활동 설계를 바꿀 수 있음.

## 4. 리스닝 교재 (Listening)
### 레벨
| 레벨 | 초점 | 활동 |
|---|---|---|
| L1 | 소리 인식 | 연음·축약·강세, 받아쓰기(재청취 감점) |
| L2 | 짧은 대화 응답 | Choose a Response(상황별 적절한 응답) |
| L3 | 대화 이해 | 중요 정보·의도 파악, 메모 |
| L4 | 강의/Talk | 구조 파악, 요약, 추론 |
### 유닛 모양
1. 듣기 전: 상황/핵심 표현 소개(단어세트 연결)
2. 듣기(1회→스크립트 가림 → 2회) → 문항
3. 스크립트 보며 분석(끊어 읽기, 연음 표시) → 섀도잉(Speaking 드릴 재사용)
4. 오답 복습 + 핵심 표현 단어시험
### ❓ 확정 필요
- 오디오는 TTS(ElevenLabs/기존 생성 파이프라인)로 충분한지, 원어민 녹음이 필요한지.
- 기존 문제 은행(Listening 2026)의 문항을 교재 유닛에 끌어다 쓸지, 교재 전용으로 새로 만들지.

## 5. 데이터 모델 (제안)
- `exam_tracks` (code, name, skills[], rubric JSON) — 시험 확장용(5-1)
- `course_levels` (skill: writing|listening, code: W1.., order, track_code null=공통 기초)
- `course_units` (level_id, order, title_ko, objective, vocab_set_id?, status: draft|reviewed|published)
- `course_activities` (unit_id, order, kind: lesson|shadow|arrange|dictation|listen_quiz|quiz|assignment, ref_type/ref_id → 기존 엔진 콘텐츠 or inline JSON)
- `student_course_progress` (student_id, unit_id, activity_id, status, score, attempts)
- 콘텐츠 공통 규칙: **초안 → 검수 → 확정**(문법 레슨과 동일), 학생 화면에 "AI" 표기 금지, 비용은 `ai_usage_logs`에 기록.

## 5-1. 시험 확장 구조 (TOEFL 외 인증 시험 — 2026-11-16 추가 요구)
핵심 원칙: **레벨·유닛은 "기술(skill)" 기준으로 시험 중립**으로 만들고, 시험은 그 위에 얹는 **트랙(track)** 으로 둔다. TOEFL 전용 코드를 유닛 본문에 박지 않는다.
- `exam_tracks` (code: toefl|ielts|toeic|csat…, 이름, 지원 skill 목록) — 시험은 데이터로만 추가.
- 유닛에 `exam_tags[]`(어느 시험에 관련되는지)와 `exam_format`(시험별 문항 형식 매핑)을 둔다.
  - 예: L2 "짧은 응답" 유닛 → TOEFL=Choose a Response, TOEIC=Part 2 질의응답, 수능=대의/응답 유형.
  - 예: W4/W5 → TOEFL=Email·Discussion, IELTS=Task 1·2, TOEIC=Writing 문항.
- 학생은 **공통 기초 레벨(시험 무관) → 시험 트랙 레벨** 순으로 진행. 트랙 레벨은 같은 활동 종류(`kind`)를 시험 형식 콘텐츠로 채운 것.
- 시험 형식 차이는 `course_activities.kind`와 문항 JSON 스키마(`format`)로 흡수: 새 시험 = 새 `format` 값 + 콘텐츠, 코드 분기는 렌더러 레지스트리 한 곳.
- 오디오는 시험별 속도·억양 기준이 달라서 `audio_spec`(속도, 화자 수, 소음/억양) 필드를 활동에 둔다.
- 채점 기준(루브릭)도 트랙별로 분리: 작문 첨삭 루브릭은 `exam_tracks.rubric`을 참조.
- ❓ 우선 확장 대상 시험(IELTS/TOEIC/수능 등)과 순서는 나중에 정하고, **지금은 구조만 열어 둔다**(TOEFL 트랙 1개로 시작).

## 6. 학생·선생님 화면
- 학생: `/student/course`(내 교재) → 레벨 지도 → 유닛 → 활동 순서대로. 오늘 할 일 카드에 "다음 유닛" 표시.
- 선생님: `/teacher/course`(진도·막힌 유닛) + 배정(학생/반 단위로 유닛 열기).
- 관리자: 유닛 초안 생성/검수/확정(문법 엔진 관리 화면 패턴).

## 7. 구현 단계 (제안)
1. **P1 뼈대**: 테이블 + 학생 교재 화면(레벨→유닛→활동 목록) + 진행 저장. 활동은 기존 엔진 링크로 연결만.
2. **P2 작문 W2 시범 유닛 3개**: 레슨(확정) + 청크 배열 드릴 + 확인 문제를 직접 작성해 end-to-end 검증.
3. **P3 리스닝 L2 시범 유닛 3개**: Choose a Response 유닛(오디오 생성 포함).
4. **P4 선생님 화면/배정/진도**.
5. **P5 콘텐츠 대량 생성(초안→검수)** 파이프라인, 나머지 레벨.

## 8. 위험·원칙
- 한 번에 레벨 전체를 만들지 말고 **시범 유닛으로 검증 후 확장**.
- 문항 정답 위치 균형·보기 품질 규칙(Listening Choose a Response 보강 항목)을 콘텐츠 생성 단계에 먼저 반영.
- 스키마 변경 포함: 마이그레이션은 파일만 만들고 **적용은 사용자 승인 후**.
