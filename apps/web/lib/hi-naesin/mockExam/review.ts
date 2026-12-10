// lib/hi-naesin/mockExam/review.ts
// 모의고사 문항 감수 (서버 전용). 수십 년 학교 시험을 출제·검토해 온 선생님의 눈으로 본다.

import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { jsonrepair } from 'jsonrepair';
import { kindSpec } from './catalog';
import type { MockItem } from './items';
import { itemForReview, parseReview, reviewHash, type ItemReview } from './reviewCore';

const MODEL = 'claude-opus-5-5';

function buildPrompt(it: MockItem, original: string): string {
  const written = kindSpec(it.kind).section === 'written';
  const checks = written
    ? `- 모범 답이 지문 내용과 맞고, 문법적으로 완전하며 자연스러운 영어인가
- <조건>(단어 수, 제시어, 어형 변화)을 지키면 답이 사실상 하나로 정해지는가. 조건을 지키고도 다르게 쓸 수 있는 답이 있으면 채점 시비가 난다
- 모범 답 자체가 <조건>을 지키는가 (단어 수를 직접 세어 볼 것)
- 요약문(빈칸 밖)이 정답을 노출하거나, 빈칸을 채웠을 때 뜻이 겹치거나 어색하지 않은가
- 재배열 문항이면 <보기> 어구만으로 모범 답이 만들어지고, 다른 배열로도 말이 되지는 않는가`
    : `- 출제자 정답이 지문 근거로 확실히 맞는가
- 다른 보기도 정답으로 우길 여지가 있는가 (복수정답 이의제기가 들어올 만한가)
- 정답이 없거나 지문과 모순되는 보기가 정답인가
- 오답 보기가 너무 뻔하거나(아무도 안 고름) 지문과 무관해 변별력이 없는가
- 발문·보기·밑줄 영어가 문법적으로 맞고 자연스러운가, 어법 문항이면 밑줄 친 곳 중 틀린 것이 정확히 하나인가
- 해설이 정답과 맞고 근거를 제대로 짚는가`;

  return `당신은 한국 고등학교에서 수십 년간 영어 내신 시험을 출제하고 동료 문항을 검토해 온 선생님입니다.
학부모·학생의 이의제기를 수없이 겪어 봐서, 시험지에 나가면 문제가 될 문항을 정확히 골라냅니다. 다만 사소한 취향 차이로 트집 잡지는 않습니다.

아래 문항을 감수하세요.

원래 지문(참고용, 학생이 보는 지문은 문항 안에 있음):
"""
${original}
"""

문항:
"""
${itemForReview(it)}
"""

점검할 것:
${checks}

판정:
- "bad": 시험지에 그대로 내면 안 됨 (정답 오류, 복수정답·정답 없음, 지문과 모순, 답이 하나로 안 정해지는 서답형, 틀린 영어)
- "warn": 내도 되지만 손보면 좋음 (변별력 없는 오답, 어색하거나 뜻이 겹치는 표현, 해설 부정확)
- "ok": 문제 없음. 이때 issues 는 빈 배열

issues 는 한국어 한 문장씩, 선생님에게 바로 보이는 말로 (어느 보기·어느 부분이 왜 문제인지). 최대 4개.

fix: 문제를 최소한으로 고친 수정안. 고칠 게 없거나 지문 자체를 고쳐야 하면 null.
${written
    ? `{"answer": 고친 모범 답(필요할 때만), "given": 고친 <조건> 또는 <보기> 전체 텍스트(필요할 때만, 원래 형식 유지), "summary": 고친 요약문(요약 조건영작만, 빈칸은 원래처럼 "(A) ________________" 형식 유지), "explanation": 고친 해설(필요할 때만)}`
    : `{"options": 고친 보기 5개 전체(보기 텍스트를 바꿀 때만, 원래 순서대로, 번호 기호 없이), "correct": 고친 정답 번호 1-5(바꿀 때만), "explanation": 고친 해설(필요할 때만)}
밑줄 번호를 고르는 문항(보기가 ①~⑤뿐)은 options 를 쓰지 말고 correct 만.`}

JSON 만 출력:
{"verdict":"ok|warn|bad","issues":[{"level":"bad|warn","text":"..."}],"fix":null}`;
}

export async function reviewMockItem(it: MockItem, original: string): Promise<ItemReview | null> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const hash = reviewHash(it);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const msg = await client.messages.create({
        model: MODEL,
        max_tokens: 2000,
        messages: [{ role: 'user', content: buildPrompt(it, original) }],
      });
      const block = msg.content.find((c) => c.type === 'text');
      const text = block?.type === 'text' ? block.text : '';
      const json = text.match(/\{[\s\S]*\}/)?.[0];
      if (!json) continue;
      const review = parseReview(JSON.parse(jsonrepair(json)) as Record<string, unknown>, it, hash);
      if (review) return review;
    } catch (e) {
      console.error('[mock-exam review]', e);
    }
  }
  return null;
}
