// lib/hi-naesin/mockExam/made.ts
// 풀에 없는 유형을 코드로 조립한다 (순수 함수): 문장 삽입, 첫 철자 빈칸, AI 보기 배치.

import { findFrom } from '../variantMarks';

const CONNECTOR = /^(however|therefore|thus|instead|for example|for instance|in addition|moreover|as a result|in contrast|similarly|yet|but|this|these|that|those|such|it|they|he|she|then|otherwise|consequently|likewise|in other words|on the other hand)\b/i;
const MARKS = ['①', '②', '③', '④', '⑤'];

export type InsertionResult = { body: string; given: string; correct: number; explanation: string };

/**
 * 문장 하나를 빼서 "주어진 문장"으로 두고, 빠진 자리를 포함한 연속 5개 자리에 ( ① )~( ⑤ ) 를 넣는다.
 * position(1-5) 은 정답 번호 목표. 지문 길이상 안 되면 가장 가까운 번호가 된다.
 */
export function buildInsertion(sentences: string[], position: number, seed = 0): InsertionResult | null {
  const sents = sentences.map((s) => s.trim()).filter(Boolean);
  const n = sents.length;
  if (n < 6) return null;

  // 연결어·지시어로 시작해 앞뒤 단서가 있는 문장을 고른다 (첫 두 문장은 제외)
  const scored = sents.map((s, i) => {
    if (i < 2) return { i, score: -1 };
    const words = s.split(/\s+/).length;
    let score = CONNECTOR.test(s) ? 3 : 0;
    if (words >= 8 && words <= 30) score += 1;
    if (i < n - 1) score += 1;
    return { i, score: score + ((seed * 31 + i * 17) % 7) / 10 };
  });
  const pick = scored.reduce((a, b) => (b.score > a.score ? b : a)).i;

  const rest = sents.filter((_, i) => i !== pick);
  const m = rest.length;        // 자리: g=1..m-1 은 rest[g] 앞, g=m 은 맨 끝
  const gap = pick;             // 뺀 문장이 있던 자리
  const lo = 1;
  const hi = Math.max(lo, m - 4);  // 창 시작 범위
  const want = gap - (position - 1);
  const start = Math.min(Math.max(want, lo), hi, gap);
  const windowGaps = [0, 1, 2, 3, 4].map((k) => start + k).filter((g) => g <= m);
  if (windowGaps.length < 5 || !windowGaps.includes(gap)) return null;

  let body = rest[0];
  for (let g = 1; g <= m; g++) {
    const k = windowGaps.indexOf(g);
    const marker = k >= 0 ? ` ( ${MARKS[k]} ) ` : ' ';
    body += g < m ? `${marker}${rest[g]}` : (k >= 0 ? marker.trimEnd() : '');
  }
  const correct = windowGaps.indexOf(gap);
  const before = rest[gap - 1];
  return {
    body,
    given: `[주어진 문장]\n${sents[pick]}`,
    correct,
    explanation: `주어진 문장은 "${before.slice(0, 60)}${before.length > 60 ? '…' : ''}" 다음에 와야 앞뒤 흐름이 이어진다.`,
  };
}

/** 단어 경계를 지키며 word 의 첫 등장을 첫 철자 빈칸으로 바꾼다. 단서가 되는 같은 어근 표현은 swaps 로 바꾼다. */
export function applyFirstLetter(
  passage: string,
  word: string,
  swaps: Array<{ from: string; to: string }> = [],
): { body: string; answer: string } | null {
  const w = word.trim();
  if (!/^[A-Za-z][A-Za-z'-]{2,}$/.test(w)) return null;
  const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  const m = re.exec(passage);
  if (!m) return null;
  const blank = `${w[0].toLowerCase()}${'_'.repeat(12)}`;
  let body = passage.slice(0, m.index) + blank + passage.slice(m.index + w.length);
  for (const s of swaps) {
    const from = s.from?.trim();
    const to = s.to?.trim();
    if (!from || !to || from.toLowerCase() === w.toLowerCase()) continue;
    const hit = findFrom(body, from, 0);
    if (hit) body = body.slice(0, hit.start) + to + body.slice(hit.end);
  }
  // 바꾼 뒤에도 정답 단어가 그대로 남아 있으면 단서가 된다
  if (new RegExp(`\\b${w}\\b`, 'i').test(body)) return null;
  return { body, answer: w };
}

// 앞 4글자가 같아도 어근이 다른 경우가 많은 흔한 접두
const COMMON_PREFIX = new Set('cons cont comp conf conv inte inst tran pres prod prov proc repr rest reco disc dist unde over impr expe expl'.split(' '));

/** 빈칸 정답과 어근이 같아 보이는 단어(앞 4글자가 같은 6글자 이상)가 지문에 남아 단서가 되는가. 판정은 재시도용이라 느슨하다. */
export function hasRootClue(body: string, answer: string): boolean {
  const a = answer.toLowerCase();
  const stem = a.slice(0, 4);
  if (a.length < 6 || COMMON_PREFIX.has(stem)) return false;
  return (body.toLowerCase().match(/[a-z]+/g) ?? []).some((w) => w.length >= 6 && w.startsWith(stem));
}
