import { createHash } from "crypto";
import type { Clip, ListeningUnit } from "./types";

/** 스크립트가 바뀌면 값이 달라진다 → 낡은 음성을 걸러 낸다. */
export function hashClip(clip: Clip): string {
  return createHash("sha1").update(JSON.stringify(clip.lines.map((l) => [l.speaker, l.text]))).digest("hex").slice(0, 16);
}

/** 강의 해설(한국어 낭독) 지문의 해시 */
export function hashText(text: string): string {
  return createHash("sha1").update(text).digest("hex").slice(0, 16);
}

export const lectureClipId = (i: number) => `lec${i + 1}`;

/** 유닛 안의 대화 클립 전부 (강의 해설은 listLectureNarrations 로 따로). */
export function listUnitClips(unit: ListeningUnit): { id: string; clip: Clip }[] {
  return [
    ...unit.drillDictation.map((d) => ({ id: d.id, clip: d.clip })),
    ...unit.drillPick.map((p) => ({ id: p.id, clip: p.clip })),
    ...unit.quiz.map((q) => ({ id: q.id, clip: q.clip })),
  ];
}

export function listLectureNarrations(unit: ListeningUnit): { id: string; text: string }[] {
  return unit.lecture.map((sc, i) => ({ id: lectureClipId(i), text: sc.narration }));
}

/** 저장된 음성 URL 을 클립에 붙인 새 유닛을 돌려준다(해시가 맞는 것만). */
export function applyClipAudio(unit: ListeningUnit, rows: { clip_id: string; script_hash: string; url: string }[]): ListeningUnit {
  const by = new Map(rows.map((r) => [r.clip_id, r]));
  const withUrl = (id: string, clip: Clip): Clip => {
    const r = by.get(id);
    return r && r.script_hash === hashClip(clip) ? { ...clip, audioUrl: r.url } : clip;
  };
  return {
    ...unit,
    lecture: unit.lecture.map((sc, i) => {
      const r = by.get(lectureClipId(i));
      return r && r.script_hash === hashText(sc.narration) ? { ...sc, audioUrl: r.url } : sc;
    }),
    drillDictation: unit.drillDictation.map((d) => ({ ...d, clip: withUrl(d.id, d.clip) })),
    drillPick: unit.drillPick.map((p) => ({ ...p, clip: withUrl(p.id, p.clip) })),
    quiz: unit.quiz.map((q) => ({ ...q, clip: withUrl(q.id, q.clip) })),
  };
}
