// lib/hi-naesin/mockExam/reviewCore.ts
// 모의고사 문항 감수: 프롬프트용 문항 표기, 결과 검증, 수정안 적용 (순수 함수).
// 감수는 서버(review.ts)가 하고, 결과는 풀 문항 payload.review 에 남겨 같은 문항은 다시 감수하지 않는다.

import { MARK_RE } from '../variantMarks';
import { kindSpec } from './catalog';
import { CIRCLED, type MockItem } from './items';

export type ReviewVerdict = 'ok' | 'warn' | 'bad';
export type ReviewIssue = { level: 'warn' | 'bad'; text: string };

/**
 * 수정안. 정답 위치는 화면마다 섞이므로(balanceAnswers) 위치를 바꿀 수 있는 문항은
 * 보기 텍스트로 기억한다. 밑줄 번호형처럼 위치가 고정된 문항만 번호(correctIndex)로.
 */
export type ReviewFix = {
  optionEdits?: Array<{ old: string; new: string }>;
  correctText?: string;
  correctIndex?: number; // 0-based, 위치 고정 문항만
  answerText?: string;
  given?: string;
  summary?: string; // 요약 조건영작의 요약문(빈칸 포함)
  explanation?: string;
};

export type ItemReview = {
  verdict: ReviewVerdict;
  issues: ReviewIssue[];
  fix?: ReviewFix;
  hash: string;
  at: string;
  applied?: boolean;
};

/** 보기 순서와 무관한 문항 지문(指紋). 내용이 같으면 같은 값. */
export function reviewHash(it: MockItem): string {
  const opts = (it.options ?? []).map((o) => o.text);
  const correctText = it.options && it.correct != null ? (it.movable ? opts[it.correct] : `#${it.correct}`) : '';
  const src = [it.kind, it.stem, it.body, it.given ?? '', [...opts].sort().join('\u0001'), correctText, it.answerText ?? ''].join('\u0002');
  let h1 = 0x811c9dc5, h2 = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (Math.imul(h2, 31) + c) >>> 0;
  }
  return h1.toString(36) + h2.toString(36);
}

/** ⟦n|t⟧ → ①[t] (n=0 → [t]) */
export const plainMarks = (s: string) =>
  s.replace(MARK_RE, (_, n: string, t: string) => (Number(n) > 0 ? `${CIRCLED[Number(n) - 1] ?? `(${n})`}[${t}]` : `[${t}]`));

/** 감수자에게 보여 줄 문항 (학생이 보는 그대로 + 정답·해설) */
export function itemForReview(it: MockItem): string {
  const lines = [
    `유형: ${kindSpec(it.kind).label} (${it.label}, ${it.points}점)`,
    `발문: ${it.stem}`,
    it.given ? `발문 아래 제시:\n${it.given}` : '',
    `학생이 보는 지문(밑줄은 [ ], 번호는 ①~⑤):\n${plainMarks(it.body)}`,
  ];
  if (it.options) {
    const markOnly = it.options.every((o) => !o.text);
    lines.push(markOnly
      ? '보기: ①~⑤ (지문의 번호 붙은 밑줄을 고르는 문항)'
      : `보기:\n${it.options.map((o, i) => `${CIRCLED[i]} ${o.text}`).join('\n')}`);
    lines.push(`출제자 정답: ${CIRCLED[it.correct ?? 0]}`);
  } else {
    lines.push(`출제자 모범 답: ${it.answerText ?? ''}`);
  }
  if (it.explanation) lines.push(`해설:\n${it.explanation}`);
  return lines.filter(Boolean).join('\n\n');
}

const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** 모델 응답을 검증해 ItemReview 로. 말이 안 되는 수정안은 버린다. */
export function parseReview(raw: Record<string, unknown> | null, it: MockItem, hash: string): ItemReview | null {
  if (!raw) return null;
  const verdict = raw.verdict === 'ok' || raw.verdict === 'warn' || raw.verdict === 'bad' ? raw.verdict : null;
  if (!verdict) return null;
  const issues: ReviewIssue[] = (Array.isArray(raw.issues) ? raw.issues : [])
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return { level: o.level === 'bad' ? 'bad' as const : 'warn' as const, text: s(o.text) };
    })
    .filter((x) => x.text)
    .slice(0, 6);

  let fix: ReviewFix | undefined;
  const f = raw.fix && typeof raw.fix === 'object' ? (raw.fix as Record<string, unknown>) : null;
  if (f && verdict !== 'ok') {
    const out: ReviewFix = {};
    if (it.options) {
      const n = typeof f.correct === 'number' ? Math.round(f.correct) - 1 : -1;
      const newOpts = Array.isArray(f.options) ? f.options.map(s) : null;
      if (it.movable && newOpts && newOpts.length === it.options.length && newOpts.every(Boolean)) {
        const edits = it.options
          .map((o, i) => ({ old: o.text, new: newOpts[i] }))
          .filter((e) => e.old !== e.new);
        if (edits.length) out.optionEdits = edits;
        if (n >= 0 && n < newOpts.length) out.correctText = newOpts[n];
      } else if (n >= 0 && n < it.options.length && n !== it.correct) {
        if (it.movable) out.correctText = it.options[n].text;
        else out.correctIndex = n;
      }
    } else {
      if (s(f.answer)) out.answerText = s(f.answer);
      if (s(f.given)) out.given = s(f.given);
      if (s(f.summary) && it.kind.startsWith('cond')) out.summary = s(f.summary);
    }
    if (s(f.explanation)) out.explanation = s(f.explanation);
    if (Object.keys(out).length) fix = out;
  }
  return { verdict: issues.length === 0 ? 'ok' : verdict, issues, fix, hash, at: new Date().toISOString() };
}

/** 수정안을 (화면에 보이는) 문항에 적용한다. 적용할 수 없으면 null. */
export function applyFix(it: MockItem, fix: ReviewFix): MockItem | null {
  const next: MockItem = { ...it, edited: true };
  if (it.options) {
    let options = it.options;
    if (fix.optionEdits?.length) {
      options = options.map((o) => {
        const e = fix.optionEdits!.find((x) => x.old === o.text);
        return e ? { text: e.new } : o;
      });
    }
    let correct = it.correct;
    if (fix.correctText) {
      const i = options.findIndex((o) => o.text === fix.correctText);
      if (i < 0) return null;
      correct = i;
    } else if (fix.correctIndex != null) {
      if (it.movable || fix.correctIndex < 0 || fix.correctIndex >= options.length) return null;
      correct = fix.correctIndex;
    }
    next.options = options;
    next.correct = correct;
  } else {
    if (fix.answerText) next.answerText = fix.answerText;
    if (fix.given) next.given = fix.given;
    if (fix.summary) {
      const at = it.body.lastIndexOf('[요약문]\n');
      if (at < 0) return null;
      next.body = `${it.body.slice(0, at)}[요약문]\n${fix.summary}`;
    }
  }
  if (fix.explanation) next.explanation = fix.explanation;
  return next;
}
