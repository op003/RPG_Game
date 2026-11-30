import { getMonster, getClass, getItem } from "./content";
import { d4, d20 } from "./dice";
import type { GameState, SkillDef } from "./types";

export type PlayerAction =
  | { kind: "attack" }
  | { kind: "skill"; skillId: string }
  | { kind: "item"; itemId: string }
  | { kind: "flee" };

export interface RoundResult {
  lines: { who: "banner" | "player" | "enemy" | "info"; text: string }[];
  over: null | "win" | "lose" | "fled";
}

const floor = Math.floor;

function playerHit(state: GameState, monsterDex: number): { hit: boolean; crit: boolean; roll: number } {
  const roll = d20();
  if (roll === 1) return { hit: false, crit: false, roll };
  if (roll === 20) return { hit: true, crit: true, roll };
  const p = state.player;
  const total = roll + floor(p.stats.str / 2) + p.weaponAtk;
  return { hit: total >= 10 + floor(monsterDex / 3), crit: false, roll };
}

function monsterHit(state: GameState, monsterStr: number): { hit: boolean; crit: boolean } {
  const roll = d20();
  if (roll === 1) return { hit: false, crit: false };
  if (roll === 20) return { hit: true, crit: true };
  const total = roll + floor(monsterStr / 2);
  return { hit: total >= 10 + floor(state.player.stats.dex / 3), crit: false };
}

function playerDamage(state: GameState, power: number, monsterVit: number, crit: boolean): number {
  let dmg = power + floor(state.player.stats.str / 2) + d4() - floor(monsterVit / 4);
  if (crit) dmg *= 2;
  return Math.max(1, dmg);
}

function monsterDamage(state: GameState, monsterStr: number, atkPower: number, crit: boolean): number {
  let dmg = atkPower + floor(monsterStr / 2) + d4() - floor(state.player.stats.vit / 4);
  if (crit) dmg *= 2;
  return Math.max(1, dmg);
}

function grantXp(state: GameState, xp: number): string[] {
  const lines: string[] = [];
  const p = state.player;
  p.xp += xp;
  while (p.xp >= p.level * 50) {
    p.xp -= p.level * 50;
    p.level += 1;
    p.maxHp += 10;
    p.maxMp += 5;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    lines.push(`⬆️ เลเวลอัป! ตอนนี้ Lv.${p.level} (HP/MP เต็ม + max เพิ่ม)`);
  }
  return lines;
}

/**  resolve 1 รอบเต็ม (D11): ประกาศผล → resolve ตาม DEX → ตรวจจบ */
export function performRound(state: GameState, action: PlayerAction): RoundResult {
  const b = state.battle!;
  const monster = getMonster(b.monsterId);
  const cls = getClass(state.player.classId);
  const lines: RoundResult["lines"] = [];

  lines.push({ who: "banner", text: `— ROUND ${b.round} —` });

  const playerFirst = state.player.stats.dex >= monster.dex;

  const doPlayer = () => {
    if (state.player.hp <= 0 || b.over) return;
    switch (action.kind) {
      case "attack": {
        const h = playerHit(state, monster.dex);
        if (!h.hit) {
          lines.push({ who: "player", text: `⚔️ โจมตีธรรมดา — ทอย ${h.roll} → พลาด!` });
        } else {
          const dmg = playerDamage(state, state.player.weaponAtk + 4, monster.vit, h.crit);
          b.monsterHp = Math.max(0, b.monsterHp - dmg);
          lines.push({
            who: "player",
            text: `⚔️ โจมตีธรรมดา — ทอย ${h.roll}${h.crit ? " คริติคอล! 🔥" : ""} → ดาเมจ ${dmg}`,
          });
        }
        break;
      }
      case "skill": {
        const skill = cls.skills.find((s) => s.id === action.skillId) as SkillDef;
        if (!skill || state.player.mp < skill.mp) {
          lines.push({ who: "player", text: `⚠️ ใช้ ${skill?.name ?? "สกิล"} ไม่ได้ (MP ไม่พอ)` });
          break;
        }
        state.player.mp -= skill.mp;
        if (skill.heal) {
          const heal = skill.heal + d4();
          state.player.hp = Math.min(state.player.maxHp, state.player.hp + heal);
          lines.push({ who: "player", text: `✨ ${skill.name}! ฟื้น HP ${heal} (MP -${skill.mp})` });
          break;
        }
        const h = playerHit(state, monster.dex);
        if (!h.hit) {
          lines.push({ who: "player", text: `${skill.name} — ทอย ${h.roll} → พลาด! (MP -${skill.mp})` });
        } else {
          const dmg = playerDamage(state, skill.power, monster.vit, h.crit);
          b.monsterHp = Math.max(0, b.monsterHp - dmg);
          lines.push({
            who: "player",
            text: `${skill.name} — ทอย ${h.roll}${h.crit ? " คริติคอล! 🔥" : ""} → ดาเมจ ${dmg} (MP -${skill.mp})`,
          });
        }
        break;
      }
      case "item": {
        const slot = state.inventory.find((i) => i.id === action.itemId);
        const item = getItem(action.itemId);
        if (!slot || slot.qty <= 0) {
          lines.push({ who: "player", text: `⚠️ ไม่มี ${item.name}` });
          break;
        }
        slot.qty -= 1;
        if (slot.qty <= 0) state.inventory = state.inventory.filter((i) => i.qty > 0);
        const heal = item.heal ?? 0;
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + heal);
        lines.push({ who: "player", text: `${item.icon} ใช้ ${item.name} → ฟื้น HP ${heal}` });
        break;
      }
      case "flee": {
        const roll = d20();
        const ok = roll + floor(state.player.stats.dex / 2) >= 12;
        if (ok) {
          b.over = "fled";
          lines.push({ who: "player", text: `🏃 หนีสำเร็จ! (ทอย ${roll})` });
        } else {
          lines.push({ who: "player", text: `🏃 พยายามหนี — ทอย ${roll} ไม่พอ! หนีไม่สำเร็จ` });
        }
        break;
      }
    }
  };

  const doMonster = () => {
    if (b.over === "win" || b.over === "fled" || state.player.hp <= 0) return;
    if (b.monsterHp <= 0) {
      b.over = "win";
      return;
    }
    const h = monsterHit(state, monster.dex);
    if (!h.hit) {
      lines.push({ who: "enemy", text: `${monster.icon} ${monster.name} โจมตี — คุณหลบได้!` });
    } else {
      const dmg = monsterDamage(state, monster.str, monster.atkPower, h.crit);
      state.player.hp = Math.max(0, state.player.hp - dmg);
      lines.push({
        who: "enemy",
        text: `${monster.icon} ${monster.name} ${h.crit ? "ขย้ำคริติคอล! 🔥 " : ""}→ คุณได้รับดาเมจ ${dmg}`,
      });
    }
  };

  if (playerFirst) {
    doPlayer();
    doMonster();
  } else {
    doMonster();
    doPlayer();
  }

  // ตรวจจบ
  if (!b.over) {
    if (b.monsterHp <= 0) b.over = "win";
    else if (state.player.hp <= 0) b.over = "lose";
  }

  if (b.over === "win") {
    const gold = monster.gold;
    state.player.gold += gold;
    lines.push({ who: "info", text: `🏆 ชนะ! ได้รับ ${monster.xp} XP + ${gold} ทอง` });
    lines.push(...grantXp(state, monster.xp).map((t) => ({ who: "info" as const, text: t })));
  } else if (b.over === "lose") {
    lines.push({ who: "info", text: `💀 คุณพ่ายแพ้...` });
  }

  b.round += 1;
  return { lines, over: b.over };
}
