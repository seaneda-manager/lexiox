import { describe, expect, it } from 'vitest';
import {
  coversSentence, draftPenalty, hideStart, lengthBias, levelBank, missingWords, sentenceWords, shuffledBank, targetStatus, toChunkInfo, toDraft,
} from './writingTargets';

const S = 'The man who lives next door is kind.';
const raw = {
  kind: 'original',
  sentenceIndex: 0,
  translationKo: '옆집에 사는 남자는 친절하다.',
  parts: [
    { en: 'The man', options: ['정답1', '오답a', '오답b'] },
    { en: 'who lives next door', options: ['정답2', '오답c', '오답d'] },
    { en: 'is kind.', options: ['정답3', '오답e', '오답f'] },
  ],
  bank: ['the man', 'who lives', 'next door', 'is kind'],
  chunkKo: ['그 남자는', '사는', '옆집에', '친절하다'],
  orderNote: '주어 the man 뒤에 관계절 who lives next door 가 붙어 주어를 꾸미고, 동사구 is kind 가 이어집니다.',
};

describe('toDraft', () => {
  it('원문 문장을 index 로 가져오고 정답 위치를 추적한다', () => {
    const d = toDraft(raw, [S]);
    expect(d?.sentenceEn).toBe(S);
    expect(d?.payload.parts.map((p) => p.options[p.correct])).toEqual(['정답1', '정답2', '정답3']);
  });
  it('부분이 문장 전체를 덮지 않으면 버린다', () => {
    expect(toDraft({ ...raw, parts: raw.parts.slice(0, 2) }, [S])).toBeNull();
  });
  it('어구가 문장과 다르면 버린다', () => {
    expect(toDraft({ ...raw, bank: ['the man', 'who lived', 'next door', 'is kind'] }, [S])).toBeNull();
  });
  it('없는 index 는 버린다', () => {
    expect(toDraft({ ...raw, sentenceIndex: 5 }, [S])).toBeNull();
  });
});

describe('청크 정보(5단계 흐름)', () => {
  it('한글 뜻과 배열 설명이 온전하면 payload 에 담는다', () => {
    const d = toDraft(raw, [S])!;
    expect(d.payload.chunks?.map((c) => c.ko)).toEqual(['그 남자는', '사는', '옆집에', '친절하다']);
    expect(d.payload.chunks?.map((c) => c.en)).toEqual(raw.bank);
    expect(d.payload.orderNote).toContain('관계절');
  });
  it('개수가 안 맞거나 빈 뜻·짧은 설명이면 청크 정보만 버리고 문장은 살린다', () => {
    expect(toDraft({ ...raw, chunkKo: ['a', 'b'] }, [S])?.payload.chunks).toBeUndefined();
    expect(toDraft({ ...raw, chunkKo: ['a', '', 'c', 'd'] }, [S])?.payload.chunks).toBeUndefined();
    expect(toDraft({ ...raw, orderNote: '짧음' }, [S])?.payload.orderNote).toBeUndefined();
    expect(toDraft({ ...raw, chunkKo: undefined }, [S])).not.toBeNull();
    expect(toChunkInfo(['a', 'b'], ['가', '나'], '충분히 긴 배열 설명입니다.').chunks).toHaveLength(2);
  });
  it('청크 정보가 없는 초안은 벌점을 받아 재시도 대상이 된다', () => {
    const d = toDraft({ ...raw, chunkKo: undefined }, [S])!;
    expect(draftPenalty([d])).toBeGreaterThan(0);
  });
  it('5단계 흐름은 부분 해설 선택 없이 해석·전체 문장 점수로 상태를 정한다', () => {
    const parts = toDraft(raw, [S])!.payload.parts;
    const base = { translation_score: 90, composition_score: 100, completed_at: 'x', part_answers: [] as Array<number | null> };
    expect(targetStatus(base, parts, true)).toBe('done');
    expect(targetStatus({ ...base, translation_score: 40 }, parts, true)).toBe('review');
    expect(targetStatus({ ...base, composition_score: 50 }, parts, true)).toBe('review');
    expect(targetStatus(base, parts, false)).toBe('review'); // 구방식은 부분 해설을 안 골랐으니 복습
  });
});

describe('shuffledBank', () => {
  it('정답 순서 그대로 내지 않고 항목은 유지한다', () => {
    const bank = ['a', 'b', 'c', 'd'];
    for (const seed of ['1', '2', '3', '4', '5', '6', '7', '8']) {
      const out = shuffledBank(bank, seed);
      expect(out).not.toEqual(bank);
      expect([...out].sort()).toEqual(bank);
    }
  });
});

describe('coversSentence / targetStatus', () => {
  it('구두점과 대소문자는 무시한다', () => {
    expect(coversSentence(['the man', 'WHO lives next door,', 'is kind'], S)).toBe(true);
  });
  it('틀린 부분이 있으면 복습', () => {
    const parts = toDraft(raw, [S])!.payload.parts;
    const ok = { translation_score: 90, composition_score: 100, completed_at: 'x', part_answers: parts.map((p) => p.correct) };
    expect(targetStatus(ok, parts)).toBe('done');
    expect(targetStatus({ ...ok, part_answers: [null, null, null] }, parts)).toBe('review');
    expect(targetStatus(undefined, parts)).toBe('new');
    expect(targetStatus({ ...ok, translation_score: null, part_answers: [] }, [])).toBe('done');
  });
});

describe('난이도별 영작', () => {
  const d = toDraft({ ...raw, inflections: [{ word: 'lives', base: 'live' }, { word: 'is', base: 'be' }, { word: 'nope', base: 'x' }, { word: 'man', base: 'man' }] }, [S])!;
  it('문장 첫 관사는 소문자, 고유명사는 유지', () => {
    expect(sentenceWords(S)[0]).toBe('the');
    expect(sentenceWords('Marshall had left.')[0]).toBe('Marshall');
  });
  it('원형 정보는 문장에 있고 실제로 다른 것만 남긴다', () => {
    expect(d.payload.inflections?.map((i) => i.word)).toEqual(['lives', 'is']);
  });
  it('중은 낱개 단어, 상은 원형', () => {
    expect([...levelBank(d.payload, S, 'mid', 's')!].sort()).toEqual([...sentenceWords(S)].sort());
    const hard = levelBank(d.payload, S, 'hard', 's')!;
    expect(hard).toContain('live');
    expect(hard).toContain('be');
    expect(hard).not.toContain('lives');
  });
  it('원형 정보가 없으면 상은 없다', () => {
    expect(levelBank({ ...d.payload, inflections: [] }, S, 'hard', 's')).toBeNull();
  });
  it('빠지거나 어형이 다른 단어를 찾는다', () => {
    expect(missingWords('The man who live next door is kind', S)).toEqual(['lives']);
    expect(missingWords('the man who lives next door is kind.', S)).toEqual([]);
  });
  it('정답이 긴 보기뿐이면 길이 편향, 원문이 없으면 큰 벌점', () => {
    expect(lengthBias([{ en: 'a', options: ['아주아주 긴 정답 설명', '짧음', '짧다'], correct: 0 }])).toBe(1);
    expect(draftPenalty([{ ...d, kind: 'summary' }])).toBeGreaterThanOrEqual(100);
    expect(draftPenalty([d])).toBe(0);
  });
});

describe('hideStart', () => {
  it('문장 시작 표시는 지우고 고유명사는 둔다', () => {
    expect(hideStart(['These sensations', 'activate'])[0]).toBe('these sensations');
    expect(hideStart(['Measuring', 'land'])[0]).toBe('measuring');
    expect(hideStart(['Aristotle', 'believed'])[0]).toBe('Aristotle');
  });
});
