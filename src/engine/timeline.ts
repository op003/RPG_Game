import { getMonster, getTimeline } from "./content";
import { pushHistory } from "./state";
import type { ChoiceOption, Condition, GameState, TimelineEvent } from "./types";

export interface ChoiceItem {
  i: number;
  text: string;
}

export type RunnerEffect =
  | { kind: "choice"; prompt?: string; options: ChoiceItem[] }
  | { kind: "battle"; monsterId: string }
  | { kind: "explore"; trigger: string; journal?: string }
  | { kind: "ended"; text?: string }
  | { kind: "idle" };

export interface SceneRef {
  timelineId: string;
  index: number;
}

export function checkCondition(cond: Condition, flags: GameState["flags"]): boolean {
  const v = flags[cond.flag];
  if (cond.truthy !== undefined) return cond.truthy ? !!v : !v;
  if (cond.equals !== undefined) return v === cond.equals;
  return !!v;
}

/** รัน timeline จาก scene.index จนถึงเหตุการณ์ที่รอผู้เล่น (choice/battle/end) (D7) */
export function runTimeline(
  state: GameState,
  onText: (text: string) => void,
  scene: SceneRef = state.scene
): RunnerEffect {
  const tl = getTimeline(scene.timelineId);
  const guardLimit = tl.events.length * 4; // กันวงจรผิดพลาด
  let hops = 0;

  while (scene.index < tl.events.length) {
    if (++hops > guardLimit) {
      return { kind: "ended", text: "⚠️ เนื้อเรื่องมีปัญหา (วงจรjump) — กรุณาโหลดเซฟ" };
    }
    const ev: TimelineEvent = tl.events[scene.index];
    switch (ev.type) {
      case "text": {
        if (ev.set) Object.assign(state.flags, ev.set);
        pushHistory(state, ev.text);
        onText(ev.text);
        scene.index += 1;
        break;
      }
      case "set": {
        state.flags[ev.key] = ev.value;
        scene.index += 1;
        break;
      }
      case "jump": {
        scene.index = ev.to;
        break;
      }
      case "if": {
        const ok = checkCondition(ev.condition, state.flags);
        scene.index = ok ? ev.then : ev.else ?? scene.index + 1;
        break;
      }
      case "reward": {
        if (ev.gold) {
          state.player.gold += ev.gold;
          const msg = `💰 ได้รับ ${ev.gold} ทอง`;
          pushHistory(state, msg);
          onText(msg);
        }
        if (ev.itemId && ev.qty) {
          const slot = state.inventory.find((i) => i.id === ev.itemId);
          if (slot) slot.qty += ev.qty;
          else state.inventory.push({ id: ev.itemId, qty: ev.qty });
          const msg = `🎁 ได้รับไอเทม x${ev.qty}`;
          pushHistory(state, msg);
          onText(msg);
        }
        scene.index += 1;
        break;
      }
      case "choice": {
        const options: ChoiceItem[] = ev.options
          .map((o, i) => ({ o, i }))
          .filter(({ o }) => !o.condition || checkCondition(o.condition, state.flags))
          .map(({ o, i }) => ({ i, text: o.text }));
        return { kind: "choice", prompt: ev.prompt, options };
      }
      case "explore": {
        return { kind: "explore", trigger: ev.trigger, journal: ev.journal };
      }
      case "battle": {
        const monster = getMonster(ev.monsterId);
        const ambush = !!state.flags.ambush;
        state.battle = {
          monsterId: monster.id,
          monsterHp: ambush ? Math.max(1, monster.hp - 8) : monster.hp,
          round: 1,
          over: null,
        };
        if (ambush) delete state.flags.ambush; // ใช้ผลข่าวลือครั้งเดียว
        return { kind: "battle", monsterId: monster.id };
      }
      case "end": {
        return { kind: "ended", text: ev.text };
      }
    }
  }
  return { kind: "ended", text: "— เส้นทางปัจจุบันสิ้นสุดลง —" };
}

/** เลือกตัวเลือก → ใช้ set + goto แล้วรันต่อ */
export function applyChoice(
  state: GameState,
  options: ChoiceOption[],
  chosenIndex: number,
  scene: SceneRef = state.scene
): void {
  const opt = options[chosenIndex];
  if (!opt) return;
  if (opt.set) Object.assign(state.flags, opt.set);
  pushHistory(state, `▸ เลือก: ${opt.text}`);
  scene.index = opt.goto ?? scene.index + 1;
}
