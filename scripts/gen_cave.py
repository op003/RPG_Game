#!/usr/bin/env python3
"""สร้าง content/maps/cave.json + scratch/cave_preview.png (ถ้ำมังกร)"""
import json, os
from PIL import Image, ImageDraw

W, H = 20, 22
WALL = (0, 0)        # ผนังน้ำตาลทึบ
WALL2 = (1, 0)       # ผนัง variant
BRICK = (2, 1)       # อิฐเทา
FLOOR = (0, 1)       # พื้นมืดมีหิน
FLOOR_P = (0, 2)     # พื้นมืดมีกรวด
LIT = (0, 4)         # พื้นสว่าง (โซนห้องลึก)
LIT_P = (1, 4)       # พื้นสว่างมีจุด
TORCH = (5, 2)       # ไฟฉายติดผนัง

ground = [[FLOOR for _ in range(W)] for _ in range(H)]
low, high, coll, triggers, roamers = [], [], [], [], []


def rc(x, y, w, h):
    coll.append([x, y, w, h])


# ---- ผนังรอบ ----
for x in range(W):
    ground[0][x] = WALL if x % 2 == 0 else WALL2
    ground[H - 1][x] = WALL if x % 2 == 0 else WALL2
for y in range(H):
    ground[y][0] = WALL
    ground[y][W - 1] = WALL2
# ปากทางเข้า (ช่อง x9-10 บนสุด) = พื้น (ทางเข้า)
ground[0][9] = FLOOR
ground[0][10] = FLOOR
rc(0, 0, 9, 1)
rc(11, 0, W - 11, 1)

# ---- พื้น: สุ่มกรวด ----
for y in range(1, H - 1):
    for x in range(1, W - 1):
        if (x * 7 + y * 13) % 11 == 0:
            ground[y][x] = FLOOR_P

# ---- ทางเดินจากปากถ้ำลงห้องลึก (ซ้ายม่าน) ----
# ผนังกั้นห้องครึ่งบน: y=8 เป็นผนัง เว้นทางเข้า x9-10
for x in range(1, W - 1):
    if x not in (9, 10):
        ground[8][x] = BRICK if x % 3 == 0 else WALL
rc(1, 8, 8, 1)
rc(11, 8, W - 12, 1)
# ผนังกั้นห้องลึก y=15 เว้นทาง x4-5
for x in range(1, W - 1):
    if x not in (4, 5):
        ground[15][x] = BRICK if x % 3 == 1 else WALL
rc(1, 15, 3, 1)
rc(6, 15, W - 7, 1)

# ---- ห้องลึก (ด้านล่างสุด): พื้นสว่าง ----
for y in range(16, H - 1):
    for x in range(1, W - 1):
        ground[y][x] = LIT if (x + y) % 5 else LIT_P

# ---- ไฟฉายติดผนัง ----
for (x, y) in [(4, 1), (15, 1), (4, 9), (15, 9), (9, 16), (10, 16)]:
    if ground[y][x] in (FLOOR, FLOOR_P, LIT, LIT_P):
        low.append({"x": x, "y": y, "t": list(TORCH)})

# ---- กองหินกั้นทาง (ตกแต่ง+ชน) ----
for (x, y) in [(5, 4), (14, 5), (7, 12), (13, 12)]:
    if ground[y][x] not in (WALL, WALL2, BRICK):
        low.append({"x": x, "y": y, "t": list(BRICK)})
        rc(x, y, 1, 1)

# ---- exits ----
triggers.append({"id": "cave_exit", "x": 9, "y": 0, "w": 2, "h": 1,
                 "exit": {"to": "forest", "spawn": "from_cave"}})
# ห้องลึก — objective ของเนื้อเรื่อง
triggers.append({"id": "cave_chamber", "x": 7, "y": 17, "w": 6, "h": 3})

# ---- roamers ----
roamers.append({"id": "cr1", "monsterId": "cave_rat",
                "sprite": "assets/battlers/cave_rat.png",
                "x": 6, "y": 11, "area": [2, 9, 16, 5]})
roamers.append({"id": "cs1", "monsterId": "cave_slime",
                "sprite": "assets/battlers/cave_slime.png",
                "x": 10, "y": 5, "area": [3, 2, 14, 5]})
roamers.append({"id": "cr2", "monsterId": "cave_rat",
                "sprite": "assets/battlers/cave_rat.png",
                "x": 10, "y": 18, "area": [4, 16, 12, 4]})

spawns = {
    "from_forest": {"x": 9, "y": 1, "facing": "down"},
}

data = {
    "id": "cave",
    "name": "ถ้ำมังกร",
    "tileset": "assets/tilesets/dungeon_tilemap.png",
    "tileSize": 16,
    "width": W,
    "height": H,
    "spawn": spawns["from_forest"],
    "spawns": spawns,
    "ground": [[[t[0], t[1]] for t in row] for row in ground],
    "low": low,
    "high": high,
    "collisions": coll,
    "triggers": triggers,
    "npcs": [],
    "roamers": roamers,
}
os.makedirs("content/maps", exist_ok=True)
with open("content/maps/cave.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print("cave.json", os.path.getsize("content/maps/cave.json"))

# preview
sheet = Image.open("public/assets/tilesets/dungeon_tilemap.png").convert("RGBA")
ti = lambda t: sheet.crop((t[0]*16, t[1]*16, t[0]*16+16, t[1]*16+16))
prev = Image.new("RGBA", (W*16, H*16), (10, 8, 8, 255))
for y in range(H):
    for x in range(W):
        prev.alpha_composite(ti(ground[y][x]), (x*16, y*16))
for o in low:
    prev.alpha_composite(ti(o["t"]), (o["x"]*16, o["y"]*16))
d = ImageDraw.Draw(prev)
for t in triggers:
    d.rectangle([t["x"]*16, t["y"]*16, (t["x"]+t["w"])*16-1, (t["y"]+t["h"])*16-1], outline=(255, 255, 0, 255))
for r in roamers:
    d.ellipse([r["x"]*16, r["y"]*16, r["x"]*16+15, r["y"]*16+15], outline=(255, 60, 60, 255))
prev = prev.resize((prev.width*4, prev.height*4), Image.NEAREST)
os.makedirs("scratch", exist_ok=True)
prev.save("scratch/cave_preview.png")
print("preview", prev.size)
