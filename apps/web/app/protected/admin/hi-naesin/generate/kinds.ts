// 범위 생성에서 고를 수 있는 드릴. types = 이미 있는지 확인할 drill_type / question_type

export const DRILL_KINDS = [
  { key: 'writing_target', label: '서술형 예상 문장 (해석·해설·영작)', table: 'target', types: [] as string[] },
  { key: 'exam_writing', label: '시험형 서답 (바꿔 쓴 배열 · 조건 요약 영작)', table: 'target', types: [] as string[] },
  { key: 'basic', label: '단어 · 빈칸 · 지문 배열', table: 'drill', types: ['fill_blank', 'vocab'] },
  { key: 'thought', label: '해석 · 작문 (배열/3지선다 포함)', table: 'drill', types: ['translation', 'translation_arrange', 'translation_choice', 'writing', 'writing_arrange'] },
  { key: 'grammar', label: '어법 · 연결어 고르기', table: 'drill', types: ['grammar_choice'] },
  { key: 'reference', label: '지칭 추론', table: 'drill', types: ['identify_categorize'] },
  { key: 'analysis', label: '문장 구조 분석', table: 'drill', types: ['structure_svo'] },
] as const;

export type DrillKey = (typeof DRILL_KINDS)[number]['key'];
