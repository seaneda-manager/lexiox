// 시험 지문 표시: ⟦번호|텍스트⟧ 를 ①~⑤ + 밑줄로 그린다 (번호 0 은 번호 없는 밑줄).
// 표시가 없는 지문은 그대로 보여 준다.

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const MARK = /⟦(\d+)\|([^⟧]*)⟧/g;

export default function ExamPassage({ text, className }: { text: string; className?: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MARK)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    const n = Number(m[1]);
    parts.push(
      <span key={at}>
        {n > 0 && <span className="mr-0.5">{CIRCLED[n - 1] ?? `(${n})`}</span>}
        <span className="underline decoration-1 underline-offset-4">{m[2]}</span>
      </span>,
    );
    last = at + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <div className={className}>{parts}</div>;
}
