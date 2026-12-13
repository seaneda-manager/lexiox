// 커리큘럼 카탈로그를 마크다운으로 출력: npx tsx scripts/listening-lab/print-curriculum.ts > docs/LISTENING_CURRICULUM_CATALOG.md
import { CURRICULUM, STAGES, STAGE_INFO, unitsOfStage } from "../../lib/listening-lab/curriculum";

const KIND: Record<string, string> = { ladder: "사다리", "grammar-ear": "듣기 문법", type: "유형", review: "복습", mock: "모의" };
const PHASE: Record<string, string> = { intro: "도입", focus: "집중", polish: "숙달" };
const SIT: Record<string, string> = { daily: "일상", school: "학교", shopping: "쇼핑", travel: "여행", health: "건강", announcement: "안내방송", lecture: "강연" };

const out: string[] = [];
out.push("# 리스닝 커리큘럼 카탈로그 (초5~고3, 8단계)");
out.push("");
out.push("> 자동 생성: `lib/listening-lab/curriculum.ts` → `scripts/listening-lab/print-curriculum.ts`. 직접 고치지 말고 소스를 고친다.");
out.push("> 근거: [LISTENING_GRADE_MAP.md](LISTENING_GRADE_MAP.md), [LISTENING_CURRICULUM_SPEC.md](LISTENING_CURRICULUM_SPEC.md)");
out.push("");
out.push("| 단계 | 학년 | 목표 말속도 | 쉼 | 연결 시험 | 유닛 수 |");
out.push("|---|---|---|---|---|---|");
for (const s of STAGES) {
  const i = STAGE_INFO[s];
  out.push(`| ${s} | ${i.grade} | ${i.wpm} WPM | ${i.gapSec}초 | ${i.exam} | ${unitsOfStage(s).length} |`);
}
out.push(`| 합계 | | | | | **${CURRICULUM.length}** |`);
out.push("");

for (const s of STAGES) {
  const i = STAGE_INFO[s];
  out.push(`## ${s} · ${i.grade} · ${i.label}`);
  out.push("");
  out.push("| # | 키 | 트랙 | 종류 | 능력 | 제목 | 내용 | 유형 | 상황 / 사다리 |");
  out.push("|---|---|---|---|---|---|---|---|---|");
  for (const u of unitsOfStage(s)) {
    const extra = u.ladder ? `속도${u.ladder.speed}·탈락${u.ladder.reduction}·복잡${u.ladder.complexity}` : u.situations.map((x) => SIT[x]).join("·");
    const tail = u.legacyKey ? ` ✅${u.legacyKey}` : "";
    out.push(
      `| ${u.order} | ${u.key} | ${u.track === "base" ? "Base" : "Specific"} | ${KIND[u.kind]} | ${u.ability} | ${u.title}${tail} | ${u.focus} | ${u.typeCode ? u.typeCode + (u.phase ? " " + PHASE[u.phase] : "") : ""} | ${extra} |`,
    );
  }
  out.push("");
}
console.log(out.join("\n"));
