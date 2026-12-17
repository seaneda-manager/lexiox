// 진단에서 쓰는 분류표. 오류 종류·설명·보완 방법은 여기 한 곳에서 고친다.

export const PART_LABEL: Record<string, string> = {
  vocab: '단어',
  structure_svo: '구조 분석',
  translation_arrange: '해석 배열',
  translation: '해석',
  translation_choice: '해석 확인',
  fill_blank: '빈칸',
  writing_arrange: '작문 배열',
  writing: '작문',
  grammar_choice: '문법',
  vocab_test: '단어 시험',
};
export const PART_ORDER = Object.keys(PART_LABEL);

export type ErrorTag = { label: string; hint: string; fix: string };

/** 해석 오류 목록 (학생 해석을 이 코드로 분류한다) */
export const TRANSLATION_ERRORS: Record<string, ErrorTag> = {
  TENSE: { label: '시제 틀림', hint: '과거·현재·완료·진행을 다르게 옮김', fix: '동사에 먼저 표시하고 시제를 말한 뒤 해석' },
  SKIPPED: { label: '대강 해석', hint: '핵심 내용을 빼거나 뭉뚱그려 옮김', fix: '생각단위로 끊고 단위마다 빠짐없이 옮기기' },
  ORDER: { label: '직역·구조 안 됨', hint: '단어 뜻만 이어 붙여 문장 구조가 뒤섞임', fix: '끊어읽기 → 직역 → 자연스러운 해석 순서로 연습' },
  SUBJ_VERB: { label: '주어·동사 못 찾음', hint: '긴 주어나 삽입어구에서 주어/동사를 잘못 잡음', fix: '문장마다 주어·동사 먼저 찾기' },
  RELATIVE: { label: '관계사절', hint: '관계대명사·관계부사절의 수식 대상을 잘못 연결', fix: '선행사에 화살표 긋고 절 단위 해석' },
  PARTICIPLE: { label: '분사·분사구문', hint: '능동/수동 의미나 분사구문의 논리를 잘못 옮김', fix: '분사의 주어를 찾아 능동/수동 확인' },
  VERBAL: { label: 'to부정사·동명사', hint: '용법(명사·형용사·부사)을 잘못 옮김', fix: '문장 안에서 맡은 역할부터 판별' },
  PASSIVE: { label: '수동태', hint: '주체와 대상을 거꾸로 옮김', fix: '누가 무엇을 당했는지 먼저 표시' },
  CONNECTOR: { label: '접속사·연결 논리', hint: '원인·결과·양보·대조 관계를 잘못 옮김', fix: '접속사 뜻을 정리하고 앞뒤 관계 말하기' },
  CONDITIONAL: { label: '가정법·조건', hint: '가정의 의미를 사실처럼 옮김', fix: '가정법 시제와 실제 의미 짝 연습' },
  NEGATION: { label: '부정·비교', hint: '부정, 이중부정, 비교 표현을 반대로 옮김', fix: '부정어·비교어에 표시하고 해석' },
  REFERENCE: { label: '지시어', hint: 'it, this, they 등이 가리키는 것을 잘못 잡음', fix: '지시어마다 가리키는 말 적기' },
  WORD: { label: '단어 뜻', hint: '단어를 모르거나 문맥에 안 맞는 뜻 선택', fix: '틀린 단어 복습 후 같은 문장 재해석' },
};

export const CAUSES = ['어휘', '개념 모름', '혼동', '구문', '함정', '시간', '부주의'] as const;
export type Cause = (typeof CAUSES)[number];

export const PRESCRIPTION: Record<Cause, string> = {
  어휘: '틀린 단어 복습 → 뜻·철자 drill → 확인 시험',
  '개념 모름': '해당 문법 설명 다시 듣기 → 기본 drill → 새 문장 시험',
  혼동: '헷갈리는 두 개념 비교 설명 → 구별 drill → 섞은 시험',
  구문: '주어·동사 찾기와 끊어읽기 → 해석 drill → 새 문장 시험',
  함정: '오답 보기의 함정 설명 → 같은 유형 drill → 새 지문 시험',
  시간: '풀이 순서 정리 → 시간을 재며 drill → 시험',
  부주의: '풀고 나서 확인할 것 정하기 → 짧은 drill → 시험',
};
