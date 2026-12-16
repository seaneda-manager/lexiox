// Hi-내신 drill 진도/완료 판정에 쓰는 공용 값.
// 풀이 화면이 실제로 보여주는 유형만 세어야 "완료"가 가능해진다.
export const PLAYABLE_DRILL_TYPES = [
  'vocab', 'structure_svo', 'translation_arrange', 'translation', 'translation_choice',
  'fill_blank', 'writing_arrange', 'writing', 'grammar_choice',
] as const;

/** PostgREST 는 한 번에 최대 1000행만 주므로 끝까지 나눠 읽는다. */
export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const SIZE = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += SIZE) {
    const { data, error } = await page(from, from + SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < SIZE) return rows;
  }
}
