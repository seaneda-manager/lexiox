import { describe, expect, it } from 'vitest';
import { BUILTIN_FORMATS, checkFormat, expandSlots, formatTotals, parseRows } from './format';
import { planBlueprint, type PlanPassage } from './blueprint';
import { answerDistribution, balanceAnswers, itemFromVariant, itemFromWriting, toExamQuestion, type MockItem } from './items';
import { applyFirstLetter, buildInsertion } from './made';
import { applyFix, parseReview, plainMarks, reviewHash } from './reviewCore';

const sinsong = BUILTIN_FORMATS[0];

describe('format', () => {
  it('신송고 기본 형식은 객관식 25(82점) + 서답 4(18점)', () => {
    expect(formatTotals(sinsong.rows)).toEqual({ mcCount: 25, writtenCount: 4, mcPoints: 82, writtenPoints: 18, totalPoints: 100 });
    expect(checkFormat(sinsong)).toEqual({ errors: [], warnings: [] });
  });

  it('펼치면 객관식이 먼저, 서답형은 26번부터 "서답 1"', () => {
    const slots = expandSlots(sinsong.rows);
    expect(slots).toHaveLength(29);
    expect(slots[0]).toMatchObject({ number: 1, label: '1', kind: 'title', points: 3 });
    expect(slots[25]).toMatchObject({ number: 26, label: '서답 1', kind: 'first_letter' });
    expect(slots[28]).toMatchObject({ number: 29, label: '서답 4', kind: 'cond2', points: 6 });
  });

  it('서답형을 객관식 사이에 적어도 뒤로 보낸다', () => {
    const slots = expandSlots([{ kind: 'rewrite', count: 1, points: 4 }, { kind: 'topic', count: 2, points: 3 }]);
    expect(slots.map((s) => s.label)).toEqual(['1', '2', '서답 1']);
  });

  it('parseRows 는 잘못된 행을 버린다', () => {
    expect(parseRows([{ kind: 'topic', count: '2', points: 3.25 }, { kind: 'nope', count: 1, points: 3 }, { kind: 'fact', count: 0, points: 3 }]))
      .toEqual([{ kind: 'topic', count: 2, points: 3.3 }]);
  });

  it('총점이 100이 아니면 경고', () => {
    expect(checkFormat({ schoolName: 'A고', name: 'x', rows: [{ kind: 'topic', count: 1, points: 3 }] }).warnings[0]).toContain('3점');
  });
});

describe('blueprint', () => {
  const p = (id: string, pool: PlanPassage['pool'] = {}, sentenceCount = 10): PlanPassage => ({ id, label: id, sentenceCount, pool });

  it('지문 하나에 한 문항, 풀이 있는 지문을 먼저', () => {
    const slots = expandSlots([{ kind: 'topic', count: 1, points: 3 }, { kind: 'grammar', count: 1, points: 3 }]);
    const rows = planBlueprint(slots, [p('a', { grammar: 1 }), p('b', { topic: 1 }), p('c')], { onePassagePerQuestion: true });
    expect(rows.map((r) => [r.kind, r.passageId, r.fromPool])).toEqual([['topic', 'b', true], ['grammar', 'a', true]]);
  });

  it('지문이 모자라면 경고하고 다시 쓰되 같은 종류는 겹치지 않는다', () => {
    const slots = expandSlots([{ kind: 'topic', count: 2, points: 3 }, { kind: 'fact', count: 1, points: 3 }]);
    const rows = planBlueprint(slots, [p('a'), p('b')], { onePassagePerQuestion: true });
    expect(rows.filter((r) => r.warning)).toHaveLength(1);
    const topicIds = rows.filter((r) => r.kind === 'topic').map((r) => r.passageId);
    expect(new Set(topicIds).size).toBe(2);
  });

  it('문장이 적은 지문에는 삽입을 내지 않는다', () => {
    const rows = planBlueprint(expandSlots([{ kind: 'insertion', count: 1, points: 3 }]), [p('short', {}, 4)], { onePassagePerQuestion: true });
    expect(rows[0].passageId).toBeNull();
  });
});

const slot = { number: 3, label: '3', kind: 'topic' as const, points: 3.2, passageId: 'p1' };
const choices = (correct: number, texts = ['a', 'b', 'c', 'd', 'e']) =>
  texts.map((text, i) => ({ order_index: i + 1, text, is_correct: i === correct }));

describe('items', () => {
  it('보기형 변형문제를 시험 문항으로', () => {
    const item = itemFromVariant({
      id: 'v1', question_type: 'topic_ko', explanation: '해설',
      payload: { passage: 'Passage.', choiceNotes: ['n1', 'n2', 'n3', 'n4', 'n5'] }, choices: choices(2),
    }, slot)!;
    expect(item.movable).toBe(true);
    const q = toExamQuestion(item);
    expect(q.options?.[2]).toBe('③ c');
    expect(q.answer).toBe('③');
    expect(q.question).toContain('[3.2점]');
    expect(q.explanation).toContain('③ n3');
  });

  it('밑줄 번호형은 보기가 번호뿐이고 위치를 옮기지 않는다', () => {
    const item = itemFromVariant({
      id: 'v2', question_type: 'grammar_error', explanation: '', payload: { markedPassage: '⟦1|a⟧ ⟦2|b⟧' },
      choices: choices(4, ['①', '②', '③', '④', '⑤']),
    }, { ...slot, kind: 'grammar' })!;
    expect(item.movable).toBe(false);
    expect(toExamQuestion(item).options).toEqual(['①', '②', '③', '④', '⑤']);
  });

  it('정답 위치를 고르게 맞춘다', () => {
    const base = itemFromVariant({ id: 'v', question_type: 'fact', explanation: '', payload: { passage: 'x' }, choices: choices(0) }, { ...slot, kind: 'fact' })!;
    const items: MockItem[] = Array.from({ length: 10 }, (_, i) => ({ ...base, number: i + 1 }));
    const balanced = balanceAnswers(items, 3);
    expect(answerDistribution(balanced)).toEqual([2, 2, 2, 2, 2]);
    // 정답 텍스트는 그대로 따라간다
    balanced.forEach((it) => expect(it.options![it.correct!].text).toBe('a'));
  });

  it('조건영작 (A)(B)', () => {
    const item = itemFromWriting({
      id: 'w1', kind: 'cond', sentence_en: '', translation_ko: '뜻', reason: null,
      payload: { exam: { context: 'Text.', frame: 'It can {A} and {B}.', blanks: [
        { label: 'A', answer: 'prove ineffective', given: ['prove', 'effective'], wordCount: 2 },
        { label: 'B', answer: 'end up generating', given: ['end', 'up', 'generate'], wordCount: 3 },
      ] } },
    }, { ...slot, label: '서답 4', kind: 'cond2' })!;
    const q = toExamQuestion(item);
    expect(q.type).toBe('서술형');
    expect(q.question.startsWith('[서답 4]')).toBe(true);
    expect(q.question).toContain('(B) 제시어: end, up, generate');
    expect(q.answer).toBe('(A) prove ineffective  /  (B) end up generating');
    expect(q.passageText).toContain('(A) ________');
  });
});

describe('made', () => {
  const sents = [
    'Teamwork matters in every field.',
    'People often assume that talent alone wins.',
    'Yet research says otherwise.',
    'However, groups that share information outperform stars working alone in most studies.',
    'They also recover faster from mistakes.',
    'Managers should therefore reward cooperation.',
    'In the end, the team is the real star.',
  ];

  it('문장 삽입: 빠진 자리가 목표 번호에 온다', () => {
    for (const pos of [1, 3, 5]) {
      const r = buildInsertion(sents, pos)!;
      expect(r.given).toContain('However, groups');
      expect(r.body).not.toContain('However, groups');
      expect((r.body.match(/\( [①②③④⑤] \)/g) ?? []).length).toBe(5);
      const marker = ['①', '②', '③', '④', '⑤'][r.correct];
      expect(r.body).toContain(`Yet research says otherwise. ( ${marker} ) They also`);
    }
  });

  it('문장 삽입: 문장이 적으면 만들지 않는다', () => {
    expect(buildInsertion(sents.slice(0, 5), 1)).toBeNull();
  });

  it('첫 철자: 단서 표현을 바꾸고 정답 단어가 남으면 실패', () => {
    const text = 'Knowledge accumulated over years. This accumulation shapes us.';
    expect(applyFirstLetter(text, 'accumulated', [{ from: 'accumulation', to: 'build-up' }]))
      .toEqual({ body: 'Knowledge a____________ over years. This build-up shapes us.', answer: 'accumulated' });
    expect(applyFirstLetter('It grew and grew.', 'grew')).toBeNull();
  });
});

describe('ordering without choices', () => {
  it('드래그용 순서 문제에 라벨을 섞어 5지선다를 만든다', () => {
    const item = itemFromVariant({
      id: 'abc', question_type: 'text_ordering', explanation: null, choices: [],
      payload: { fixedSegment: { text: 'F.' }, correctOrder: ['A', 'B', 'C'],
        segments: [{ id: 'A', text: 'one.' }, { id: 'B', text: 'two.' }, { id: 'C', text: 'three.' }] },
    }, { ...slot, kind: 'ordering' })!;
    expect(item.options).toHaveLength(5);
    expect(new Set(item.options!.map((o) => o.text)).size).toBe(5);
    const answer = item.options![item.correct!].text;
    expect(answer).not.toBe('(A) - (B) - (C)');
    // 정답 순서대로 읽으면 원래 글
    const labels = answer.match(/[ABC]/g)!;
    const byLabel = Object.fromEntries(item.body.split('\n\n').slice(1).map((s) => [s[1], s.slice(4)]));
    expect(labels.map((l) => byLabel[l]).join(' ')).toBe('one. two. three.');
  });
});

describe('root clue', () => {
  it('같은 어근 단어가 남으면 단서로 본다', async () => {
    const { hasRootClue } = await import('./made');
    expect(hasRootClue('belief went up as a function of r____. repeated statements', 'repetition')).toBe(true);
    expect(hasRootClue('belief went up as a function of r____.', 'repetition')).toBe(false);
  });
});

describe('감수 (reviewCore)', () => {
  const mc: MockItem = {
    number: 5, label: '5', kind: 'title', points: 3, passageId: 'p', source: { table: 'variant', id: 'v1' },
    stem: '제목?', body: 'Text ⟦2|here⟧ and ⟦0|there⟧.', options: ['a', 'b', 'c', 'd', 'e'].map((text) => ({ text })),
    correct: 1, movable: true, explanation: 'x',
  };
  it('보기 순서가 바뀌어도 해시가 같다', () => {
    const swapped = { ...mc, options: ['b', 'a', 'c', 'd', 'e'].map((text) => ({ text })), correct: 0 };
    expect(reviewHash(swapped)).toBe(reviewHash(mc));
    expect(reviewHash({ ...mc, correct: 2 })).not.toBe(reviewHash(mc));
  });
  it('밑줄 표기', () => { expect(plainMarks(mc.body)).toBe('Text ②[here] and [there].'); });
  it('수정안은 텍스트로 기억해 섞인 순서에도 적용된다', () => {
    const r = parseReview({ verdict: 'bad', issues: [{ level: 'bad', text: '복수정답' }], fix: { options: ['a', 'b2', 'c', 'd', 'e'], correct: 2 } }, mc, 'h')!;
    expect(r.fix).toEqual({ optionEdits: [{ old: 'b', new: 'b2' }], correctText: 'b2' });
    const swapped = { ...mc, options: ['b', 'a', 'c', 'd', 'e'].map((text) => ({ text })), correct: 0 };
    const out = applyFix(swapped, r.fix!)!;
    expect(out.options!.map((o) => o.text)).toEqual(['b2', 'a', 'c', 'd', 'e']);
    expect(out.correct).toBe(0);
    expect(out.edited).toBe(true);
  });
  it('문제 없으면 ok, 위치 고정 문항은 번호로 정답만 바꾼다', () => {
    expect(parseReview({ verdict: 'warn', issues: [], fix: null }, mc, 'h')!.verdict).toBe('ok');
    const fixedPos = { ...mc, movable: false, options: ['', '', '', '', ''].map((text) => ({ text })) };
    const r = parseReview({ verdict: 'bad', issues: [{ level: 'bad', text: 'x' }], fix: { options: ['1', '2', '3', '4', '5'], correct: 4 } }, fixedPos, 'h')!;
    expect(r.fix).toEqual({ correctIndex: 3 });
    expect(applyFix(fixedPos, r.fix!)!.correct).toBe(3);
  });
  it('요약 조건영작은 요약문을 바꾼다', () => {
    const w: MockItem = { ...mc, kind: 'cond1', options: null, correct: null, movable: false, body: 'ctx\n\n[요약문]\nOld (A) ____ doubt.', answerText: 'ans' };
    const r = parseReview({ verdict: 'warn', issues: [{ level: 'warn', text: '중복' }], fix: { summary: 'New (A) ____.' } }, w, 'h')!;
    expect(applyFix(w, r.fix!)!.body).toBe('ctx\n\n[요약문]\nNew (A) ____.');
  });
});
