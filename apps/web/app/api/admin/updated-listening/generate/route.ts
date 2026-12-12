export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getPremiumModel } from '@/lib/ai/models';
import { cachedSystemPrompt } from '@/lib/ai/caching';
import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { shuffleAllChoicesInPayload } from '@/lib/utils/validateAnswerDistribution';
import { logAnthropicUsage } from '@/lib/ai/logAnthropicUsage';
import { verifyListeningQuestions } from '@/lib/listening/questionQA';
import { collectUsedTopics, fetchTestPayloads } from '@/lib/topicPool/usedTopics';
import { buildChooseResponseDiversityBlock, collectChooseResponseUtterances } from '@/lib/listening/diversity';

// ?ㅻ뵒?ㅻ뒗 ???쇱슦?몄뿉???앹꽦?섏? ?딅뒗??(?ㅽ겕由쏀듃/臾몄젣留??앹꽦).
// ?ㅼ젣 TTS ?앹꽦? admin??edit ?섏씠吏?먯꽌 ?몃옓蹂꾨줈 ?몃━嫄고븯??// /api/admin/updated-listening/generate-audio ?붾뱶?ъ씤????怨녹뿉?쒕쭔 泥섎━?쒕떎.

export const runtime = 'nodejs';
export const maxDuration = 300; // ?앹꽦 3蹂묐젹 + ?뺣떟 釉붾씪?몃뱶 寃利?
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder' });

const CHOOSE_RESPONSE_INSTRUCTIONS = (count: string, difficultyNote: string) => `## TASK 1: Listen and Choose a Response
Create ${count} individual single-utterance QUESTIONS, grouped under ONE track (id "t1").
IMPORTANT: This is NOT a comprehension question with a written stem. The student hears ONE
spoken line (a statement, question, or remark from someone), and the 4 choices are possible
RESPONSES/REACTIONS to that line ??the student picks whichever response best fits what they
heard. There is NO written question text shown on screen; the audio itself IS the question.
Each question is a SEPARATE spoken utterance and needs its OWN "transcript" field
(unlike other tasks, where all questions share one track-level transcript).
- Each question: 1 spoken line (~3-7 seconds when spoken) + 4 possible responses to it
- Answer timer per question: 15-30 seconds (set "testingSeconds" accordingly, e.g. 20)
- ${difficultyNote}
- **DIVERSITY CRITICAL**: Each of the ${count} questions MUST have a completely different scenario/situation. NO repetition.
- Scenarios: Mix diverse campus life, academic, social, and practical situations. Examples:
  * Student asking about class schedule, registration, tutoring
  * Making plans (study group, lunch, coffee, social event)
  * Workplace/part-time job situations
  * Library, dorm, campus services interactions
  * Weather/travel/commute issues
  * Group project, lab work, presentation prep
  * Asking for directions, recommendations, advice
  * Disagreeing politely, making excuses, changing plans
  * Borrowing items, returning things, solving problems
  * Any other common campus/daily life situation ??EXCEPT administrative deadlines/schedule changes (overused)

For each choice: include trapType (null|word_trap|overstatement|not_mentioned)
Example trapTypes:
- word_trap: Contains keywords but wrong context
- overstatement: Uses "Always", "Never", "Must", etc.
- not_mentioned: Plausible but not from utterance

**CRITICAL - ANSWER DISTRIBUTION**:
Randomize which choice (c1, c2, c3, or c4) is the correct answer. Do NOT always make c1 correct.
Examples:
- Question 1: c2 is correct (id: "c2", "correct": true; others false)
- Question 2: c4 is correct (id: "c4", "correct": true; others false)
- Question 3: c1 is correct (id: "c1", "correct": true; others false)
- etc.

**Each question's format** (goes inside t1.questions[]):
{
  "id": "q[number]",
  "number": [1-N],
  "type": "pragmatic_choice",
  "transcript": "[Single complete spoken line for THIS question only, e.g. \\"Do you know if the library is open this weekend?\\"]",
  "testingSeconds": 20,
  "stem": "",
  "choices": [
    {"id": "c1", "text": "[response A]", "correct": false},
    {"id": "c2", "text": "[response B]", "correct": true},
    {"id": "c3", "text": "[response C]", "correct": false},
    {"id": "c4", "text": "[response D]", "correct": false}
  ]
}
Note: In this example, c2 is correct. In other questions, make c1, c3, or c4 correct instead. RANDOMIZE.
Leave "stem" as an empty string "" ??do not write a meta-question like "What does the speaker imply?".
The 4 "choices" must themselves read like natural spoken responses (not descriptions of responses).`;

const RESPONSE_FORMAT_CRITICAL = `CRITICAL:
- Escape all special characters (quotes, newlines)
- Return ONLY JSON, no markdown or explanations
- **Each choice MUST have "correct" boolean ??set EXACTLY ONE choice per question to "correct": true, ALL others to "correct": false (not "isCorrect")**
- For t1 (choose_response) ONLY: each question in "questions[]" MUST have its own "transcript" field (a single spoken sentence) AND its own "testingSeconds" (15-30). Leave the t1 track-level "transcript" as an empty string and "audioSeconds" as 0 ??audio is generated per-question, not per-track.
- For all other tracks: keep ONE track-level "transcript" and "audioSeconds" (questions do NOT need their own transcript). Each question in these tracks still needs its own "testingSeconds" (35-45) ??the answer timer resets to this value each time the student moves to a new question.`;

type ModuleTopics = {
  conversationTopic?: string;
  conversationTopic2?: string;
  conversationTopic3?: string;
  announcementTopic?: string;
  announcementTopic2?: string;
  lectureTopic1?: string;
  lectureTopic2?: string;
};

function buildModule1Prompt(topics: ModuleTopics, existingTopics: string[] = []): string {
  const { conversationTopic, announcementTopic, lectureTopic1 } = topics;
  return `You are an expert Updated TOEFL iBT Listening (2026 Module 1 - Common Baseline for All Students) content creator.

Generate a complete Module 1 test with this exact structure (INTERMEDIATE difficulty ??all students take this module):
- Task 1: Choose a Response (5-7 individual items)
- Task 2: Conversation (1 passage, 3-4 questions)
- Task 3: Announcement (1 passage, 3 questions)
- Task 4: Academic Talk (1 passage, 4 questions)
TOTAL: 15-18 items

CRITICAL - DIVERSITY REQUIREMENTS:
- ALL items must have varied scenarios. NO repeated situations across all 15-18 questions.
- Task 1 (5-7 items): Each item MUST be a completely different campus/social scenario.
- Tasks 2-4: Each must be about a DIFFERENT topic/scenario from each other and from Task 1.
- FORBIDDEN OVERUSE: Avoid multiple items about deadlines/schedule changes. Mix with other scenarios.

IMPORTANT: AVOID DUPLICATE TOPICS
The following topics have already been used in previous tests. Do NOT use any of these topics or similar ones:
${existingTopics.length > 0 ? existingTopics.map(t => `- ${t}`).join('\n') : '(none yet)'}

TOPICS PROVIDED:
- Conversation topic: "${conversationTopic}"
- Announcement topic: "${announcementTopic}"
- Academic Lecture topic: "${lectureTopic1}"

**DIFFICULTY: INTERMEDIATE** (balance comprehension with moderate academic vocabulary ??not too easy, not too hard)

---

${CHOOSE_RESPONSE_INSTRUCTIONS('5-7', 'Difficulty: Intermediate (moderate pragmatic understanding)')}

---

## TASK 2: Listen to a Conversation
- Topic: "${conversationTopic}"
- Two speakers: Student + Staff/Professor/Peer
- Duration: 80-110 seconds (1:20-1:50), ~150-190 words
- Exactly 3-4 questions, each with its own "testingSeconds" (35-45)
- Difficulty: Intermediate
- **AVOID**: Deadline/schedule change scenarios (overused in Task 1)
- **PREFER**: Natural campus conversations about academics, social activities, practical issues

**Transcript Format** (CRITICAL):
Speaker A: "Line 1"
Speaker B: "Line 1"
Speaker A: "Line 2"
[etc.]

**Questions**: mix of main_idea + detail + inference

---

## TASK 3: Announcement
- Topic: "${announcementTopic}"
- Duration: 45-70 seconds
- Exactly 3 questions, each with its own "testingSeconds" (35-45)
- Single speaker, clear delivery, direct information
- **VARIETY**: Announcements about campus events, registration deadlines, facility info, workshops, schedule changes, emergency alerts, etc.
- **AVOID REPETITION**: Different topic from Tasks 1 & 2

**Question Types**: What/Who/When (factual recall) or Purpose

---

## TASK 4: Academic Talk
- Topic: "${lectureTopic1}"
- Duration: 90-120 seconds (1:30-2:00), ~220-270 words
- Exactly 4 questions, each with its own "testingSeconds" (35-45)
- Difficulty: Intermediate (moderate academic terminology)
- **AVOID REPETITION**: Academic field/topic completely different from Tasks 1-3
- Examples: Biology, History, Psychology, Environmental Science, Economics, Art History, etc.

**Question Types** (mix these 4):
1. main_idea: "What is the main topic?"
2. detail: "According to the professor, what is...?"
3. function: "Why does the professor mention...?"
4. inference: "What can be inferred...?"

---

## RESPONSE FORMAT
Return ONLY a valid JSON object:
{
  "items": [
    {
      "id": "t1",
      "taskKind": "choose_response",
      "title": "...",
      "transcript": "",
      "audioSeconds": 0,
      "questions": [
        { 5-7 Task 1 items, EACH with its own "transcript" and "testingSeconds" (15-30) }
      ]
    },
    {
      "id": "t2",
      "taskKind": "conversation",
      "title": "...",
      "transcript": "Speaker A: ...",
      "audioSeconds": 95,
      "questions": [
        { 3-4 conversation questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t3",
      "taskKind": "announcement",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 55,
      "questions": [
        { 3 announcement questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t4",
      "taskKind": "academic_talk",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 105,
      "questions": [
        { 4 academic questions, EACH with "testingSeconds" (35-45) }
      ]
    }
  ]
}

${RESPONSE_FORMAT_CRITICAL}`;
}

function buildHardPrompt(topics: ModuleTopics, existingTopics: string[] = []): string {
  const { announcementTopic, announcementTopic2, lectureTopic1, lectureTopic2 } = topics;
  return `You are an expert Updated TOEFL iBT Listening (2026 Module 2 - HARD branch) content creator.

Generate a complete Hard Module test with this exact structure (Conversation is COMPLETELY EXCLUDED in the Hard branch):
- Task 1: Choose a Response (3-5 items)
- Task 2: Announcement #1 (1 passage, 2 questions)
- Task 3: Announcement #2 (1 passage, 2 questions)
- Task 4: Academic Talk #1 (1 passage, 4 questions)
- Task 5: Academic Talk #2 (1 passage, 4 questions)
TOTAL: 15-17 items
NOTE: NO Conversation task in this branch.

IMPORTANT: AVOID DUPLICATE TOPICS
The following topics have already been used in previous tests. Do NOT use any of these topics or similar ones:
${existingTopics.length > 0 ? existingTopics.map(t => `- ${t}`).join('\n') : '(none yet)'}

TOPICS PROVIDED:
- Announcement #1 topic: "${announcementTopic}"
- Announcement #2 topic: "${announcementTopic2}"
- Academic Lecture #1 topic: "${lectureTopic1}"
- Academic Lecture #2 topic: "${lectureTopic2}"

---

${CHOOSE_RESPONSE_INSTRUCTIONS('3-5', 'Difficulty: Hard (requires pragmatic understanding, idiomatic/implied meaning)')}

---

## TASK 2 & 3: Announcement (Hard, 2 passages)
- Task 2 topic: "${announcementTopic}"
- Task 3 topic: "${announcementTopic2}"
- Duration each: 45-70 seconds
- Exactly 2 questions per passage, each with its own "testingSeconds" (35-45)
- Difficulty: Hard ??involves rule changes, exceptions, or conditional policies (more complex than a simple factual notice)

**Question Types**: detail, purpose, or condition-based inference

---

## TASK 4 & 5: Academic Talk (Hard, 2 passages)
- Task 4 topic: "${lectureTopic1}"
- Task 5 topic: "${lectureTopic2}"
- Duration each: 90-120 seconds (1:30-2:00), ~240-300 words
- Exactly 4 questions per talk, each with its own "testingSeconds" (35-45)
- Difficulty: Hard (academic terminology, complex ideas)

**Academic Elements**:
- Minimum 2 specialized terms per talk
- Complex grammatical structures
- Cause-effect relationships
- Classification concepts

**Question Types** (mix these 4):
1. main_idea: "What is the main topic?"
2. detail: "According to the professor, what is...?"
3. function: "Why does the professor mention...?"
4. inference: "What can be inferred...?" (Use paraphrasing, NOT exact keywords)

---

## RESPONSE FORMAT
Return ONLY a valid JSON object:
{
  "items": [
    {
      "id": "t1",
      "taskKind": "choose_response",
      "title": "...",
      "transcript": "",
      "audioSeconds": 0,
      "questions": [
        { 3-5 Task 1 items, EACH with its own "transcript" and "testingSeconds" (15-30) }
      ]
    },
    {
      "id": "t2",
      "taskKind": "announcement",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 55,
      "questions": [
        { 2 announcement questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t3",
      "taskKind": "announcement",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 55,
      "questions": [
        { 2 announcement questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t4",
      "taskKind": "academic_talk",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 105,
      "questions": [
        { 4 academic questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t5",
      "taskKind": "academic_talk",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 105,
      "questions": [
        { 4 academic questions, EACH with "testingSeconds" (35-45) }
      ]
    }
  ]
}

${RESPONSE_FORMAT_CRITICAL}`;
}

function buildEasyPrompt(topics: ModuleTopics, existingTopics: string[] = []): string {
  const { conversationTopic, conversationTopic2, conversationTopic3, announcementTopic, announcementTopic2 } = topics;
  return `You are an expert Updated TOEFL iBT Listening (2026 Module 2 - EASY branch) content creator.

Generate a complete Easy Module test with this exact structure (Academic Talk is COMPLETELY EXCLUDED in the Easy branch):
- Task 1: Choose a Response (5-7 items)
- Task 2: Conversation #1 (1 passage, 2 questions)
- Task 3: Conversation #2 (1 passage, 2 questions)
- Task 4: Conversation #3 (1 passage, 2 questions)
- Task 5: Announcement #1 (1 passage, 2 questions)
- Task 6: Announcement #2 (1 passage, 2 questions)
TOTAL: 15-17 items
NOTE: NO Academic Talk / lecture task in this branch.

IMPORTANT: AVOID DUPLICATE TOPICS
The following topics have already been used in previous tests. Do NOT use any of these topics or similar ones:
${existingTopics.length > 0 ? existingTopics.map(t => `- ${t}`).join('\n') : '(none yet)'}

TOPICS PROVIDED:
- Conversation #1 topic: "${conversationTopic}"
- Conversation #2 topic: "${conversationTopic2}"
- Conversation #3 topic: "${conversationTopic3}"
- Announcement #1 topic: "${announcementTopic}"
- Announcement #2 topic: "${announcementTopic2}"

---

${CHOOSE_RESPONSE_INSTRUCTIONS('5-7', 'Difficulty: Straightforward, daily life, simple vocabulary, clear distinctions')}

---

## TASK 2, 3 & 4: Conversation (Easy, 3 DIFFERENT passages)
- Task 2 topic: "${conversationTopic}"
- Task 3 topic: "${conversationTopic2}"
- Task 4 topic: "${conversationTopic3}"
- Each a DIFFERENT scenario/characters
- Duration each: 60-75 seconds, ~120-160 words
- Simple grammar (present/past), clear structure
- Exactly 2 questions per passage, each with its own "testingSeconds" (35-45)

**Transcript Format** (for each passage):
Speaker A: "Line 1"
Speaker B: "Line 1"
[etc.]

---

## TASK 5 & 6: Announcement (Easy, 2 passages)
- Task 5 topic: "${announcementTopic}"
- Task 6 topic: "${announcementTopic2}"
- Duration each: 45-70 seconds
- Exactly 2 questions per passage, each with its own "testingSeconds" (35-45)
- Single speaker, clear delivery
- Simple vocabulary, no technical terms
- Direct information (no inference)

**Content Structure**: What, Where, When, Contact info
**Question Types**: What/Who/When (factual recall) or Purpose (clear single purpose)

---

## RESPONSE FORMAT
Return ONLY a valid JSON object:
{
  "items": [
    {
      "id": "t1",
      "taskKind": "choose_response",
      "title": "...",
      "transcript": "",
      "audioSeconds": 0,
      "questions": [
        { 5-7 Task 1 items, EACH with its own "transcript" and "testingSeconds" (15-30) }
      ]
    },
    {
      "id": "t2",
      "taskKind": "conversation",
      "title": "...",
      "transcript": "Speaker A: ...",
      "audioSeconds": 68,
      "questions": [
        { 2 conversation questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t3",
      "taskKind": "conversation",
      "title": "...",
      "transcript": "Speaker A: ...",
      "audioSeconds": 68,
      "questions": [
        { 2 conversation questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t4",
      "taskKind": "conversation",
      "title": "...",
      "transcript": "Speaker A: ...",
      "audioSeconds": 68,
      "questions": [
        { 2 conversation questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t5",
      "taskKind": "announcement",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 55,
      "questions": [
        { 2 announcement questions, EACH with "testingSeconds" (35-45) }
      ]
    },
    {
      "id": "t6",
      "taskKind": "announcement",
      "title": "...",
      "transcript": "...",
      "audioSeconds": 55,
      "questions": [
        { 2 announcement questions, EACH with "testingSeconds" (35-45) }
      ]
    }
  ]
}

${RESPONSE_FORMAT_CRITICAL}`;
}

async function generateModule(part: 'module1' | 'hard' | 'easy', topics: ModuleTopics, existingTopics: string[] = [], avoidUtterances: string[] = []) {
  const basePrompt =
    part === 'module1' ? buildModule1Prompt(topics, existingTopics) :
    part === 'hard' ? buildHardPrompt(topics, existingTopics) :
    buildEasyPrompt(topics, existingTopics);
  // Task 1 ?뚯옱 媛뺤젣 諛곗젙(+湲곗〈 諛쒗솕 湲고뵾). ?묐떟 ?뺤떇 吏???욎뿉 ?쇱썙 ?ｌ뼱 JSON 洹쒖튃??留덉?留됱뿉 ?ㅺ쾶 ?쒕떎.
  const seedCount = part === 'hard' ? 5 : 7;
  const diversity = buildChooseResponseDiversityBlock(seedCount, avoidUtterances);
  const fmtIdx = basePrompt.indexOf('## RESPONSE FORMAT');
  const prompt = fmtIdx > 0 ? basePrompt.slice(0, fmtIdx) + diversity + '\n---\n\n' + basePrompt.slice(fmtIdx) : basePrompt + diversity;

  const message = await anthropic.messages.create({
    model: getPremiumModel(),
    max_tokens: 16000,
    messages: [{ role: 'user', content: prompt }],
  });
  void logAnthropicUsage(`admin/updated-listening/generate:${part}`, 'claude-sonnet-4-6', message.usage);

  const raw = (message.content[0] as { type: string; text: string }).text.trim();
  const jsonStart = raw.indexOf('{');
  const jsonEnd = raw.lastIndexOf('}');

  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error('No JSON found in response');
  }

  const jsonStr = raw.slice(jsonStart, jsonEnd + 1);

  try {
    const parsed = JSON.parse(jsonStr) as { items: any[] };
    return parsed.items;
  } catch (err) {
    console.error('JSON parsing error:', err);
    console.error('JSON start:', jsonStr.slice(0, 200));
    console.error('JSON end:', jsonStr.slice(-200));
    throw new Error(`Invalid JSON from Claude: ${(err as Error)?.message}`);
  }
}

export async function POST(req: Request) {
  try {
    const { module1, module2 } = await req.json() as {
      module1: {
        conversationTopic: string;
        announcementTopic: string;
        lectureTopic1: string;
      };
      module2: {
        conversationTopic: string;
        conversationTopic2: string;
        conversationTopic3: string;
        announcementTopic: string;
        announcementTopic2: string;
        lectureTopic1: string;
        lectureTopic2: string;
      };
    };

    // Validate Module 1 (conversation + 1 lecture + announcement ??3 topics)
    if (!module1?.conversationTopic?.trim() || !module1?.announcementTopic?.trim() ||
        !module1?.lectureTopic1?.trim()) {
      return NextResponse.json({ ok: false, error: 'Module 1: Conversation/Announcement/Lecture topics required' }, { status: 400 });
    }

    // Validate Module 2 (conversation횞3 + announcement횞2 + lecture횞2 ??7 topics)
    if (!module2?.conversationTopic?.trim() || !module2?.conversationTopic2?.trim() || !module2?.conversationTopic3?.trim() ||
        !module2?.announcementTopic?.trim() || !module2?.announcementTopic2?.trim() ||
        !module2?.lectureTopic1?.trim() || !module2?.lectureTopic2?.trim()) {
      return NextResponse.json({ ok: false, error: 'Module 2: All 7 topics required (Conversation횞3, Announcement횞2, Lecture횞2)' }, { status: 400 });
    }

    console.log('[Generate] Starting Module 1 + Module 2 (Hard + Easy) generation...');

    // Get existing topics from previous tests to avoid duplicates
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.SUPABASE_SERVICE_ROLE_KEY || ''
    );
    // ?꾩껜 ?대젰 ?λ?(usedTopics + ?ㅼ젣 ?ㅽ겕由쏀듃 ?쒕ぉ). 湲곌컙 ?쒗븳 ?놁씠 理쒖떊?쒖쑝濡?紐⑥???
    const existingPayloads = await fetchTestPayloads(supabase, 'listening_tests_2026');
    const existingTopics = collectUsedTopics(existingPayloads, 150);

    // (二쇱쓽) ?대쾲??諛곗젙??二쇱젣瑜?湲고뵾 紐⑸줉???ｌ쑝硫??꾨＼?꾪듃媛 "??二쇱젣濡??⑤씪"? "?곗? 留덈씪"瑜??숈떆??留먰븳?????ｌ? ?딅뒗??
    const avoidUtterances = collectChooseResponseUtterances(existingPayloads, 40);

    // Generate Module 1, Module 2 Hard, and Module 2 Easy in parallel
    const [module1Items, hardItems, easyItems] = await Promise.all([
      generateModule('module1', {
        conversationTopic: module1.conversationTopic,
        announcementTopic: module1.announcementTopic,
        lectureTopic1: module1.lectureTopic1,
      }, existingTopics, avoidUtterances),
      generateModule('hard', {
        announcementTopic: module2.announcementTopic,
        announcementTopic2: module2.announcementTopic2,
        lectureTopic1: module2.lectureTopic1,
        lectureTopic2: module2.lectureTopic2,
      }, existingTopics, avoidUtterances),
      generateModule('easy', {
        conversationTopic: module2.conversationTopic,
        conversationTopic2: module2.conversationTopic2,
        conversationTopic3: module2.conversationTopic3,
        announcementTopic: module2.announcementTopic,
        announcementTopic2: module2.announcementTopic2,
      }, existingTopics, avoidUtterances),
    ]);

    console.log(`[Generate] Items received ??module1: ${module1Items.length}, hard: ${hardItems.length}, easy: ${easyItems.length}`);

    if (!module1Items || module1Items.length === 0) {
      throw new Error('Module 1 generation returned no items (Claude response may have been malformed or truncated)');
    }
    if (!hardItems || hardItems.length === 0) {
      throw new Error('Module 2 Hard generation returned no items');
    }
    if (!easyItems || easyItems.length === 0) {
      throw new Error('Module 2 Easy generation returned no items');
    }

    const testId = randomUUID();

    // ???뺣떟 ?꾩튂 臾댁옉?꾪솕 ???⑦꽩 媛먯? 諛⑹떇(validateAndShuffleIfNeeded)? "?꾩껜?곸쑝濡?    // ?뱀젙 ?좏깮吏???좊━?? ?듦퀎???몄쨷??紐??↔퀬, ?≫엳?붾씪???대? ?앹꽦???뺣떟 湲??    // 臾띠쓬 ?덉뿉???щ같?대쭔 ?댁꽌 ?좊┝ ?먯껜??紐?怨좎낀??lib/utils/validateAnswerDistribution.ts
    // 李멸퀬). 留?臾몄젣??choices 諛곗뿴 ?먯껜瑜?臾댁“嫄??욌뒗 諛⑹떇?쇰줈 援먯껜.
    ensureCorrectChoiceExists(module1Items);
    ensureCorrectChoiceExists(hardItems);
    ensureCorrectChoiceExists(easyItems);
    shuffleAllChoicesInPayload(module1Items);
    shuffleAllChoicesInPayload(hardItems);
    shuffleAllChoicesInPayload(easyItems);

    // ?ㅻ뵒?ㅻ뒗 ?ш린???앹꽦?섏? ?딅뒗?? ?ㅽ겕由쏀듃/臾몄젣留?留뚮뱾怨? admin??edit ?섏씠吏?먯꽌
    // ?댁슜??寃?좏븳 ???몃옓蹂꾨줈 "?렒 ?뚯꽦?앹꽦" 踰꾪듉???뚮윭 媛쒕퀎 ?앹꽦?섎룄濡??쒕떎.
    // (紐⑤뱺 ?ㅻ뵒??愿??濡쒖쭅? generate-audio ?붾뱶?ъ씤????怨녹뿉留??덈룄濡??좎?)
    // Claude媛 諛섑솚?섎뒗 item?먮룄 ?먯껜 "id": "t1"/"t2"... ?꾨뱶媛 ?ㅼ뼱?덉쑝誘濡?
    // 諛섎뱶???ㅽ봽?덈뱶 ?ㅼ뿉 id瑜?吏?뺥빐 怨좎쑀 prefix-id濡???뼱?⑥빞 ?쒕떎.
    // (?ㅽ봽?덈뱶媛 ?ㅼ뿉 ?ㅻ㈃ Claude??id媛 ?닿꺼??Module1/Hard/Easy媛 ?쒕줈 媛숈? id "t3"瑜?    // 怨듭쑀?섍쾶 ?섍퀬, ?쒕줈 ?ㅻⅨ ?몃옓???ㅽ겕由쏀듃/?ㅻ뵒?ㅺ? ?ㅼ꽎?대뒗 ?ш컖??踰꾧렇媛 ?앷릿??
    const buildTracks = (items: any[], prefix: string) =>
      items.map((item, i) => ({
        ...item,
        id: `${prefix}-${i}`,
        audioUrl: '',
        illustrationUrl: '',
      }));

    let module1Tracks = buildTracks(module1Items, 'm1');
    let hardTracks = buildTracks(hardItems, 'm2h');
    let easyTracks = buildTracks(easyItems, 'm2e');

    // ???뺣떟 釉붾씪?몃뱶 寃利??ㅽ겕由쏀듃留?蹂닿퀬 ?ㅼ떆 ????ㅼ? ?議?. ?ㅽ뙣?대룄 ?앹꽦? ?깃났 泥섎━.
    let qa: unknown = null;
    try {
      qa = await verifyListeningQuestions([module1Tracks, hardTracks, easyTracks], anthropic);
    } catch (e) {
      console.error('[Listening QA] verify failed', e);
    }

    const payload = {
      meta: {
        id: testId,
        label: 'AI Generated Listening Test',
        examEra: 'ibt_2026',
        source: 'ai-generated',
        usedTopics: {
          conversation: [module1.conversationTopic, module2.conversationTopic, module2.conversationTopic2, module2.conversationTopic3],
          announcement: [module1.announcementTopic, module2.announcementTopic, module2.announcementTopic2],
          lecture: [module1.lectureTopic1, module2.lectureTopic1, module2.lectureTopic2],
        },
      },
      modules: [
        {
          stage: 1,
          items: module1Tracks,
        },
        {
          stage: 2,
          items: [],
        }
      ],
      stage2Pool: {
        cutScore: 0.7,
        hard: {
          items: hardTracks,
        },
        easy: {
          items: easyTracks,
        }
      }
    };

    return NextResponse.json({ ok: true, id: testId, payload, qa });
  } catch (err: any) {
    console.error('LISTENING GENERATE ERROR', err);
    return NextResponse.json({ ok: false, error: err?.message ?? 'Unknown error' }, { status: 500 });
  }
}

// ??Claude媛 ?뺣떟???섎굹???쒖떆 ????臾몄젣媛 ?덉쑝硫??쒕Ь) 臾댁옉?꾨줈 ?섎굹瑜??뺣떟 泥섎━?쒕떎.
// 遺꾪룷瑜?留욎텛??濡쒖쭅(shuffleAllChoicesInPayload)怨쇰뒗 蹂꾧컻???덉쟾?μ튂 ??洹멸굔 ?대? ?덈뒗
// ?뺣떟???대뵒???볦쓣吏 ?욌뒗 寃껊퓧?대씪,?좎큹???뺣떟 ?쒖떆媛 ?녿뒗 臾몄젣??紐?怨좎튇??
function ensureCorrectChoiceExists(items: any[]): void {
  items.forEach((item: any) => {
    if (!Array.isArray(item.questions)) return;
    item.questions.forEach((q: any) => {
      if (!Array.isArray(q.choices) || q.choices.length === 0) return;
      if (q.choices.some((c: any) => c.correct)) return;
      console.warn('[ensureCorrectChoiceExists] No correct choice found. Randomly selecting one as correct.');
      const idx = Math.floor(Math.random() * q.choices.length);
      q.choices.forEach((c: any, i: number) => { c.correct = i === idx; });
    });
  });
}


