// 약점 카드·원인 추정 계산. 순수 함수 — 서버/화면 공용.
import { PART_LABEL, TRANSLATION_ERRORS, type Cause } from './taxonomy';
import type { Item } from './types';

export type Level = 'weak' | 'watch' | 'good' | 'unknown';
export const LEVEL_LABEL: Record<Level, string> = { weak: '약함', watch: '주의', good: '양호', unknown: '판단 전' };

export function levelOf(correct: number, total: number): Level {
  if (total < 10) return 'unknown';
  const pct = (correct / total) * 100;
  return pct < 60 ? 'weak' : pct < 80 ? 'watch' : 'good';
}

export function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  return Math.round(s[Math.floor(s.length / 2)]);
}

export type Card = {
  key: string; // part:fill_blank | grammar:관계사 | tag:TENSE
  title: string;
  total: number;
  wrong: number;
  cause: Cause;
  reason: string;
  wrongItems: Item[];
};

type Kind = 'part' | 'grammar' | 'tag';

function guessCause(kind: Kind, name: string, all: Item[], wrong: Item[], peer?: number): { cause: Cause; reason: string } {
  if (kind === 'tag') {
    return { cause: name === 'WORD' ? '어휘' : '구문', reason: `${TRANSLATION_ERRORS[name].hint}. 해석 ${wrong.length}문장에서 반복됐습니다.` };
  }
  const rushed = wrong.filter((w) => w.seconds !== null && w.seconds <= 5).length;
  if (rushed >= 3 && rushed / wrong.length >= 0.4)
    return { cause: '부주의', reason: `오답 ${wrong.length}개 중 ${rushed}개를 5초 안에 답했습니다. 서두르거나 찍었을 수 있습니다.` };
  if (name === 'vocab' || name === 'vocab_test') return { cause: '어휘', reason: '단어 뜻·철자를 아직 외우지 못했습니다.' };
  if (kind === 'grammar') {
    return wrong.length / all.length >= 0.6
      ? { cause: '개념 모름', reason: `${all.length}문항 중 ${wrong.length}개 오답. 규칙 자체를 모를 가능성이 큽니다.` }
      : { cause: '혼동', reason: '맞힐 때도 있고 틀릴 때도 있습니다. 비슷한 개념과 헷갈리는 것으로 보입니다.' };
  }
  if (name === 'translation' || name === 'writing') {
    const short = wrong.filter((w) => !w.myAnswer || w.myAnswer.length < (w.correctAnswer?.length ?? 0) * 0.4).length;
    if (short / wrong.length >= 0.4)
      return { cause: '구문', reason: `오답의 ${Math.round((short / wrong.length) * 100)}%가 모범 답안보다 훨씬 짧습니다. 문장을 끝까지 옮기지 못합니다.` };
  }
  const med = median(all.flatMap((i) => (i.seconds !== null ? [i.seconds] : [])));
  if (med !== null && peer && med > peer * 1.5)
    return { cause: '시간', reason: `문항당 ${med}초로 학원 중간값(${peer}초)보다 많이 걸립니다.` };
  if (name === 'translation_choice') return { cause: '함정', reason: '비슷한 보기 중에서 잘못 고릅니다.' };
  return { cause: '구문', reason: '문장 구조를 정확히 파악하지 못한 것으로 보입니다.' };
}

export function buildCards(items: Item[], peerSeconds: Record<string, number>): Card[] {
  const groups = new Map<string, { kind: Kind; name: string; all: Item[]; wrong: Item[] }>();
  const add = (kind: Kind, name: string, item: Item, isWrong: boolean) => {
    const key = `${kind}:${name}`;
    const g = groups.get(key) ?? { kind, name, all: [], wrong: [] };
    g.all.push(item);
    if (isWrong) g.wrong.push(item);
    groups.set(key, g);
  };
  for (const i of items) {
    if (i.category) add('grammar', i.category, i, !i.correct);
    else add('part', i.part, i, !i.correct);
    for (const t of i.tags ?? []) if (TRANSLATION_ERRORS[t]) add('tag', t, i, true);
  }

  return [...groups.entries()]
    .filter(([, g]) => g.wrong.length >= 3 && (g.kind === 'tag' || g.wrong.length / g.all.length > 0.2))
    .map(([key, g]) => ({
      key,
      title:
        g.kind === 'grammar'
          ? `문법 · ${g.name}`
          : g.kind === 'tag'
            ? `해석 · ${TRANSLATION_ERRORS[g.name].label}`
            : (PART_LABEL[g.name] ?? g.name),
      total: g.all.length,
      wrong: g.wrong.length,
      ...guessCause(g.kind, g.name, g.all, g.wrong, peerSeconds[g.name]),
      wrongItems: [...g.wrong].sort((a, b) => b.at.localeCompare(a.at)),
    }))
    .sort((a, b) => b.wrong - a.wrong);
}
