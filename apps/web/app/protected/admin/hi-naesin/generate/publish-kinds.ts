// 범위 일괄 공개 대상

export const PUBLISH_KINDS = [
  { key: 'passages', label: '지문', table: 'hi_naesin_passages', column: 'id' },
  { key: 'drills', label: '드릴', table: 'hi_naesin_drills', column: 'passage_id' },
  { key: 'variants', label: '변형문제', table: 'hi_naesin_variant_questions', column: 'passage_id' },
  { key: 'writing', label: '서술형·시험형 서답', table: 'hi_naesin_writing_targets', column: 'passage_id' },
] as const;

export type PublishKind = (typeof PUBLISH_KINDS)[number]['key'];
