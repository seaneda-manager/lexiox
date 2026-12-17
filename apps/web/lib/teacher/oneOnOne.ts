// 1:1 로그에서 고르는 값. 문구를 한 곳에서 관리한다.
export const CORRECTED = [
  { value: 'yes', label: '교정됨' },
  { value: 'partial', label: '부분 교정' },
  { value: 'no', label: '아직' },
] as const;
export type Corrected = (typeof CORRECTED)[number]['value'];

export const ACTIONS = [
  '엑스트라 drill',
  '문제 추가 풀이',
  '깜지',
  '개념 설명 다시',
  '단어 재시험',
  '해석 재점검',
  '숙제로 추가',
  '다음 수업에 재확인',
] as const;

export type LogItem = { title: string; corrected: Corrected | null; actions: string[]; note: string };
export type OneOnOneLog = { id: string; log_date: string; items: LogItem[]; memo: string | null };

export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
