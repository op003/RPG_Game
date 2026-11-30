#!/usr/bin/env python3
"""สร้าง content/maps/forest.json + scratch/forest_preview.png (ป่าเชื่อมเมือง↔ถ้ำ)"""
import json, os
from PIL import Image, ImageDraw

W, H = 24, 30
GRASS = (0, 0)
FLOWER = (2, 0)
DIRT = (1, 2)
GR_TREE = [(4, 0), (4, 1), (4, 2)]
OR_TREE = [(3, 0), (3, 1), (3, 2)]
BUSH = (6, 1)

ground = [[GRASS for _ in range(W)] for _ in range(H)]
low, high, coll, triggers, roamers = [], [], [], [], []


def rc(x, y, w, h):
    coll.append([x, y, w, h])


def paint(x, y, w, h, t=DIRT):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if 0 <= xx < W and 0 <= yy < H:
                ground[yy][xx] = t


def tree(x, y, kind=GR_TREE):
    if not (0 <= x < W and 0 <= y < H):
        return
    if ground[y][x] != GRASS:
        return
    low.append({"x": x, "y": y, "t": list(kind[2])})
    if y >= 1:
        high.append({"x": x, "y": y - 1, "t": list(kind[1])})
    if y >= 2:
        high.append({"x": x, "y": y - 2, "t": list(kind[0])})
    rc(x, y, 1, 1)


def bush(x, y):
    if ground[y][x] != GRASS:
        return
    low.append({"x": x, "y": y, "t": list(BUSH)})
    rc(x, y, 1, 1)


# ---- ทางเดิน: ปากบน (x11-12) → โค้งลงล่าง (x14-15) ----
paint(11, 0, 2, 13)          # ช่วงบน
paint(11, 12, 6, 2)          # โค้งแนวนอน
paint(14, 12, 2, 18)         # ช่วงล่างถึงปากถ้ำ
# ทางแยกเล็กไปมุม (ตกแต่ง)
paint(7, 18, 8, 2)

# ---- ขอบป่า: ต้นไม้หนาทึบ ----
for x in range(W):
    if not (11 <= x <= 12):           # เว้นปากทางเหนือ
        tree(x, 0, GR_TREE if x % 3 else OR_TREE)
    if not (14 <= x <= 15):           # เว้นปากถ้ำใต้
        tree(x, H - 1, OR_TREE if x % 3 else GR_TREE)
for y in range(1, H - 1):
    tree(0, y, GR_TREE if y % 2 else OR_TREE)
    tree(W - 1, y, OR_TREE if y % 2 else GR_TREE)

# ---- กลุ่มต้นไม้ในป่า (เว้นทางเดินกว้าง 3 ช่อง) ----
import random
random.seed(7)
for _ in range(90):
    x = random.randint(1, W - 2)
    y = random.randint(1, H - 2)
    on_path = (10 <= x <= 16 and y <= 13 and (10 <= x <= 13 and y <= 13 or 14 <= x <= 15)) \
              or (10 <= x <= 16 and 11 <= y <= 14) or (13 <= x <= 16) or (6 <= x <= 15 and 17 <= y <= 19)
    near_path_v = (10 <= x <= 13 and y <= 13) or (13 <= x <= 16 and y >= 12) or (6 <= x <= 16 and 17 <= y <= 19)
    if near_path_v:
        continue
    if ground[y][x] != GRASS:
        continue
    if random.random() > 0.25:
        tree(x, y, GR_TREE if random.random() > 0.4 else OR_TREE)
    else:
        bush(x, y)

# ---- ดอกไม้/พุ่มริมทาง ----
for (x, y) in [(9, 5), (14, 8), (8, 14), (17, 20), (12, 24), (18, 16), (5, 11)]:
    if ground[y][x] == GRASS:
        ground[y][x] = FLOWER

# ---- ขอบเขต ----
rc(0, 0, 11, 1)     # top ซ้าย
rc(13, 0, W - 13, 1)  # top ขวา
rc(0, 0, 1, H)
rc(W - 1, 0, 1, H)
rc(0, H - 1, 14, 1)   # bottom ซ้าย
rc(16, H - 1, W - 16, 1)  # bottom ขวา

# ---- exits + objective ----
triggers.append({"id": "north_gate", "x": 11, "y": 0, "w": 2, "h": 1,
                 "exit": {"to": "town", "spawn": "from_forest"}})
triggers.append({"id": "cave_mouth", "x": 14, "y": 29, "w": 2, "h": 1,
                 "exit": {"to": "cave", "spawn": "from_forest"},
                 "onEnter": {"timeline": "cave_locked", "once": "warned_cave",
                             "require": {"flag": "accepted", "truthy": False}}})

# ---- roamers (หมาป่าป่า) ----
roamers.append({"id": "fw1", "monsterId": "forest_wolf",
                "sprite": "assets/battlers/forest_wolf.png",
                "x": 8, "y": 6, "area": [4, 3, 14, 9]})
roamers.append({"id": "fw2", "monsterId": "forest_wolf",
                "sprite": "assets/battlers/forest_wolf.png",
                "x": 17, "y": 21, "area": [16, 15, 6, 10]})

spawns = {
    "from_town": {"x": 11, "y": 1, "facing": "down"},
    "from_cave": {"x": 14, "y": 27, "facing": "up"},
}

data = {
    "id": "forest",
    "name": "ป่าใต้เมือง",
    "tileset": "assets/tilesets/town_tilemap.png",
    "tileSize": 16,
    "width": W,
    "height": H,
    "spawn": spawns["from_town"],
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
with open("content/maps/forest.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print("forest.json", os.path.getsize("content/maps/forest.json"))

# preview
sheet = Image.open("public/assets/tilesets/town_tilemap.png").convert("RGBA")
ti = lambda t: sheet.crop((t[0]*16, t[1]*16, t[0]*16+16, t[1]*16+16))
prev = Image.new("RGBA", (W*16, H*16), (18, 30, 18, 255))
for y in range(H):
    for x in range(W):
        prev.alpha_composite(ti(ground[y][x]), (x*16, y*16))
for o in low: prev.alpha_composite(ti(o["t"]), (o["x"]*16, o["y"]*16))
for o in high: prev.alpha_composite(ti(o["t"]), (o["x"]*16, o["y"]*16))
d = ImageDraw.Draw(prev)
for t in triggers:
    d.rectangle([t["x"]*16, t["y"]*16, (t["x"]+t["w"])*16-1, (t["y"]+t["h"])*16-1], outline=(255, 255, 0, 255))
for r in roamers:
    d.ellipse([r["x"]*16, r["y"]*16, r["x"]*16+15, r["y"]*16+15], outline=(255, 60, 60, 255))
prev = prev.resize((prev.width*3, prev.height*3), Image.NEAREST)
os.makedirs("scratch", exist_ok=True)
prev.save("scratch/forest_preview.png")
print("preview", prev.size)
