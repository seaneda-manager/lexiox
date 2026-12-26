// 조건 영작 4단계: 1 배열 → 2 원형 단어 어형 바꾸기 → 3 원문 구조 전환 → 4 한글 뜻 + 조건만
// 채점은 answers 와의 일치(대소문자·구두점 무시). 허용 가능한 어순·생략형을 모두 적는다.
type Lv = 'basic' | 'intermediate' | 'advanced';

const order = (level: Lv, promptKo: string, words: string[], answers: string[], noteKo: string) => ({
  level, kind: 'order', prompt: '', promptKo: `1단계 배열 · ${promptKo}`, words, answers, noteKo,
});
type Cond = { wordCount?: number; given?: string[]; startsWith?: string; perfect?: boolean; noConjunction?: boolean; noContraction?: boolean };
const rewrite = (level: Lv, stage: string, prompt: string, promptKo: string, answers: string[], noteKo: string, cond: Cond = {}) => ({
  level, kind: 'rewrite', prompt, promptKo: `${stage} · ${promptKo}`, answers, noteKo, ...cond,
});
const s2 = '2단계 어형 바꾸기';
const s3 = '3단계 구문 전환';
const s4 = '4단계 조건 영작';

export const written = [
  // ── 1단계: 배열
  order('basic', '공원에서 뛰고 있는 소년은 내 사촌이다.', ['is', 'in the park', 'my cousin', 'the boy', 'running'],
    ['The boy running in the park is my cousin.'], '분사구는 명사 뒤에서 꾸밉니다.'),
  order('basic', '나는 독일에서 만들어진 차를 샀다.', ['made', 'I', 'in Germany', 'bought', 'a car'],
    ['I bought a car made in Germany.'], '차는 만들어지므로 made입니다.'),
  order('intermediate', '무엇을 해야 할지 몰라서 그녀는 도움을 요청했다.', ['what to do', 'she', 'knowing', 'for help', 'not', 'asked'],
    ['Not knowing what to do, she asked for help.', 'She asked for help, not knowing what to do.'], '부정어는 분사 앞입니다.'),
  order('intermediate', '그는 다리를 꼰 채 신문을 읽었다.', ['crossed', 'he', 'with', 'read', 'his legs', 'the newspaper'],
    ['He read the newspaper with his legs crossed.', 'With his legs crossed, he read the newspaper.'], 'with + 명사 + p.p.'),
  order('advanced', '더 이상 할 일이 없어서 우리는 일찍 집에 갔다.', ['nothing', 'we', 'there', 'to do', 'early', 'being', 'went home'],
    ['There being nothing to do, we went home early.', 'We went home early, there being nothing to do.'], 'there 구문은 there를 남깁니다.'),

  // ── 2단계: 원형 단어의 어형 바꾸기
  rewrite('basic', s2, 'the language / speak / in Mexico / be / Spanish', '멕시코에서 쓰는 언어는 스페인어이다. 조건: 주어진 말을 모두 사용하고 필요하면 어형을 바꿀 것, 7단어',
    ['The language spoken in Mexico is Spanish.'], '언어는 말해지므로 spoken입니다.', { wordCount: 7, given: ['the language', 'speak', 'in Mexico', 'be', 'Spanish'] }),
  rewrite('basic', s2, 'the news / be / so / shock / that / we / can not / believe / it', '그 소식은 너무 충격적이어서 우리는 믿을 수 없었다. 조건: 주어진 말을 모두 사용하고 어형을 바꿀 것, 11단어',
    ['The news was so shocking that we could not believe it.'], '소식이 충격을 주므로 shocking, 시제는 과거입니다.', { wordCount: 11, given: ['the news', 'be', 'so', 'shock', 'that', 'we', 'can not', 'believe', 'it'] }),
  rewrite('intermediate', s2, 'leave / alone / in the room / the baby / start / to cry', '방에 혼자 남겨지자 아기는 울기 시작했다. 조건: 분사구문으로 시작할 것, 어형 변화 가능, 10단어',
    ['Left alone in the room, the baby started to cry.'], '아기는 남겨지므로 Left입니다.', { wordCount: 10, given: ['leave', 'alone', 'in the room', 'the baby', 'start', 'to cry'], noConjunction: true }),
  rewrite('intermediate', s2, 'not / finish / the report / yet / he / have to / stay / late', '보고서를 아직 끝내지 못해서 그는 늦게까지 남아야 했다. 조건: 완료형 분사구문으로 시작할 것, 11단어',
    ['Not having finished the report yet, he had to stay late.'], '남기 전까지 끝내지 못한 일이므로 having p.p.이고 not은 그 앞입니다.', { wordCount: 11, given: ['not', 'finish', 'the report', 'yet', 'he', 'have to', 'stay', 'late'], perfect: true, noConjunction: true }),
  rewrite('advanced', s2, 'the sun / set / they / give up / search / for the lost dog', '해가 져서 그들은 잃어버린 개를 찾는 것을 포기했다. 조건: 접속사 없이 두 주어를 모두 살릴 것, 완료형 분사 사용, 12단어',
    ['The sun having set, they gave up searching for the lost dog.'], '주어가 다르므로 The sun을 남기고, give up 뒤에는 동명사를 씁니다.', { wordCount: 12, given: ['the sun', 'set', 'they', 'give up', 'search', 'for the lost dog'], perfect: true, noConjunction: true }),

  // ── 3단계: 원문 구조 전환
  rewrite('intermediate', s3, 'Because she felt nervous, she could not sleep well.', '분사구문을 사용해 다시 쓰시오.',
    ['Feeling nervous, she could not sleep well.', "Feeling nervous, she couldn't sleep well."], '접속사와 같은 주어를 없애고 Feeling.', { noConjunction: true }),
  rewrite('intermediate', s3, 'As he had lost his passport, he could not board the plane.', '완료형 분사구문을 사용해 다시 쓰시오.',
    ['Having lost his passport, he could not board the plane.', "Having lost his passport, he couldn't board the plane."], '여권을 잃은 것이 먼저입니다.', { perfect: true, noConjunction: true }),
  rewrite('intermediate', s3, 'While he was crossing the street, he saw his old teacher.', '접속사를 없앤 분사구문으로 다시 쓰시오.',
    ['Crossing the street, he saw his old teacher.'], '진행형은 be를 빼고 -ing만 남깁니다.', { noConjunction: true }),
  rewrite('advanced', s3, 'Because it was built of wood, the house burned down quickly.', 'Built로 시작하는 문장으로 다시 쓰시오.',
    ['Built of wood, the house burned down quickly.'], '(Being) built of wood에서 Being을 생략합니다.', { startsWith: 'Built', noConjunction: true }),
  rewrite('advanced', s3, 'If the weather permits, the game will be held outdoors.', '접속사 없이 분사구문을 사용해 다시 쓰시오.',
    ['Weather permitting, the game will be held outdoors.', 'The weather permitting, the game will be held outdoors.'], '주어가 다르므로 weather를 남깁니다.', { noConjunction: true }),
  rewrite('advanced', s3, 'He was waiting for the bus, and his hands were in his pockets.', 'with를 사용한 한 문장으로 다시 쓰시오.',
    ['He was waiting for the bus with his hands in his pockets.', 'With his hands in his pockets, he was waiting for the bus.'], 'with + 명사 + 전치사구.', { given: ['with'] }),

  // ── 4단계: 한글 뜻과 조건만
  rewrite('intermediate', s4, '', '산꼭대기에서 보면 그 마을은 아름답다. 조건: see를 알맞게 바꿔 분사구문으로 시작, the village를 주어로, the top of the mountain 사용, 11단어',
    ['Seen from the top of the mountain, the village is beautiful.', 'Seen from the top of the mountain, the village looks beautiful.'], '마을은 보이는 대상이므로 Seen입니다.', { wordCount: 11, given: ['see', 'the top of the mountain', 'the village'], noConjunction: true }),
  rewrite('advanced', s4, '', '그 영화를 본 적이 있어서 나는 결말을 알고 있었다. 조건: 완료형 분사구문으로 시작, see, the movie, know, the ending 사용, 8단어',
    ['Having seen the movie, I knew the ending.'], '본 것이 먼저이므로 Having seen입니다.', { wordCount: 8, given: ['see', 'the movie', 'know', 'the ending'], perfect: true, noConjunction: true }),
  rewrite('advanced', s4, '', '솔직히 말해 나는 그의 의견에 동의하지 않는다. 조건: 비인칭 독립분사구문 사용, agree with, his opinion 사용, 축약형 없이 9단어',
    ['Frankly speaking, I do not agree with his opinion.'], 'frankly speaking은 굳어진 표현입니다.', { wordCount: 9, given: ['frankly speaking', 'agree with', 'his opinion'], noContraction: true }),
  rewrite('advanced', s4, '', '내일은 일요일이어서 우리는 일찍 일어날 필요가 없다. 조건: It으로 시작하는 분사구문, Sunday tomorrow, need to, get up early 사용, 축약형 없이 12단어',
    ['It being Sunday tomorrow, we do not need to get up early.'], '비인칭 주어 it은 주절 주어와 다르므로 남깁니다.', { wordCount: 12, given: ['Sunday tomorrow', 'need to', 'get up early'], startsWith: 'It', noContraction: true, noConjunction: true }),
];
