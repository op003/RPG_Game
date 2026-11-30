export type StatKey = "str" | "dex" | "int" | "vit";

export interface SkillDef {
  id: string;
  name: string;
  mp: number;
  power: number;
  heal?: number;
  target: "one" | "self";
  desc: string;
}

export interface ClassDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  base: {
    maxHp: number;
    maxMp: number;
    str: number;
    dex: number;
    int: number;
    vit: number;
    atk: number;
  };
  skills: SkillDef[];
}

export interface MonsterDef {
  id: string;
  name: string;
  icon: string;
  art?: string; // path ภาพศัตรูสำหรับจอต่อสู้ (AI-generated)
  hp: number;
  str: number;
  dex: number;
  vit: number;
  atkPower: number;
  xp: number;
  gold: number;
  desc?: string;
}

export interface ItemDef {
  id: string;
  name: string;
  icon: string;
  type: "consumable";
  heal?: number;
  desc: string;
}

/* ---------- Timeline events (D7) ---------- */

export interface Condition {
  flag: string;
  equals?: boolean | number | string;
  truthy?: boolean;
}

export interface ChoiceOption {
  text: string;
  goto?: number;
  set?: Record<string, boolean | number | string>;
  condition?: Condition;
}

export type TimelineEvent =
  | { type: "text"; text: string; set?: Record<string, boolean | number | string> }
  | { type: "choice"; prompt?: string; options: ChoiceOption[] }
  | { type: "set"; key: string; value: boolean | number | string }
  | { type: "if"; condition: Condition; then: number; else?: number }
  | { type: "jump"; to: number }
  | { type: "explore"; trigger: string; journal?: string }
  | { type: "reward"; gold?: number; itemId?: string; qty?: number }
  | { type: "battle"; monsterId: string }
  | { type: "end"; text?: string };

export interface TimelineDef {
  id: string;
  title: string;
  events: TimelineEvent[];
}

/* ---------- Battle (D2 / D11) ---------- */

export interface BattleState {
  monsterId: string;
  monsterHp: number;
  round: number;
  over: null | "win" | "lose" | "fled";
  source?: "timeline" | "roam"; // roam = เจอศัตรูเดินในแมพ (open world)
}

/* ---------- Game state (D4) ---------- */

export interface PlayerState {
  name: string;
  classId: string;
  level: number;
  xp: number;
  gold: number;
  hp: number;
  mp: number;
  maxHp: number;
  maxMp: number;
  stats: Record<StatKey, number>;
  weaponAtk: number;
}

export interface GameState {
  version: number;
  createdAt: string;
  updatedAt: string;
  player: PlayerState;
  inventory: { id: string; qty: number }[];
  flags: Record<string, boolean | number | string>;
  scene: { timelineId: string; index: number };
  history: string[];
  battle: BattleState | null;
  map: string;                              // แมพปัจจุบัน (open world)
  pos?: { x: number; y: number };           // ตำแหน่งล่าสุด (ไทล์) สำหรับโหลดเซฟ
  objective: { trigger: string; text: string } | null; // เป้าหมายปัจจุบัน
  journal: string[];                        // บันทึกเควส
}

export interface SaveFile {
  version: number;
  savedAt: string;
  state: GameState;
}
