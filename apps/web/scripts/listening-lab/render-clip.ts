/**
 * 리스닝 랩 대화 음성 후처리 (로컬 ffmpeg 필요).
 *  1) 줄마다 합성된 mp3 의 "발화 중 WPM"(무음 0.35초 이상 제외)을 잰다.
 *  2) 목표 WPM 에 맞게 atempo 로 속도를 조절한다.
 *  3) 화자 교대 사이에 일정한 무음(gap)을 넣어 이어 붙인다.
 * 목표 수치는 기출 실측(docs/LISTENING_GRADE_MAP.md §11~13): 고1 발화 중 159 / 턴 사이 약 0.9초.
 */
import { execFileSync, spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

export type LevelTarget = { wpm: number; gapSec: number };

// 발화 중 WPM 목표와 화자 교대 쉼. H는 실측, M1~M3는 2026년 중학영어듣기능력평가 2회 실측(대본 단어 수 ×2회 청취 ÷ 말한 시간,
// 한글 안내 방송 포함이라 실제 영어 속도는 조금 더 빠름. ±10%), J는 설계 가정.
// gapSec 은 "추가로 넣는 무음"이다. 합성된 줄 끝에 이미 약 0.5초 무음이 붙어 있어(실측 q1: 넣은 1.0초 → 실제 1.5초),
// 목표 쉼(H 0.9 / M 1.2 / J 1.2초)에서 0.5초를 뺀 값을 쓴다.
export const LEVEL_TARGETS: Record<string, LevelTarget> = {
  // 초등(J)은 별도 음원 실측 없이 M1(중1)을 늘여서 쓴다: J2 = M1×0.85(약 120), J1 = M1×0.75(약 105), 쉼은 M1의 1.5배(총 1.8초).
  J1: { wpm: 105, gapSec: 1.3 },
  J2: { wpm: 120, gapSec: 1.3 },
  J: { wpm: 105, gapSec: 1.3 }, // 학년 미지정 초등 단원 = J1
  M1: { wpm: 140, gapSec: 0.7 },
  M2: { wpm: 155, gapSec: 0.7 },
  M3: { wpm: 170, gapSec: 0.7 },
  M: { wpm: 155, gapSec: 0.7 }, // 학년 미지정 중학 단원 = M2
  H: { wpm: 160, gapSec: 0.4 },
};

export function findFfmpeg(): string | null {
  const root = path.join(os.homedir(), "AppData", "Local", "Microsoft", "WinGet", "Packages");
  try {
    for (const d of fs.readdirSync(root)) {
      if (!d.startsWith("Gyan.FFmpeg")) continue;
      const sub = fs.readdirSync(path.join(root, d)).find((x) => x.startsWith("ffmpeg-"));
      if (!sub) continue;
      const exe = path.join(root, d, sub, "bin", "ffmpeg.exe");
      if (fs.existsSync(exe)) return exe;
    }
  } catch {
    /* winget 경로가 없으면 PATH 의 ffmpeg 를 쓴다 */
  }
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    return null;
  }
}

function run(ff: string, args: string[]): string {
  try {
    execFileSync(ff, args, { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
    return "";
  } catch (e) {
    const err = e as { stderr?: Buffer };
    return err.stderr ? err.stderr.toString("utf-8") : "";
  }
}

/** 발화 시간(초) = 전체 길이 - 0.35초 이상 무음 */
function netSpeechSeconds(ff: string, file: string): number {
  // ffmpeg 는 분석 로그를 stderr 로 내보낸다
  const r = spawnSync(ff, ["-hide_banner", "-nostats", "-i", file, "-af", "silencedetect=noise=-38dB:d=0.35", "-f", "null", "-"]);
  const log = (r.stderr ?? Buffer.alloc(0)).toString("utf-8");
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(log);
  if (!m) throw new Error("ffmpeg 길이 읽기 실패");
  const dur = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  let sil = 0;
  for (const x of log.matchAll(/silence_duration: ([\d.]+)/g)) sil += Number(x[1]);
  return Math.max(0.5, dur - sil);
}

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;

export function renderClip(
  ff: string,
  parts: { mp3: Buffer; text: string }[],
  target: LevelTarget,
): { mp3: Buffer; beforeWpm: number; factor: number } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-clip-"));
  const f = (name: string) => path.join(dir, name).split(path.sep).join("/");
  try {
    let words = 0;
    let net = 0;
    parts.forEach((p, i) => {
      fs.writeFileSync(f(`seg${i}.mp3`), p.mp3);
      words += wordCount(p.text);
      net += netSpeechSeconds(ff, f(`seg${i}.mp3`));
    });
    const beforeWpm = words / (net / 60);
    const factor = Math.min(1.5, Math.max(0.5, target.wpm / beforeWpm));

    const list: string[] = [];
    parts.forEach((_, i) => {
      run(ff, ["-y", "-i", f(`seg${i}.mp3`), "-filter:a", `atempo=${factor.toFixed(4)}`, "-ar", "44100", "-ac", "1", f(`seg${i}.wav`)]);
      if (i > 0) list.push(`file '${f("gap.wav")}'`);
      list.push(`file '${f(`seg${i}.wav`)}'`);
    });
    run(ff, ["-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", String(target.gapSec), f("gap.wav")]);
    fs.writeFileSync(f("list.txt"), list.join("\n"));
    run(ff, ["-y", "-f", "concat", "-safe", "0", "-i", f("list.txt"), "-c:a", "libmp3lame", "-b:a", "128k", "-ar", "44100", f("out.mp3")]);
    return { mp3: fs.readFileSync(f("out.mp3")), beforeWpm, factor };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
