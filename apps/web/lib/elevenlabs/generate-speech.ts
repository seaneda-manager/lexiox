// ElevenLabs TTS API를 사용한 음성 생성
// 텍스트 → 음성 파일 (Supabase Storage에 저장)

import { createClient } from "@supabase/supabase-js";

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || "";

// Voice Pool (환경 변수에서 로드)
let VOICE_POOL: string[] = [
  "GZ4PpFJV8ikEGUtBrjK7", // 0: Laura (US 여)
  "uIZsnBL0YK1S5j69bAih", // 1: Samantha (US 여)
  "ynUcJpglne1SRSNHFg1k", // 2: Bill (US 남)
  "Gubgw9l4dtIoQA9YZHgx", // 3: Brian (US 남)
  "Ix8C14HEHgIQkJswik2o", // 4: Peter (UK 남)
  "6fZce9LFNG3iEITDfqZZ", // 5: Charlotte (UK 여)
  "roYauZ4bOLAKvVZTPLre", // 6: Lena (Canada 여)
  "SHJeg1jtED7EW6Zr6rHc", // 7: Alex (Canada 남)
];

if (process.env.SPEAKING_VOICE_POOL) {
  try {
    VOICE_POOL = JSON.parse(process.env.SPEAKING_VOICE_POOL);
  } catch (error) {
    console.warn("Failed to parse SPEAKING_VOICE_POOL, using defaults:", error);
  }
}

const getVoiceId = (voiceIndex: number = 0): string => {
  return VOICE_POOL[voiceIndex % VOICE_POOL.length];
};

export type SpeechGenerationOptions = {
  voiceId?: string;
  voiceIndex?: number; // 0~7 (8명 중 선택)
  // ElevenLabs 모델 ID. 새 모델이 나와도 코드 수정 없이 쓸 수 있게 문자열로 받는다.
  modelId?: string;
  stability?: number; // 0~1
  similarityBoost?: number; // 0~1
  languageCode?: string; // flash_v2_5 등에서 언어 고정 (짧은 단어 오판 방지)
  outputFormat?: string; // 기본 mp3 (혼합 합성은 pcm_24000)
  speed?: number; // 0.7~1.2 (ElevenLabs voice_settings.speed)
};

// ElevenLabs API에서 음성 blob 생성
async function generateSpeechBlob(
  text: string,
  options: SpeechGenerationOptions = {}
): Promise<Blob> {
  const {
    voiceId,
    voiceIndex = 0,
    modelId = "eleven_multilingual_v2",
    stability = 0.5,
    similarityBoost = 0.75,
    outputFormat,
    languageCode,
    speed,
  } = options;

  const finalVoiceId = voiceId || getVoiceId(voiceIndex);

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${finalVoiceId}/stream${outputFormat ? `?output_format=${outputFormat}` : ""}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        ...(languageCode ? { language_code: languageCode } : {}),
        voice_settings: {
          stability,
          similarity_boost: similarityBoost,
          ...(typeof speed === "number" ? { speed } : {}),
        },
      }),
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    console.error("ElevenLabs error response:", errorBody);
    throw new Error(
      `ElevenLabs API error: ${response.status} ${response.statusText} - ${errorBody}`
    );
  }

  return response.blob();
}

// Supabase Storage에 음성 파일 저장
async function uploadToSupabase(
  blob: Blob,
  fileName: string,
  contentType = "audio/mpeg"
): Promise<string> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  );

  const { data, error } = await supabase.storage
    .from("content")
    .upload(fileName, blob, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Supabase upload error: ${error.message}`);
  }

  // 공개 URL 생성
  const { data: publicUrlData } = supabase.storage
    .from("content")
    .getPublicUrl(data.path);

  return publicUrlData.publicUrl;
}

// 이미 만들어진 오디오(mp3)를 저장소에 올리고 공개 URL을 돌려준다 (구간별로 이어 붙인 결과용)
export async function saveSpeechAudio(audio: Buffer | Blob): Promise<{ url: string; fileName: string }> {
  const blob = audio instanceof Blob ? audio : new Blob([new Uint8Array(audio)], { type: "audio/mpeg" });
  const fileName = `listen-repeat/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.mp3`;
  const url = await uploadToSupabase(blob, fileName);
  return { url, fileName };
}

// 메인 함수: 텍스트 → 음성 URL
export async function generateSpeech(
  text: string,
  options: SpeechGenerationOptions = {}
): Promise<{ url: string; fileName: string }> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error("ELEVENLABS_API_KEY is not set");
  }

  // 파일명 생성 (텍스트 해시 기반)
  const hash = Buffer.from(text).toString("base64").slice(0, 12);
  const fileName = `listen-repeat/${Date.now()}-${hash}.mp3`;

  // 1. ElevenLabs에서 음성 생성
  const blob = await generateSpeechBlob(text, options);

  // 2. Supabase Storage에 업로드
  const url = await uploadToSupabase(blob, fileName);

  return { url, fileName };
}

// 대량 생성용 (배치 처리)
export async function generateSpeechBatch(
  items: Array<{ id: string; text: string }>,
  options: SpeechGenerationOptions = {}
): Promise<Array<{ id: string; url: string; fileName: string }>> {
  const results = [];

  for (const item of items) {
    try {
      const { url, fileName } = await generateSpeech(item.text, options);
      results.push({ id: item.id, url, fileName });
      // API 레이트 제한 방지 (ElevenLabs: 기본 ~20 req/min)
      await new Promise((resolve) => setTimeout(resolve, 3000));
    } catch (error) {
      console.error(`Failed to generate speech for ${item.id}:`, error);
      results.push({ id: item.id, url: "", fileName: "" });
    }
  }

  return results;
}

// 한국어 + 영어가 섞인 대본: 한 번에 보내면 영어를 한국어 발음("he"→"헤")으로 읽는다.
// 언어별로 구간을 나눠 따로 합성(PCM)한 뒤 WAV 하나로 이어 붙인다.
const ENGLISH_RUN =
  /[A-Za-z][A-Za-z0-9'’\-]*(?:[ 	]*[,.?!;:]?[ 	]+[A-Za-z0-9][A-Za-z0-9'’\-]*)*[.?!]?/g;

export function splitByLanguage(text: string): Array<{ text: string; en: boolean }> {
  const parts: Array<{ text: string; en: boolean }> = [];
  let last = 0;
  for (const m of text.matchAll(ENGLISH_RUN)) {
    const idx = m.index ?? 0;
    const ko = text.slice(last, idx).trim();
    if (ko && /[가-힣0-9]/.test(ko)) parts.push({ text: ko, en: false });
    parts.push({ text: m[0].trim(), en: true });
    last = idx + m[0].length;
  }
  const tail = text.slice(last).trim();
  if (tail && /[가-힣0-9]/.test(tail)) parts.push({ text: tail, en: false });
  return parts;
}

function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export async function generateMixedSpeech(
  text: string,
  options: SpeechGenerationOptions = {}
): Promise<{ url: string; fileName: string }> {
  if (!ELEVENLABS_API_KEY) throw new Error("ELEVENLABS_API_KEY is not set");
  const SR = 24000;
  const parts = splitByLanguage(text);
  if (parts.length === 0) throw new Error("empty narration");
  const gap = Buffer.alloc(Math.round(SR * 0.08) * 2); // 구간 사이 80ms 무음
  const chunks: Buffer[] = [];
  for (const part of parts) {
    // 짧은 영어(1~3단어)는 언어 오판으로 한국어 발음이 되기 쉬워 en으로 고정
    const shortEn = part.en && part.text.split(/\s+/).length <= 3;
    const blob = await generateSpeechBlob(part.text, {
      ...options,
      outputFormat: `pcm_${SR}`,
      ...(shortEn ? { modelId: "eleven_flash_v2_5" as const, languageCode: "en" } : {}),
    });
    chunks.push(Buffer.from(await blob.arrayBuffer()), gap);
  }
  const wav = pcmToWav(Buffer.concat(chunks), SR);
  const hash = Buffer.from(text).toString("base64").slice(0, 12).replace(/[^A-Za-z0-9]/g, "_");
  const fileName = `listen-repeat/${Date.now()}-${hash}.wav`;
  const url = await uploadToSupabase(new Blob([new Uint8Array(wav)]), fileName, "audio/wav");
  return { url, fileName };
}

// ── 대화(여러 화자) 합성 ─────────────────────────────────────────────────────────
// 화자(M/W)별로 서로 다른 목소리로 한 줄씩 합성한 뒤 mp3 를 이어 붙여 하나로 저장한다.
// 리스닝 랩·중학 듣기 발행(jrms/publish)이 함께 쓴다.
export type DialogueSegment = { speaker: "M" | "W"; text: string };

// 기본 보이스풀(위 VOICE_POOL 기본값 기준)의 성별 구분. 환경변수로 덮어쓸 수 있다.
//   LISTENING_VOICES_M / LISTENING_VOICES_W = JSON 배열 ["voiceId", ...]
const DEFAULT_VOICES_M = ["ynUcJpglne1SRSNHFg1k", "Gubgw9l4dtIoQA9YZHgx", "Ix8C14HEHgIQkJswik2o", "SHJeg1jtED7EW6Zr6rHc"]; // Bill, Brian, Peter, Alex
const DEFAULT_VOICES_W = ["GZ4PpFJV8ikEGUtBrjK7", "uIZsnBL0YK1S5j69bAih", "6fZce9LFNG3iEITDfqZZ", "roYauZ4bOLAKvVZTPLre"]; // Laura, Samantha, Charlotte, Lena

function envVoices(name: string, fallback: string[]): string[] {
  const raw = process.env[name];
  if (!raw) return fallback;
  try {
    const a = JSON.parse(raw);
    return Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === "string") ? a : fallback;
  } catch {
    return fallback;
  }
}

/** 성별(M/W)에 맞는 보이스 하나. index 로 트랙마다 목소리를 돌려 쓴다. */
export function getGenderedVoiceId(gender: "M" | "W", index = 0): string {
  const pool = gender === "M" ? envVoices("LISTENING_VOICES_M", DEFAULT_VOICES_M) : envVoices("LISTENING_VOICES_W", DEFAULT_VOICES_W);
  return pool[Math.abs(index) % pool.length];
}

/** 줄마다 따로 합성한 mp3 버퍼(이어 붙이기 전). 속도·쉼을 따로 다듬고 싶을 때 쓴다. */
export async function synthDialogueSegments(
  segments: DialogueSegment[],
  voiceIdBySpeaker: Record<"M" | "W", string>,
  options: Omit<SpeechGenerationOptions, "voiceId" | "voiceIndex"> = {},
): Promise<Buffer[]> {
  if (!ELEVENLABS_API_KEY) throw new Error("ELEVENLABS_API_KEY is not set");
  if (segments.length === 0) throw new Error("empty dialogue");
  const out: Buffer[] = [];
  for (const seg of segments) {
    const blob = await generateSpeechBlob(seg.text, { ...options, voiceId: voiceIdBySpeaker[seg.speaker] });
    out.push(Buffer.from(await blob.arrayBuffer()));
  }
  return out;
}

// 무음 mp3 프레임(MPEG-1 Layer III, 44.1kHz, 128kbps, 417바이트 ≈ 26.12ms). 서버에 ffmpeg 가 없어도
// 화자 교대 사이에 쉼을 넣을 수 있다. (ElevenLabs 기본 출력 mp3_44100_128 과 같은 형식)
const SILENT_FRAME = Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x64]), Buffer.alloc(413)]);
export function silentMp3(ms: number): Buffer {
  const n = Math.max(0, Math.round(ms / 26.12));
  return Buffer.concat(Array.from({ length: n }, () => SILENT_FRAME));
}

export async function generateDialogueSpeech(
  segments: DialogueSegment[],
  voiceIdBySpeaker: Record<"M" | "W", string>,
  options: Omit<SpeechGenerationOptions, "voiceId" | "voiceIndex"> & { gapMs?: number } = {},
): Promise<{ url: string; fileName: string; buffer: Buffer }> {
  const { gapMs = 0, ...speechOptions } = options;
  const parts = await synthDialogueSegments(segments, voiceIdBySpeaker, speechOptions);
  // 화자가 바뀌는 지점 사이에만 쉼을 넣는다(실제 시험은 턴당 약 0.9초)
  const chunks: Buffer[] = [];
  parts.forEach((p, i) => {
    if (i > 0 && gapMs > 0) chunks.push(silentMp3(gapMs));
    chunks.push(p);
  });
  const buffer = Buffer.concat(chunks);
  const fileName = `listening-dialogue/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.mp3`;
  const url = await uploadToSupabase(new Blob([new Uint8Array(buffer)], { type: "audio/mpeg" }), fileName);
  return { url, fileName, buffer };
}
