import type { ClassDef, ItemDef, MonsterDef, TimelineDef } from "./types";
import classesJson from "../../content/classes.json";
import monstersJson from "../../content/monsters.json";
import itemsJson from "../../content/items.json";
import prologueJson from "../../content/timelines/prologue.json";
import villagerJson from "../../content/timelines/villager.json";
import caveLockedJson from "../../content/timelines/cave_locked.json";

const classes = classesJson as unknown as Record<string, ClassDef>;
const monsters = monstersJson as unknown as Record<string, MonsterDef>;
const items = itemsJson as unknown as Record<string, ItemDef>;

const timelines: Record<string, TimelineDef> = {
  prologue: prologueJson as unknown as TimelineDef,
  villager: villagerJson as unknown as TimelineDef,
  cave_locked: caveLockedJson as unknown as TimelineDef,
};

export const CLASSES = classes;
export const MONSTERS = monsters;
export const ITEMS = items;

export function getClass(id: string): ClassDef {
  const c = classes[id];
  if (!c) throw new Error(`Unknown class: ${id}`);
  return c;
}

export function getMonster(id: string): MonsterDef {
  const m = monsters[id];
  if (!m) throw new Error(`Unknown monster: ${id}`);
  return m;
}

export function getItem(id: string): ItemDef {
  const i = items[id];
  if (!i) throw new Error(`Unknown item: ${id}`);
  return i;
}

export function getTimeline(id: string): TimelineDef {
  const t = timelines[id];
  if (!t) throw new Error(`Unknown timeline: ${id}`);
  return t;
}
