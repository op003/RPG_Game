import Phaser from "phaser";
import townRaw from "../../content/maps/town.json";

/* ---------- map data (จาก scripts/gen_town.py) ---------- */
interface MapData {
  id: string;
  name: string;
  tileset: string;
  tileSize: number;
  width: number;
  height: number;
  spawn: { x: number; y: number; facing: string };
  ground: number[][][];
  low: { x: number; y: number; t: number[] }[];
  high: { x: number; y: number; t: number[] }[];
  collisions: number[][];
  triggers: { id: string; x: number; y: number; w: number; h: number }[];
  npcs: { id: string; x: number; y: number; facing: string; timeline: string; sprite: string }[];
}

const MAP = townRaw as unknown as MapData;
const T = MAP.tileSize;

export interface WorldCallbacks {
  onTrigger: (triggerId: string) => void;
  onNpcTalk: (timelineId: string) => void;
}

let movementEnabled = false;
export function setMovementEnabled(v: boolean): void {
  movementEnabled = v;
}
export function isMovementEnabled(): boolean {
  return movementEnabled;
}

let targetTrigger: string | null = null;
export function setTargetTrigger(id: string | null): void {
  targetTrigger = id;
}

/* frame indices ในชีต 18x18 (4 คอลัมน์ x 9 แถว) */
const ANIM = {
  walk_down: [20, 21, 22, 23],
  walk_right: [24, 25, 26, 27],
  walk_up: [28, 29, 30, 31],
  walk_left: [32, 33, 34, 35],
  idle_down: 0,
  idle_right: 8,
  idle_up: 12,
  idle_left: 16,
} as const;

const SPEED = 85;

class WorldScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private triggerZones: { zone: Phaser.GameObjects.Zone; id: string; inside: boolean }[] = [];
  private npcZones: { zone: Phaser.GameObjects.Zone; timeline: string; inside: boolean }[] = [];
  private targetGfx?: Phaser.GameObjects.Graphics;
  private facing = "up";

  constructor() {
    super("world");
  }

  preload(): void {
    const base = import.meta.env.BASE_URL;
    const tsUrl = base.replace(/\/$/, "") + "/" + MAP.tileset;
    this.load.image("townTiles", tsUrl);
    this.load.spritesheet("pc", base.replace(/\/$/, "") + "/assets/characters/character_generic.png", {
      frameWidth: 18,
      frameHeight: 18,
    });
    this.load.spritesheet("gobot", base.replace(/\/$/, "") + "/assets/characters/gobot_field.png", {
      frameWidth: 18,
      frameHeight: 18,
    });
  }

  create(): void {
    const W = MAP.width;
    const H = MAP.height;

    const map = this.make.tilemap({ tileWidth: T, tileHeight: T, width: W, height: H });
    const tiles = map.addTilesetImage("town", "townTiles", T, T, 0, 0)!;
    const groundL = map.createBlankLayer("ground", tiles)!.setDepth(0);
    const lowL = map.createBlankLayer("low", tiles)!.setDepth(1);
    const highL = map.createBlankLayer("high", tiles)!.setDepth(99999);

    const idx = (t: number[]) => t[1] * 12 + t[0]; // 12 คอลัมน์เต็มต่อแถว
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        groundL.putTileAt(idx(MAP.ground[y][x]), x, y);
      }
    }
    MAP.low.forEach((o) => lowL.putTileAt(idx(o.t), o.x, o.y));
    MAP.high.forEach((o) => highL.putTileAt(idx(o.t), o.x, o.y));

    // ---- ฟิสิกส์ ----
    this.physics.world.setBounds(0, 0, W * T, H * T);

    const solid = this.physics.add.staticGroup();
    MAP.collisions.forEach(([x, y, w, h]) => {
      const zone = this.add.zone(x * T + (w * T) / 2, y * T + (h * T) / 2, w * T, h * T);
      this.physics.add.existing(zone, true);
      solid.add(zone);
    });

    // ---- player ----
    const sp = MAP.spawn;
    this.player = this.physics.add.sprite(sp.x * T + T / 2, sp.y * T + T / 2, "pc", ANIM.idle_up);
    this.player.setCollideWorldBounds(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setSize(10, 8).setOffset(4, 9);
    this.player.setDepth(this.player.y + 100);
    this.physics.add.collider(this.player, solid);

    // ---- anims ----
    const mk = (key: string, frames: number[], rate: number) => {
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: frames.map((f) => ({ key: "pc", frame: f })),
          frameRate: rate,
          repeat: -1,
        });
      }
    };
    mk("walk_down", [...ANIM.walk_down], 10);
    mk("walk_right", [...ANIM.walk_right], 10);
    mk("walk_up", [...ANIM.walk_up], 10);
    mk("walk_left", [...ANIM.walk_left], 10);

    // ---- triggers (walk-on) ----
    MAP.triggers.forEach((t) => {
      const zone = this.add.zone(t.x * T + (t.w * T) / 2, t.y * T + (t.h * T) / 2, t.w * T, t.h * T);
      this.triggerZones.push({ zone, id: t.id, inside: false });
    });

    // ---- NPCs ----
    MAP.npcs.forEach((n) => {
      const spr = this.physics.add.sprite(n.x * T + T / 2, n.y * T + T / 2, n.sprite, this.idleFrame(n.facing));
      spr.body.setEnable(false);
      spr.setDepth(spr.y + 100);
      spr.setFlipX(n.facing === "left");
      const zone = this.add.zone(n.x * T + T / 2, n.y * T + T / 2, T + 6, T + 6);
      this.npcZones.push({ zone, timeline: n.timeline, inside: false });
      // คำใบ้เล็กๆ เหนือหัว
      const tag = this.add
        .text(n.x * T + T / 2, n.y * T - 10, "💬", { fontSize: "12px" })
        .setOrigin(0.5)
        .setDepth(99998);
      this.tweens.add({ targets: tag, y: tag.y - 4, duration: 700, yoyo: true, repeat: -1 });
    });

    // ---- target marker ----
    this.targetGfx = this.add.graphics().setDepth(99990);

    // ---- camera ----
    this.cameras.main.setBounds(0, 0, W * T, H * T);
    this.cameras.main.setZoom(2);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);
    this.cameras.main.roundPixels = true;

    // ---- input ----
    const kb = this.input.keyboard!;
    this.keys = {
      W: kb.addKey("W"),
      A: kb.addKey("A"),
      S: kb.addKey("S"),
      D: kb.addKey("D"),
      UP: kb.addKey("UP"),
      DOWN: kb.addKey("DOWN"),
      LEFT: kb.addKey("LEFT"),
      RIGHT: kb.addKey("RIGHT"),
      SPACE: kb.addKey("SPACE"),
      E: kb.addKey("E"),
    };
  }

  private idleFrame(facing: string): number {
    return facing === "up" ? ANIM.idle_up : facing === "left" ? ANIM.idle_left : facing === "right" ? ANIM.idle_right : ANIM.idle_down;
  }

  update(): void {
    const k = this.keys;
    let vx = 0;
    let vy = 0;
    if (movementEnabled) {
      if (k.A.isDown || k.LEFT.isDown) vx = -1;
      else if (k.D.isDown || k.RIGHT.isDown) vx = 1;
      if (k.W.isDown || k.UP.isDown) vy = -1;
      else if (k.S.isDown || k.DOWN.isDown) vy = 1;
    }
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(vx * SPEED, vy * SPEED);
    if (vx !== 0 && vy !== 0) {
      body.velocity.normalize().scale(SPEED);
    }

    if (vx < 0) { this.facing = "left"; }
    else if (vx > 0) { this.facing = "right"; }
    if (vy < 0 && vx === 0) this.facing = "up";
    else if (vy > 0 && vx === 0) this.facing = "down";
    else if (vx !== 0 && vy === 0) this.facing = vx < 0 ? "left" : "right";

    if (vx !== 0 || vy !== 0) {
      this.player.anims.play(`walk_${this.facing}`, true);
    } else {
      this.player.anims.stop();
      this.player.setFrame(this.idleFrame(this.facing));
    }
    this.player.setDepth(this.player.y + 100);

    // walk-on triggers
    const pb = this.player.getBounds();
    this.triggerZones.forEach((t) => {
      const inside = Phaser.Geom.Intersects.RectangleToRectangle(pb, t.zone.getBounds());
      if (inside && !t.inside) {
        // onEnter
        window.dispatchEvent(new CustomEvent("rpg-trigger", { detail: t.id }));
      }
      t.inside = inside;
    });

    // NPC talk (Space/E ขณะยืนใกล้)
    let nearNpc: (typeof this.npcZones)[number] | null = null;
    this.npcZones.forEach((n) => {
      const inside = Phaser.Geom.Intersects.RectangleToRectangle(pb, n.zone.getBounds());
      if (inside) nearNpc = n;
      n.inside = inside;
    });
    if (nearNpc && Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || nearNpc && Phaser.Input.Keyboard.JustDown(this.keys.E)) {
      const n = nearNpc as (typeof this.npcZones)[number];
      window.dispatchEvent(new CustomEvent("rpg-npc", { detail: n.timeline }));
    }

    // target marker
    if (this.targetGfx) {
      this.targetGfx.clear();
      if (targetTrigger) {
        const t = MAP.triggers.find((tr) => tr.id === targetTrigger);
        if (t) {
          const pulse = 0.5 + 0.5 * Math.sin(this.time.now / 250);
          this.targetGfx.lineStyle(2, 0xe8c368, 0.4 + pulse * 0.6);
          this.targetGfx.strokeRect(t.x * T, t.y * T, t.w * T, t.h * T);
          this.targetGfx.fillStyle(0xe8c368, 0.12 + pulse * 0.12);
          this.targetGfx.fillRect(t.x * T, t.y * T, t.w * T, t.h * T);
        }
      }
    }
  }
}

/* ---------- public API ---------- */
let game: Phaser.Game | null = null;

export function createWorld(parent: HTMLElement, callbacks: WorldCallbacks): void {
  if (game) return;
  window.addEventListener("rpg-trigger", (e) => {
    callbacks.onTrigger((e as CustomEvent<string>).detail);
  });
  window.addEventListener("rpg-npc", (e) => {
    callbacks.onNpcTalk((e as CustomEvent<string>).detail);
  });
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#101418",
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    physics: { default: "arcade", arcade: { debug: false } },
    scene: WorldScene,
  });
}
