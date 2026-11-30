/**
 * world.ts — Phaser explorable world (v0.3.0 Open World)
 * - Multi-map registry: town / forest / cave (JSON per map: content/maps/*.json)
 * - exit อิสระ (switchMap), spawns ตามชื่อ, onEnter dispatch ให้ main (เนื้อเรื่อง)
 * - Roamers: มอนสเตอร์เดินในแมพ → contact → callbacks.onRoamContact
 * พูดกับ main.ts ผ่าน: CustomEvent "rpg-trigger" | "rpg-mapchange" + callbacks
 */
import Phaser from "phaser";

import townRaw from "../../content/maps/town.json";
import forestRaw from "../../content/maps/forest.json";
import caveRaw from "../../content/maps/cave.json";

const asset = (p: string) => import.meta.env.BASE_URL + "assets/" + p;

/* ---------------- map schema ---------------- */
interface TileRef { t: [number, number]; c?: boolean }
interface LowO { x: number; y: number; t: TileRef["t"] }
interface HighO { x: number; y: number; t: TileRef["t"] }
interface NpcDef { id: string; name: string; x: number; y: number; sprite: string; facing: "up" | "down" | "left" | "right"; timelineId: string; tag: string }
interface TriggerDef {
  id: string; x: number; y: number; w: number; h: number;
  exit?: { to: string; spawn: string };
  onEnter?: { timeline: string; once?: string; require?: unknown };
}
interface RoamerDef { id: string; monsterId: string; sprite: string; x: number; y: number; area: [number, number, number, number] }
interface MapData {
  id: string; name: string; tileset: string; tileSize: number;
  width: number; height: number;
  spawn: { x: number; y: number; facing: NpcDef["facing"] };
  spawns?: Record<string, { x: number; y: number; facing: NpcDef["facing"] }>;
  ground: number[][][];
  low: LowO[]; high: HighO[]; collisions: number[][];
  triggers: TriggerDef[];
  npcs: NpcDef[];
  roamers?: RoamerDef[];
}

const TOWN = townRaw as unknown as MapData;
const FOREST = forestRaw as unknown as MapData;
const CAVE = caveRaw as unknown as MapData;
const REGISTRY: Record<string, MapData> = { town: TOWN, forest: FOREST, cave: CAVE };

let startMapId = "town";
let startPos: { x: number; y: number } | undefined;
export function setStartMap(id: string, pos?: { x: number; y: number }): void {
  if (REGISTRY[id]) startMapId = id;
  startPos = pos;
}
export function getCurrentMapId(): string | null {
  return sceneRef?.getMapId() ?? null;
}
export function hasTrigger(mapId: string, triggerId: string): boolean {
  return !!REGISTRY[mapId]?.triggers.some((t) => t.id === triggerId);
}

export interface WorldCallbacks {
  onTrigger: (def: TriggerDef) => void;
  onNpcTalk: (timelineId: string, npcName: string) => void;
  onRoamContact: (monsterId: string, roamerId: string) => void;
  onMapChange: (mapId: string, x: number, y: number) => void;
}

let movementEnabled = true;
let targetTrigger: string | null = null;
let sceneRef: WorldScene | null = null;

export function setMovementEnabled(on: boolean): void {
  movementEnabled = on;
  sceneRef?.applyInput();
}
export function isMovementEnabled(): boolean {
  return movementEnabled;
}
export function setTargetTrigger(id: string | null): void {
  targetTrigger = id;
}
export function removeRoamer(roamerId: string): void {
  sceneRef?.removeRoamer(roamerId);
}
/** อนาล็อกบนจอสัมผัส (Guardian Tales style) — ค่า -1..1 ต่อแกน */
let analog = { x: 0, y: 0 };
export function setAnalog(x: number, y: number): void {
  analog.x = x;
  analog.y = y;
}
/** ปุ่มโต้ตอบบนจอ (เทียบกับ Space/E) */
export function requestInteract(): void {
  sceneRef?.interact();
}
export function switchToMap(toId: string, spawnName?: string, pos?: { x: number; y: number }): void {
  sceneRef?.switchMap(toId, spawnName, pos);
}
export function getPlayerTile(): { x: number; y: number } | null {
  return sceneRef?.getPlayerTile() ?? null;
}

const SPEED = 85;

class WorldScene extends Phaser.Scene {
  private cb!: WorldCallbacks;
  private mapData!: MapData;
  private groundLayer!: Phaser.Tilemaps.TilemapLayer;
  private collLayer!: Phaser.Tilemaps.TilemapLayer;
  private lowLayer!: Phaser.Tilemaps.TilemapLayer;
  private highLayer!: Phaser.Tilemaps.TilemapLayer;
  private triggerZones: Phaser.GameObjects.Zone[] = [];
  private npcSprites: Phaser.GameObjects.Sprite[] = [];
  private roamerSprites: { sprite: Phaser.GameObjects.Sprite; def: RoamerDef; nextAt: number; tx: number; ty: number; contactUntil: number }[] = [];
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursor!: Phaser.Types.Input.Keyboard.CursorKeys;
  private space!: Phaser.Input.Keyboard.Key;
  private eKey!: Phaser.Input.Keyboard.Key;
  private targetGfx!: Phaser.GameObjects.Graphics;
  private colliders: Phaser.Physics.Arcade.Collider[] = [];
  private lastTriggerId: string | null = null;
  private animsDone = false;

  constructor() {
    super("world");
  }

  getMapId(): string {
    return this.mapData?.id ?? "";
  }

  preload(): void {
    const tilesets = new Set([TOWN.tileset, FOREST.tileset, CAVE.tileset]);
    for (const t of tilesets) this.load.image(t.replace("assets/", ""), asset(t.replace("assets/", "")));
    this.load.image("pc", asset("characters/character_generic.png"));
    this.load.image("gobot", asset("characters/gobot_field.png"));
    for (const m of Object.values(REGISTRY)) {
      for (const r of m.roamers ?? []) this.load.image(r.sprite, asset(r.sprite.replace("assets/", "")));
    }
  }

  create(): void {
    sceneRef = this;
    this.animsWalking();

    const kb = this.input.keyboard;
    if (kb) {
      this.cursor = kb.createCursorKeys();
      this.space = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.eKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      kb.on("keydown-A", () => this.tryNpcTalk());
      kb.on("keydown-D", () => this.tryNpcTalk());
    }

    this.buildMap(startMapId, undefined, startPos);
    startPos = undefined;
    this.applyInput();
  }

  private animsWalking(): void {
    if (this.animsDone) return;
    this.animsDone = true;
    const mk = (name: string, start: number, end: number) => {
      if (this.anims.exists(name)) return;
      this.anims.create({
        key: name,
        frames: this.anims.generateFrameNumbers("pc", { start, end }),
        frameRate: 8,
        repeat: -1,
      });
    };
    mk("walk-down", 20, 23);
    mk("walk-left", 24, 27);
    mk("walk-right", 28, 31);
    mk("walk-up", 32, 35);
  }

  /* ---------- map build / switch ---------- */
  private buildMap(mapId: string, spawnName?: string, pos?: { x: number; y: number }): void {
    const map = REGISTRY[mapId];
    if (!map) return;
    this.clearMap();
    this.mapData = map;

    const tilesetKey = map.tileset.replace("assets/", "");
    // JSON เก็บเป็นคู่ [col,row] → Phaser ต้องการ index = col + row*12
    const dataIdx = map.ground.map((row) => row.map((t) => t[0] + t[1] * 12));
    const tilemap = this.make.tilemap({ data: dataIdx, tileWidth: map.tileSize, tileHeight: map.tileSize });
    const ts = tilemap.addTilesetImage("tiles", tilesetKey, map.tileSize, map.tileSize)!;

    this.groundLayer = tilemap.createLayer(0, ts, 0, 0)!;
    this.groundLayer.setDepth(0);
    this.groundLayer.setCollisionByProperty({ c: true });

    this.lowLayer = tilemap.createBlankLayer("low", ts)!;
    this.lowLayer.setDepth(1);
    for (const o of map.low) this.lowLayer.putTileAt(o.t[0] + o.t[1] * 12, o.x, o.y);

    this.highLayer = tilemap.createBlankLayer("high", ts)!;
    this.highLayer.setDepth(99999);
    for (const o of map.high) this.highLayer.putTileAt(o.t[0] + o.t[1] * 12, o.x, o.y);

    // collision layer สำหรับ rectangles (มองไม่เห็น — physics ใช้ tile data)
    this.collLayer = tilemap.createBlankLayer("coll", ts)!;
    this.collLayer.setVisible(false);
    for (const c of map.collisions) {
      for (let y = 0; y < c[3]; y++) {
        for (let x = 0; x < c[2]; x++) {
          const t = this.collLayer.putTileAt(0, c[0] + x, c[1] + y); // index0 = ผนัง (0,0)
          if (t) t.properties = { ...t.properties, c: true };
        }
      }
    }
    this.collLayer.setCollisionByProperty({ c: true });

    // spawn (pos = ตำแหน่งจากเซฟ ทับ spawn ปกติ)
    const spawn = (spawnName && map.spawns?.[spawnName]) || map.spawn;
    const px = pos ? pos.x * map.tileSize + 8 : spawn.x * map.tileSize + 8;
    const py = pos ? pos.y * map.tileSize + 8 : spawn.y * map.tileSize + 8;
    if (!this.player) {
      this.player = this.physics.add.sprite(px, py, "pc");
      this.player.setDepth(100);
      this.player.setCollideWorldBounds(true);
    } else {
      this.player.setPosition(px, py);
      this.player.body?.reset(px, py);
    }
    this.face(pos ? "down" : spawn.facing);
    this.colliders.push(this.physics.add.collider(this.player, this.groundLayer));
    this.colliders.push(this.physics.add.collider(this.player, this.collLayer));

    // triggers
    for (const def of map.triggers) {
      const zone = this.add.zone(
        def.x * map.tileSize + (def.w * map.tileSize) / 2,
        def.y * map.tileSize + (def.h * map.tileSize) / 2,
        def.w * map.tileSize,
        def.h * map.tileSize,
      );
      this.physics.add.existing(zone, true);
      zone.setData("def", def);
      this.triggerZones.push(zone);
      this.colliders.push(this.physics.add.overlap(this.player, zone, () => this.onTriggerZone(zone)));
    }

    // npcs
    for (const npc of map.npcs) {
      const s = this.physics.add.sprite(npc.x * 16 + 8, npc.y * 16 + 8, npc.sprite);
      s.setDepth(100);
      s.setCollideWorldBounds(true);
      s.setData("npc", npc);
      this.colliders.push(this.physics.add.collider(s, this.groundLayer));
      this.colliders.push(this.physics.add.collider(s, this.collLayer));
      this.npcSprites.push(s);
      this.faceSprite(s, npc.facing);
    }

    // roamers
    for (const r of map.roamers ?? []) {
      const s = this.add.sprite(r.x * 16 + 8, r.y * 16 + 8, r.sprite);
      s.setDepth(100);
      const entry = { sprite: s, def: r, nextAt: 0, tx: s.x, ty: s.y, contactUntil: 0 };
      this.roamerSprites.push(entry);
      this.pickRoamerTarget(entry);
    }

    // camera + world bounds
    this.cameras.main.setBounds(0, 0, map.width * map.tileSize, map.height * map.tileSize);
    this.cameras.main.setZoom(2);
    this.physics.world.setBounds(0, 0, map.width * map.tileSize, map.height * map.tileSize);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    if (!this.targetGfx) this.targetGfx = this.add.graphics().setDepth(99998);

    const tx = Math.floor(px / map.tileSize);
    const ty = Math.floor(py / map.tileSize);
    window.dispatchEvent(new CustomEvent("rpg-mapchange", { detail: { mapId, x: tx, y: ty } }));
    this.cb?.onMapChange(mapId, tx, ty);
  }

  private clearMap(): void {
    for (const c of this.colliders) this.physics.world.removeCollider(c);
    this.colliders = [];
    this.groundLayer?.destroy();
    this.lowLayer?.destroy();
    this.highLayer?.destroy();
    this.collLayer?.destroy();
    for (const z of this.triggerZones) z.destroy();
    this.triggerZones = [];
    for (const s of this.npcSprites) s.destroy();
    this.npcSprites = [];
    for (const r of this.roamerSprites) r.sprite.destroy();
    this.roamerSprites = [];
    this.targetGfx?.clear();
    this.lastTriggerId = null;
  }

  switchMap(toId: string, spawnName?: string, pos?: { x: number; y: number }): void {
    if (!REGISTRY[toId]) return;
    this.buildMap(toId, spawnName, pos);
    this.applyInput();
  }

  getPlayerTile(): { x: number; y: number } {
    return { x: Math.floor(this.player.x / 16), y: Math.floor(this.player.y / 16) };
  }

  removeRoamer(roamerId: string): void {
    const i = this.roamerSprites.findIndex((r) => r.def.id === roamerId);
    if (i >= 0) {
      this.roamerSprites[i].sprite.destroy();
      this.roamerSprites.splice(i, 1);
    }
  }

  private face(f: NpcDef["facing"]): void {
    if (f === "down") this.player.setFrame(0);
    else if (f === "up") this.player.setFrame(8);
    else this.player.setFrame(4);
  }
  private faceSprite(s: Phaser.GameObjects.Sprite, f: NpcDef["facing"]): void {
    if (f === "down") s.setFrame(0);
    else if (f === "up") s.setFrame(8);
    else s.setFrame(4);
  }

  applyInput(): void {
    if (!this.player) return;
    if (!movementEnabled) {
      this.player.anims.stop();
      this.cursor?.left.reset();
      this.cursor?.right.reset();
      this.cursor?.up.reset();
      this.cursor?.down.reset();
    }
  }

  private onTriggerZone(zone: Phaser.GameObjects.Zone): void {
    if (!movementEnabled) return;
    const def = zone.getData("def") as TriggerDef;
    if (this.lastTriggerId === def.id) return; // ยืนนิ่งบน tile เดิม → ไม่ยิงซ้ำ
    this.lastTriggerId = def.id;
    window.dispatchEvent(new CustomEvent("rpg-trigger", { detail: def }));
    this.cb?.onTrigger(def);
  }

  interact(): void {
    this.tryNpcTalk();
  }

  private tryNpcTalk(): void {
    if (!movementEnabled) return;
    const p = this.player;
    let best: Phaser.GameObjects.Sprite | null = null;
    let bestD = 26;
    for (const s of this.npcSprites) {
      const d = Phaser.Math.Distance.Between(p.x, p.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) {
      const npc = best.getData("npc") as NpcDef;
      this.faceSprite(p, p.x < best.x ? "right" : "left");
      this.cb?.onNpcTalk(npc.timelineId, npc.name);
    }
  }

  /* ---------- roamers ---------- */
  private pickRoamerTarget(r: { def: RoamerDef; tx: number; ty: number }): void {
    const [ax, ay, aw, ah] = r.def.area;
    r.tx = (ax + Math.random() * aw) * 16 + 8;
    r.ty = (ay + Math.random() * ah) * 16 + 8;
  }

  private updateRoamers(now: number): void {
    for (const r of this.roamerSprites) {
      const d = Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, r.tx, r.ty);
      if (d < 3) {
        if (now >= r.nextAt) {
          this.pickRoamerTarget(r);
          r.nextAt = now + 1200 + Math.random() * 2500;
        }
      } else {
        const ang = Phaser.Math.Angle.Between(r.sprite.x, r.sprite.y, r.tx, r.ty);
        r.sprite.x += Math.cos(ang) * 28 / 60;
        r.sprite.y += Math.sin(ang) * 28 / 60;
        if (Math.abs(Math.cos(ang)) > 0.3) r.sprite.setFlipX(Math.cos(ang) < 0);
      }
      if (movementEnabled && this.cb && now >= r.contactUntil) {
        const dist = Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, this.player.x, this.player.y);
        if (dist < 14) {
          r.contactUntil = now + 5000; // กันย้ำทันทีหลังจบ battle (esp. ตอนหนี)
          this.cb.onRoamContact(r.def.monsterId, r.def.id);
        }
      }
      r.sprite.setDepth(r.sprite.y + 100);
    }
  }

  /* ---------- loop ---------- */
  update(_time: number, _delta: number): void {
    if (!this.player || !this.mapData) return;
    const now = this.time.now;
    this.updateRoamers(now);

    // marker (pulse)
    this.targetGfx?.clear();
    if (targetTrigger) {
      const def = this.mapData.triggers.find((t) => t.id === targetTrigger);
      if (def) {
        const pulse = 0.6 + 0.4 * Math.sin(now / 250);
        this.targetGfx.lineStyle(2, 0xffd34d, pulse);
        this.targetGfx.strokeRect(def.x * 16 - 2, def.y * 16 - 2, def.w * 16 + 4, def.h * 16 + 4);
        const cx = (def.x + def.w / 2) * 16;
        const cy = (def.y + def.h / 2) * 16;
        this.targetGfx.lineStyle(1, 0xffd34d, pulse * 0.5);
        this.targetGfx.strokeRect(cx - 10, cy - 10, 20, 20);
      }
    }

    if (!movementEnabled || !this.cursor) return;
    const v = this.player.body as Phaser.Physics.Arcade.Body;
    const left = this.cursor.left.isDown;
    const right = this.cursor.right.isDown;
    const up = this.cursor.up.isDown;
    const down = this.cursor.down.isDown;
    const active = left || right || up || down;

    if (left && !right) { v.setVelocityX(-SPEED); this.player.setFlipX(true); }
    else if (right && !left) { v.setVelocityX(SPEED); this.player.setFlipX(false); }
    else v.setVelocityX(0);

    if (up && !down) v.setVelocityY(-SPEED);
    else if (down && !up) v.setVelocityY(SPEED);
    else v.setVelocityY(0);

    // อนาล็อกจอสัมผัส (ถ้ากดอยู่) ทับคีย์บอร์ด
    const aLen = Math.hypot(analog.x, analog.y);
    const analogOn = aLen > 0.2;
    if (analogOn) {
      v.setVelocityX(analog.x * SPEED);
      v.setVelocityY(analog.y * SPEED);
    }

    const walking = active || analogOn;
    if (walking) {
      if (analogOn) {
        if (Math.abs(analog.x) > Math.abs(analog.y)) {
          this.player.setFlipX(analog.x < 0);
          this.player.anims.play(analog.x < 0 ? "walk-left" : "walk-right", true);
        } else {
          this.player.anims.play(analog.y < 0 ? "walk-up" : "walk-down", true);
        }
      } else if (up) this.player.anims.play("walk-up", true);
      else if (down) this.player.anims.play("walk-down", true);
      else if (left) this.player.anims.play("walk-left", true);
      else this.player.anims.play("walk-right", true);
    } else {
      this.player.anims.stop();
      const f = Number(this.player.frame.name);
      if (f !== 0 && f !== 4 && f !== 8 && f !== 12) this.player.setFrame(0);
    }

    if (Phaser.Input.Keyboard.JustDown(this.space)) this.tryNpcTalk();
    if (Phaser.Input.Keyboard.JustDown(this.eKey)) this.tryNpcTalk();
  }
}

export function createWorld(parent: HTMLElement, cb: WorldCallbacks): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#101418",
    pixelArt: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: parent.clientWidth || window.innerWidth,
      height: parent.clientHeight || window.innerHeight,
    },
    physics: {
      default: "arcade",
      arcade: { gravity: { x: 0, y: 0 }, debug: false },
    },
    scene: [WorldScene],
    callbacks: {
      postBoot: (game) => {
        const scene = game.scene.getScene("world") as WorldScene;
        if (scene) (scene as unknown as { cb: WorldCallbacks }).cb = cb;
      },
    },
  });
}
