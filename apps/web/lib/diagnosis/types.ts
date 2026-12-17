export type Item = {
  key: string;
  drillId: string | null;
  sessionId: string | null;
  part: string;
  category: string | null; // 문법 세부 분류
  at: string;
  question: string;
  context: string | null;
  myAnswer: string | null;
  correctAnswer: string | null;
  explanation: string | null;
  correct: boolean;
  seconds: number | null;
  timeEstimated: boolean;
  tags: string[] | null; // null = 아직 분석 안 함
};

export type Diagnosis = {
  studentId: string;
  studentName: string;
  items: Item[];
  /** 파트별 학원 전체 풀이 시간 중앙값(초) */
  peerSeconds: Record<string, number>;
};

export type Remediation = {
  id: string;
  card_key: string;
  title: string;
  cause: string;
  status: 'practice' | 'test' | 'resolved' | 'failed';
  practice_ids: string[];
  test_ids: string[];
  practice_score: number | null;
  test_score: number | null;
  test_open_at: string | null;
  created_at: string;
};
