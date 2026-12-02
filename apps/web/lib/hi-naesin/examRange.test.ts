import { describe, expect, it } from 'vitest';
import { locatePassage, matchRange, parseNumberList, type RangeItem } from './examRange';

const book = (id: string, book_unit: string, title = '', question_number: number | null = null) =>
  locatePassage({ id, source_type: 'external_book', book_name: 'B', book_unit, title, question_number });

describe('locatePassage', () => {
  it.each([
    ['Unit 09 - 3번', '', 'Unit 9', 3],
    ['Unit7-Practice01', '', 'Unit 7', 1],
    ['U3-05', '', 'Unit 3', 5],
    ['Ch.2 QN 29 – 06번', '', 'Ch.2 QN 29', 6],
    ['W1-D4 03', '', 'Week1-Day4', 3],
    ['Unit12', '[01] The Paradox', 'Unit 12', 1],
    ['Unit12', 'P07 The Neuroscience', 'Unit 12', 7],
    ['Unit6-11', '', 'Unit 6', 11],
    ['Unit4', '수능스타트 Unit4 - 05 Aristotle', 'Unit 4', 5],
  ])('%s / %s', (unit, title, wantUnit, wantNumber) => {
    const p = book('x', unit, title);
    expect([p.unit, p.number, p.estimated]).toEqual([wantUnit, wantNumber, true]);
  });
  it('question_number 가 있으면 그대로 쓴다', () => {
    const p = book('x', 'Unit 2 - 05번', '', 8);
    expect([p.number, p.estimated]).toEqual([8, false]);
  });
  it('모의고사 제목의 번호', () => {
    const p = locatePassage({ id: 'm', source_type: 'mock_exam', exam_year: 2026, exam_month: 7, title: '2026-6-고1-31 The Cumulative' });
    expect(p.number).toBe(31);
  });
  it('번호가 없으면 null', () => {
    expect(book('x', 'Unit8', 'Dolphin and I').number).toBeNull();
  });
});

describe('parseNumberList / matchRange', () => {
  it('범위 표기', () => {
    expect([...parseNumberList('1, 3, 5-7, 9번, abc')]).toEqual([1, 3, 5, 6, 7, 9]);
  });
  const list = [book('a', 'Unit1 - 1번'), book('b', 'Unit1 - 2번'), book('c', 'Unit2 - 3번'), book('d', 'Unit1', 'no number')];
  const item = (over: Partial<RangeItem>): RangeItem => ({ groupKey: 'bk:B', units: [], mode: 'all', list: '', ...over });
  it('홀수: 번호 없는 지문은 따로', () => {
    const r = matchRange(list, [item({ mode: 'odd' })]);
    expect(r.matched.map((p) => p.id)).toEqual(['a', 'c']);
    expect(r.unnumbered.map((p) => p.id)).toEqual(['d']);
  });
  it('단원 + 짝수, 여러 항목은 합친다', () => {
    const r = matchRange(list, [item({ units: ['Unit 1'], mode: 'even' }), item({ units: ['Unit 2'], mode: 'list', list: '3' })]);
    expect(r.matched.map((p) => p.id)).toEqual(['b', 'c']);
  });
});
