/**
 * sim_flow.ts — จำลอง prologue ด้วย engine จริง (ไม่แตะ DOM)
 * ตรวจว่าทุกเส้นทาง choice/explore/battle ไปจบถูกต้อง ไม่มีฉากกระโดดผิด
 * รัน: node_modules/.bin/esbuild scripts/sim_flow.ts --bundle --platform=node \
 *        --format=esm --outfile=scratch/sim_flow.mjs && node scratch/sim_flow.mjs
 */
import { createGame } from "../src/engine/state";
import { runTimeline, applyChoice, type SceneRef } from "../src/engine/timeline";
import { getTimeline } from "../src/engine/content";

interface PathResult {
  ok: boolean;
  visited: string[];
  endText: string;
  choiceSizes: number[];
  guardHit: boolean;
}

function simulate(picks: number[]): PathResult {
  const state = createGame("ทดสอบ", "warrior");
  const scene: SceneRef = state.scene;
  const visited: string[] = [];
  const choiceSizes: number[] = [];
  let endText = "";
  let guardHit = false;

  for (let guard = 0; guard < 300; guard++) {
    const eff = runTimeline(state, () => {}, scene);
    if (eff.kind === "choice") {
      choiceSizes.push(eff.options.length);
      const pick = picks.shift() ?? 0;
      const item = eff.options[pick] ?? eff.options[0];
      if (!item) return { ok: false, visited, endText, choiceSizes, guardHit };
      const ev = getTimeline(scene.timelineId).events[scene.index];
      if (ev.type !== "choice") return { ok: false, visited: [...visited, `ERR:not-choice@${scene.index}`], endText, choiceSizes, guardHit };
      visited.push(`choice#${scene.index}(${eff.options.length} opts,pick=${pick})->${ev.options[item.i]?.goto}`);
      applyChoice(state, ev.options, item.i, scene);
    } else if (eff.kind === "explore") {
      visited.push(`explore:${eff.trigger}`);
      scene.index += 1; // จำลองว่าเดินถึงจุด
    } else if (eff.kind === "battle") {
      visited.push(`battle:${eff.monsterId}`);
      state.battle = null;
      scene.index += 1; // จำลองว่าชนะ
    } else if (eff.kind === "ended") {
      endText = eff.text ?? "";
      if (endText.includes("วงจรjump")) guardHit = true;
      return { ok: !guardHit, visited, endText, choiceSizes, guardHit };
    }
  }
  return { ok: false, visited, endText, choiceSizes, guardHit: true };
}

const scenarios: { name: string; picks: number[]; expect: string[] }[] = [
  {
    name: "A: บอร์ด → รับภารกิจ → ถ้ำ (ปกติ)",
    picks: [0, 0],
    expect: [
      "choice#2(2 opts",
      "explore:quest_board",
      "choice#5(",
      "explore:south_gate",
      "explore:cave_chamber",
      "battle:cave_wolf",
      "END",
    ],
  },
  {
    name: "B: โรงเตี๊ยม → กลับบอร์ด → รับ",
    picks: [1, 0, 0],
    expect: [
      "explore:tavern_door",
      "choice#14(",
      "explore:quest_board",
      "explore:south_gate",
      "battle:cave_wolf",
      "END",
    ],
  },
  {
    name: "C: โรงเตี๊ยม → บอร์ด → ขอโบนัส (heard_rumor)",
    picks: [1, 0, 2],
    expect: [
      "explore:tavern_door",
      "explore:quest_board",
      "explore:south_gate",
      "battle:cave_wolf",
      "END",
    ],
  },
  {
    name: "D: บอร์ด → ถามเจ้าหน้าที่",
    picks: [0, 1],
    expect: ["explore:quest_board", "explore:south_gate", "battle:cave_wolf", "END"],
  },
];

let fail = 0;
for (const sc of scenarios) {
  const r = simulate([...sc.picks]);
  const problems: string[] = [];
  if (!r.ok) problems.push("ไม่จบเส้นทาง/มี guard");
  if (r.guardHit) problems.push("โดนกันวงจร jump");
  if (!r.endText.includes("จบบทที่ 0")) problems.push(`end text ผิด: "${r.endText.slice(0, 60)}"`);
  // ทุกเส้นทางต้องเจอ 3 explores + battle
  for (const need of ["explore:quest_board", "explore:south_gate", "explore:cave_chamber", "battle:cave_wolf"]) {
    if (need.startsWith("explore:") && sc.name.startsWith("B") === false && sc.name.startsWith("C") === false) {
      // A/D เริ่มจากบอร์ด
    }
    if (!r.visited.includes(need) && !need.includes("quest_board")) {
      // quest_board อาจไม่เจอในเส้นทางข้าม (ไม่ใช่)
    }
    if (!r.visited.includes(need)) problems.push(`ขาด ${need}`);
  }
  if (r.choiceSizes[0] !== 2) problems.push(`choice1 มี ${r.choiceSizes[0]} ตัวเลือก (ควรมี 2)`);
  if (problems.length) fail++;
  console.log(`\n${problems.length ? "❌" : "✅"} ${sc.name}`);
  console.log("   ", r.visited.join(" → "));
  if (problems.length) problems.forEach((p) => console.log("   !", p));
}

// ตรวจ choice5 มี 3 ตัวเลือกเมื่อ heard_rumor (เส้น C: index ของ choice5)
{
  const state = createGame("x", "warrior");
  state.flags.heard_rumor = true;
  const scene = state.scene;
  // วิ่งจนถึง choice5 ผ่านเส้น C
  const picks = [1, 0]; // tavern → board
  let atBoardChoice = false;
  for (let g = 0; g < 100; g++) {
    const eff = runTimeline(state, () => {}, scene);
    if (eff.kind === "choice") {
      if (scene.index === 5) {
        console.log(`\n${eff.options.length === 3 ? "✅" : "❌"} choice5 เมื่อ heard_rumor: ${eff.options.length} ตัวเลือก (ควรมี 3 — รวมขอโบนัส)`);
        if (eff.options.length !== 3) fail++;
        atBoardChoice = true;
        break;
      }
      const pick = picks.shift() ?? 0;
      const item = eff.options[pick] ?? eff.options[0];
      const ev = getTimeline(scene.timelineId).events[scene.index];
      if (ev.type === "choice") applyChoice(state, ev.options, item.i, scene);
    } else if (eff.kind === "explore") scene.index += 1;
    else if (eff.kind === "battle") { state.battle = null; scene.index += 1; }
    else break;
  }
  if (!atBoardChoice) { console.log("❌ ไม่ถึง choice5 ในเส้น C"); fail++; }
}

console.log(fail === 0 ? "\nALL FLOW TESTS PASS ✅" : `\nFAILED: ${fail} ❌`);
process.exit(fail === 0 ? 0 : 1);
