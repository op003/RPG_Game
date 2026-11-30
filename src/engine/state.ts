import { getClass } from "./content";
import { getPlayerTile } from "../world/world";
import type { GameState, SaveFile, StatKey } from "./types";

export const SCHEMA_VERSION = 1;
const SAVE_KEY = `rpg_save_v${SCHEMA_VERSION}`;

export function createGame(name: string, classId: string): GameState {
  const cls = getClass(classId);
  const now = new Date().toISOString();
  return {
    version: SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    player: {
      name,
      classId,
      level: 1,
      xp: 0,
      gold: 50,
      hp: cls.base.maxHp,
      mp: cls.base.maxMp,
      maxHp: cls.base.maxHp,
      maxMp: cls.base.maxMp,
      stats: {
        str: cls.base.str,
        dex: cls.base.dex,
        int: cls.base.int,
        vit: cls.base.vit,
      } as Record<StatKey, number>,
      weaponAtk: cls.base.atk,
    },
    inventory: [{ id: "potion_small", qty: 2 }],
    flags: {},
    scene: { timelineId: "prologue", index: 0 },
    history: [],
    battle: null,
    map: "town",
    objective: null,
    journal: [],
  };
}

export function saveGame(state: GameState): void {
  const p = getPlayerTile(); // open world: จำตำแหน่งล่าสุดไว้ในเซฟ
  if (p) state.pos = p;
  state.updatedAt = new Date().toISOString();
  const file: SaveFile = {
    version: SCHEMA_VERSION,
    savedAt: state.updatedAt,
    state,
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(file));
}

export function loadGame(): GameState | null {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  try {
    const file = JSON.parse(raw) as SaveFile;
    if (file.version !== SCHEMA_VERSION) return null; // D4: เช็ค schema version ก่อนโหลด
    if (!file.state || !file.state.player) return null;
    const st = file.state;
    // migration (v0.2 → v0.3): fields ใหม่
    if (!st.map) st.map = "town";
    if (st.objective === undefined) st.objective = null;
    if (!st.journal) st.journal = [];
    return st;
  } catch {
    return null;
  }
}

export function hasSave(): boolean {
  return loadGame() !== null;
}

export function clearSave(): void {
  localStorage.removeItem(SAVE_KEY);
}

export function pushHistory(state: GameState, entry: string): void {
  state.history.push(entry);
  if (state.history.length > 300) state.history.splice(0, state.history.length - 300);
}
