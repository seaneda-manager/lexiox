// 드릴 응답 1건 → 화면에 보여줄 모양. 순수 함수.
import type { Item } from './types';
import { PART_LABEL } from './taxonomy';

type P = Record<string, any>;

export type ResponseRow = {
  id: string;
  session_id: string;
  drill_id: string;
  response_text: string | null;
  response_choice: string | null;
  is_correct: boolean | null;
  score_pct: number | null;
  elapsed_sec: number | null;
  created_at: string;
};

const join = (chunks: any, key: 'ko' | 'en', ids?: string[]) => {
  if (!Array.isArray(chunks)) return null;
  const list = ids ? ids.map((id) => chunks.find((c: P) => c.id === id)).filter(Boolean) : chunks;
  return list.map((c: P) => c[key] ?? '').join(' ').trim() || null;
};

const parseIds = (raw: string | null): string[] => {
  try {
    const v = JSON.parse(raw ?? '');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

function describeDrill(type: string, p: P, r: ResponseRow) {
  let question = p.sentenceEn ?? p.sentence ?? p.word ?? p.koPrompt ?? p.sentenceTemplate ?? '(문제 내용 없음)';
  let context: string | null = null;
  let myAnswer: string | null = r.response_text ?? null;
  let correctAnswer: string | null = null;
  const explanation: string | null = p.explanation ?? null;

  if (type === 'grammar_choice' || type === 'translation_choice') {
    const options: Record<string, string> =
      type === 'grammar_choice'
        ? { a: p.optionA, b: p.optionB, c: p.optionC, d: p.optionD }
        : Object.fromEntries((p.options ?? []).map((o: P) => [o.key, o.text]));
    question = (type === 'grammar_choice' ? p.sentenceTemplate : p.sentenceEn) ?? question;
    context = p.contextBefore ?? null;
    myAnswer = r.response_choice ? (options[r.response_choice] ?? r.response_choice) : null;
    correctAnswer = options[p.correct] ?? null;
  } else if (type === 'translation') {
    correctAnswer = p.answerKo ?? null;
  } else if (type === 'writing') {
    question = p.koPrompt ?? question;
    correctAnswer = p.answerEn ?? null;
  } else if (type === 'fill_blank') {
    question = p.sentenceTemplate ?? question;
    context = p.sentenceKo ?? null;
    correctAnswer = p.answer ?? null;
  } else if (type === 'translation_arrange' || type === 'writing_arrange') {
    const key = type === 'translation_arrange' ? 'ko' : 'en';
    question = (key === 'ko' ? p.sentenceEn : p.koPrompt) ?? question;
    myAnswer = join(p.chunks, key, parseIds(r.response_choice));
    correctAnswer = join(p.chunks, key);
  } else if (type === 'vocab') {
    question = p.word ?? question;
    context = p.exampleSentence ?? null;
    correctAnswer = p.meaningKo ?? null;
  } else {
    correctAnswer =
      [
        ['S', p.subject?.accepted?.[0]],
        ['V', p.verb?.accepted?.[0]],
        ['O', p.object?.accepted?.[0]],
        ['C', p.complement?.accepted?.[0]],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' / ') || null;
  }
  return { question: String(question), context, myAnswer, correctAnswer, explanation };
}

export function toItem(r: ResponseRow, type: string, p: P, tags: string[] | null, gapSeconds: number | null): Item | null {
  // 해석·작문은 학생 자기채점보다 채점 점수를 우선한다
  const free = type === 'translation' || type === 'writing';
  const correct = free && r.score_pct !== null ? Number(r.score_pct) >= 70 : r.is_correct;
  // 학생 화면에서 내려간 옛 유형은 제외
  if (correct === null || !(type in PART_LABEL)) return null;
  return {
    key: r.id,
    drillId: r.drill_id,
    sessionId: r.session_id,
    part: type,
    category: type === 'grammar_choice' ? String(p.grammarCategory ?? '').trim() || '기타' : null,
    at: r.created_at,
    ...describeDrill(type, p, r),
    correct,
    seconds: r.elapsed_sec ?? gapSeconds,
    timeEstimated: r.elapsed_sec === null && gapSeconds !== null,
    tags,
  };
}
