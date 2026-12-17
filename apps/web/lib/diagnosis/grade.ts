// 보충 drill·시험의 문항 변환과 채점. 정답키는 서버에만 있다.
type P = Record<string, any>;

export const GRADABLE = ['vocab', 'translation_arrange', 'translation_choice', 'fill_blank', 'writing_arrange', 'grammar_choice'];
export const PRACTICE_TYPES = [...GRADABLE, 'translation', 'writing'];

export type Question = {
  drillId: string;
  type: string;
  prompt: string;
  context: string | null;
  options: { key: string; text: string }[] | null;
  chunks: { id: string; text: string }[] | null;
};

export function toQuestion(drillId: string, type: string, p: P): Question {
  const q: Question = { drillId, type, prompt: '', context: null, options: null, chunks: null };
  if (type === 'grammar_choice') {
    q.prompt = p.sentenceTemplate ?? '';
    q.context = p.contextBefore ?? null;
    q.options = ['a', 'b', 'c', 'd']
      .map((k) => ({ key: k, text: p[`option${k.toUpperCase()}`] }))
      .filter((o) => o.text);
  } else if (type === 'translation_choice') {
    q.prompt = p.sentenceEn ?? '';
    q.options = p.options ?? [];
  } else if (type === 'translation_arrange' || type === 'writing_arrange') {
    const key = type === 'translation_arrange' ? 'ko' : 'en';
    q.prompt = (key === 'ko' ? p.sentenceEn : p.koPrompt) ?? '';
    // 원래 순서가 드러나지 않게 글자순으로 섞는다
    q.chunks = (p.chunks ?? [])
      .map((c: P) => ({ id: String(c.id), text: String(c[key] ?? '') }))
      .sort((a: { text: string }, b: { text: string }) => a.text.localeCompare(b.text));
  } else if (type === 'fill_blank') {
    q.prompt = p.sentenceTemplate ?? '';
    q.context = p.sentenceKo ?? null;
  } else if (type === 'vocab') {
    q.prompt = p.word ?? '';
    q.context = p.exampleSentence ?? null;
  } else if (type === 'writing') {
    q.prompt = p.koPrompt ?? '';
  } else {
    q.prompt = p.sentenceEn ?? p.sentence ?? '';
  }
  return q;
}

/** correct === null 이면 자동 채점하지 않는 문항(모범 답안만 보여준다) */
export function grade(type: string, p: P, answer: string): { correct: boolean | null; correctAnswer: string } {
  const given = answer.trim();
  if (type === 'grammar_choice') {
    return { correct: given === p.correct, correctAnswer: p[`option${String(p.correct).toUpperCase()}`] ?? '' };
  }
  if (type === 'translation_choice') {
    return { correct: given === p.correct, correctAnswer: (p.options ?? []).find((o: P) => o.key === p.correct)?.text ?? '' };
  }
  if (type === 'translation_arrange' || type === 'writing_arrange') {
    const key = type === 'translation_arrange' ? 'ko' : 'en';
    const chunks: P[] = p.chunks ?? [];
    return {
      correct: given === chunks.map((c) => c.id).join(','),
      correctAnswer: chunks.map((c) => c[key] ?? '').join(' '),
    };
  }
  if (type === 'fill_blank') {
    return { correct: given.toLowerCase() === String(p.answer ?? '').trim().toLowerCase(), correctAnswer: p.answer ?? '' };
  }
  if (type === 'vocab') {
    const key = String(p.meaningKo ?? '').trim().toLowerCase();
    const s = given.toLowerCase();
    return { correct: !!s && (s === key || key.split(/[,/·]/).some((k) => k.trim() === s)), correctAnswer: p.meaningKo ?? '' };
  }
  return { correct: null, correctAnswer: p.answerKo ?? p.answerEn ?? '' };
}
