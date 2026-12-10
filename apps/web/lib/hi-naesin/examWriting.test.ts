import { describe, expect, it } from 'vitest';
import { conditionProblems, derivedFrom, matchGiven, publicBlanks, toExamDraft } from './examWriting';

const S = 'People can be placed in a creative state by acting out figures of speech.';
const P = `Movement matters. ${S} Researchers tested this.`;
const answer = 'physically acting out creative expressions can put people in a creative mindset';
const chunks = ['physically', 'acting out', 'creative expressions', 'can', 'put', 'people', 'in', 'a creative mindset'];
const rewrite = { kind: 'rewrite', sourceIndex: 1, translationKo: '뜻', blanks: [{ answer, given: chunks }] };

const cond = {
  kind: 'cond',
  frame: 'Trying this often {A}, as each solution may {B}.',
  translationKo: '뜻',
  blanks: [
    { answer: 'can prove ineffective and even worsen the situation', given: ['and', 'worse', 'effective', 'the situation', 'can', 'prove', 'even'] },
    { answer: 'end up generating further complications', given: ['complicate', 'generate', 'end', 'up', 'further'] },
  ],
};

describe('derivedFrom / matchGiven', () => {
  it.each([['generating', 'generate'], ['complications', 'complicate'], ['ineffective', 'effective'], ['worsen', 'worse'], ['allows', 'allow'], ['generous', 'generosity'], ['donations', 'donate']])(
    '%s ← %s', (w, b) => expect(derivedFrom(w, b)).toBe(true));
  it('무관한 단어는 대응하지 않는다', () => {
    expect(derivedFrom('problem', 'prove')).toBe(false);
    expect(derivedFrom('under', 'up')).toBe(false);
  });
  it('못 쓴 제시어와 남은 단어', () => {
    expect(matchGiven('allows us to perform', ['us', 'allow', 'perform', 'little'])).toEqual({ unused: ['little'], extra: ['to'] });
  });
});

describe('toExamDraft', () => {
  it('rewrite: 지문의 대상 문장을 빈칸으로 만든다', () => {
    const d = toExamDraft(rewrite, P, ['Movement matters.', S])!;
    expect(d.exam.context).toContain('________');
    expect(d.exam.context).not.toContain(S);
    expect(d.exam.blanks[0].wordCount).toBe(12);
  });
  it('rewrite: 원문 그대로거나 어구가 정답과 다르면 버린다', () => {
    expect(toExamDraft({ ...rewrite, blanks: [{ answer: S, given: S.split(' ') }] }, P, ['x', S])).toBeNull();
    expect(toExamDraft({ ...rewrite, blanks: [{ answer, given: chunks.slice(1) }] }, P, ['x', S])).toBeNull();
  });
  it('cond: 파생·접두어를 허용하고 단어 수를 센다', () => {
    const d = toExamDraft(cond, P, [])!;
    expect(d.exam.blanks.map((b) => b.wordCount)).toEqual([8, 5]);
    expect(d.sentenceEn).toBe('Trying this often can prove ineffective and even worsen the situation, as each solution may end up generating further complications.');
  });
  it('cond: 제시어에 없는 내용어가 필요하면 버린다', () => {
    expect(toExamDraft({ ...cond, blanks: [cond.blanks[0], { answer: 'end up generating many further complications', given: cond.blanks[1].given }] }, P, [])).toBeNull();
  });
  it('cond: 기능어가 2개 넘게 필요하면 나머지는 제시어에 더한다', () => {
    const d = toExamDraft({ ...cond, frame: 'It {A}.', blanks: [{ answer: 'could have been a risk to the fund', given: ['risk', 'funding', 'danger'].slice(0, 2).concat('been') }] }, P, [])!;
    expect(d.exam.blanks[0].given.length).toBeGreaterThan(3);
  });
  it('cond: 한글 요약문은 버린다', () => {
    expect(toExamDraft({ ...cond, frame: '이 방법은 {A}, 그리고 {B}.' }, P, [])).toBeNull();
  });
  it('학생용 데이터에는 정답이 없다', () => {
    const d = toExamDraft(cond, P, [])!;
    expect(JSON.stringify(publicBlanks('cond', d.exam, 's'))).not.toContain('worsen');
  });
});

describe('conditionProblems', () => {
  const d = toExamDraft(cond, P, [])!;
  it('정답은 통과', () => {
    expect(conditionProblems('cond', d.exam.blanks[1], 'end up generating further complications')).toEqual([]);
  });
  it('단어 수와 빠진 제시어를 알려준다', () => {
    expect(conditionProblems('cond', d.exam.blanks[1], 'end up generating complications')).toHaveLength(2);
  });
  it('rewrite 는 어형 변화를 허용하지 않는다', () => {
    const r = toExamDraft(rewrite, P, ['x', S])!;
    expect(conditionProblems('rewrite', r.exam.blanks[0], answer.replace('put', 'puts'))).toHaveLength(1);
  });
});
