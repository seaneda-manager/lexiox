#!/usr/bin/env node
/**
 * 리스닝 랩 유닛의 대화 음성(ElevenLabs)을 만들어 Storage 에 올리고 listening_lab_clips 에 기록한다.
 * M/W 화자를 서로 다른 목소리로 번갈아 합성한다(lib/elevenlabs/generate-speech.ts 의 generateDialogueSpeech).
 *
 * 대화 클립: M/W 다른 보이스. 강의 해설(lec1~): 선생님 클론 목소리(LESSON_VOICE_ID)로 한국어+영어 구간 합성.
 *
 * Usage (apps/web 에서). 강의 해설 합성이 server-only 모듈을 쓰므로 --conditions react-server 가 필요하다:
 *   npx tsx --conditions react-server scripts/listening-lab/generate-audio.ts M-A3-02            # 계획만(크레딧 안 씀)
 *   npx tsx --conditions react-server scripts/listening-lab/generate-audio.ts M-A3-02 --run      # 없거나 낡은 것만 생성
 *   npx tsx --conditions react-server scripts/listening-lab/generate-audio.ts M-A3-02 --run --force   # 전부 다시 생성
 * 선행: 마이그레이션 20261207000002_listening_lab_clips.sql 적용.
 */
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const p = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf-8").split("\n")) {
    const i = line.indexOf("=");
    if (i === -1 || line.trim().startsWith("#")) continue;
    const k = line.slice(0, i).trim();
    if (!(k in process.env)) process.env[k] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
  }
}

async function main() {
  loadEnv(); // generate-speech 는 import 시점에 API 키를 읽으므로 환경 로드 후에 불러온다
  const [unitKey, ...flags] = process.argv.slice(2);
  const run = flags.includes("--run");
  const force = flags.includes("--force");
  const only = (flags.find((f) => f.startsWith("--only=")) ?? "").slice(7).split(",").filter(Boolean); // 예: --only=q1,q2
  const wanted = (id: string) => only.length === 0 || only.includes(id);
  if (!unitKey) throw new Error("유닛 키가 필요합니다. 예: M-A3-02");

  const { getUnit } = await import("../../lib/listening-lab");
  const { hashClip, hashText, listUnitClips, listLectureNarrations } = await import("../../lib/listening-lab/clips");
  const { synthesizeNarration } = await import("../../lib/elevenlabs/synthesize");
  const { generateDialogueSpeech, synthDialogueSegments, getGenderedVoiceId, saveSpeechAudio } = await import("../../lib/elevenlabs/generate-speech");
  const { renderClip, findFfmpeg, LEVEL_TARGETS } = await import("./render-clip");

  const unit = getUnit(unitKey);
  if (!unit) throw new Error(`유닛을 찾을 수 없습니다: ${unitKey}`);
  const clips = listUnitClips(unit);

  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: existing, error: selErr } = await sb.from("listening_lab_clips").select("clip_id, script_hash").eq("unit_key", unitKey);
  if (selErr) throw new Error(`listening_lab_clips 조회 실패(마이그레이션 적용 여부 확인): ${selErr.message}`);
  const have = new Map((existing ?? []).map((r) => [r.clip_id, r.script_hash]));

  const todo = clips.filter((c) => wanted(c.id) && (force || have.get(c.id) !== hashClip(c.clip)));
  const lecs = listLectureNarrations(unit).filter((l) => wanted(l.id) && (force || have.get(l.id) !== hashText(l.text)));
  const chars = todo.reduce((n, c) => n + c.clip.lines.reduce((m, l) => m + l.text.length, 0), 0) + lecs.reduce((n, l) => n + l.text.length, 0);
  console.log(`${unitKey}: 대화 ${clips.length}개 중 ${todo.length}개, 강의 해설 ${lecs.length}개 생성 대상 (약 ${chars}자)`);
  for (const c of todo) console.log(`  - ${c.id}: ${c.clip.lines.map((l) => l.speaker).join("")} ${c.clip.lines.length}줄`);
  for (const l of lecs) console.log(`  - ${l.id}: 강의 해설 ${l.text.length}자`);
  if (!run) { console.log("계획만 출력했습니다. 생성하려면 --run 을 붙이세요."); return; }

  // 대화 음성: 줄마다 합성(ElevenLabs 최소 속도 0.7) → ffmpeg 로 목표 WPM 에 맞추고 화자 교대 쉼을 넣는다.
  // ffmpeg 가 없으면 서버와 같은 방식(무음 프레임 삽입)으로 대체한다.
  const ff = findFfmpeg();
  const target = LEVEL_TARGETS[unit.level] ?? LEVEL_TARGETS.M;
  console.log(ff ? `후처리: ffmpeg 사용, 목표 발화 중 ${target.wpm} WPM, 턴 사이 ${target.gapSec}초` : "ffmpeg 없음 → 속도 보정 없이 무음 프레임만 삽입");

  let ok = 0;
  for (let i = 0; i < todo.length; i++) {
    const { id, clip } = todo[i];
    const segs = clip.lines.filter((l): l is { speaker: "M" | "W"; text: string } => l.speaker !== "N");
    try {
      const voices = { M: getGenderedVoiceId("M", i), W: getGenderedVoiceId("W", i) };
      let url: string;
      if (ff) {
        const bufs = await synthDialogueSegments(segs, voices, { modelId: "eleven_multilingual_v2", speed: 0.7 });
        const r = renderClip(ff, bufs.map((mp3, k) => ({ mp3, text: segs[k].text })), target);
        console.log(`    ${id}: 합성 직후 ${Math.round(r.beforeWpm)} WPM → atempo ${r.factor.toFixed(2)} → 목표 ${target.wpm}`);
        url = (await saveSpeechAudio(r.mp3)).url;
      } else {
        url = (await generateDialogueSpeech(segs, voices, { modelId: "eleven_multilingual_v2", speed: 0.7, gapMs: target.gapSec * 1000 })).url;
      }
      const { error } = await sb.from("listening_lab_clips").upsert({ unit_key: unitKey, clip_id: id, script_hash: hashClip(clip), url }, { onConflict: "unit_key,clip_id" });
      if (error) throw new Error(error.message);
      ok++;
      console.log(`  ✓ ${id}`);
    } catch (e) {
      console.error(`  ✗ ${id}: ${(e as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 1500)); // 요청 한도 여유
  }
  console.log(`대화 완료: ${ok}/${todo.length}`);

  // 강의 해설 — 문법 강의와 같은 선생님 클론 목소리
  if (lecs.length > 0) {
    const { saveSpeechAudio } = await import("../../lib/elevenlabs/generate-speech");
    const koVoiceId = process.env.LESSON_VOICE_ID;
    if (!koVoiceId) throw new Error("LESSON_VOICE_ID 가 없습니다(.env.local).");
    const enVoiceId = process.env.LESSON_VOICE_ID_EN || undefined;
    const modelId = process.env.LESSON_TTS_MODEL_ID || "eleven_multilingual_v2";
    let lok = 0;
    for (const l of lecs) {
      try {
        const synth = await synthesizeNarration(l.text, { koVoiceId, enVoiceId, modelId, mode: "auto" });
        const { url } = await saveSpeechAudio(synth.audio);
        const { error } = await sb.from("listening_lab_clips").upsert({ unit_key: unitKey, clip_id: l.id, script_hash: hashText(l.text), url }, { onConflict: "unit_key,clip_id" });
        if (error) throw new Error(error.message);
        lok++;
        console.log(`  ✓ ${l.id}`);
      } catch (e) {
        console.error(`  ✗ ${l.id}: ${(e as Error).message}`);
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    console.log(`강의 해설 완료: ${lok}/${lecs.length}`);
  }
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
