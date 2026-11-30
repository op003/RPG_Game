#!/usr/bin/env python3
"""สร้าง content/maps/town.json + scratch/town_preview.png
Map-as-data (D1): กริด ground / props low / crowns high / collision / triggers
"""
import json, os
from PIL import Image, ImageDraw

W, H = 30, 22
TS = 16

# tile coords (col,row) ใน town_tilemap.png (ปลอดโซนขอบ: col<=11, row<=10)
GRASS = (0, 0)
FLOWER = (2, 0)
DIRT = (1, 2)
GR_TREE = [(4, 0), (4, 1), (4, 2)]   # top,mid,base
OR_TREE = [(3, 0), (3, 1), (3, 2)]
BUSH = (6, 1)
# stone guild
STONE_T = [(0, 5), (1, 5), (2, 5)]
STONE_M = [(0, 6), (1, 6), (5, 6)]  # 5,6 = wall+window
STONE_ARCH = (6, 7)
# brick tavern/house: roof + wall + door
ROOF = [(4, 5), (5, 5), (6, 5)]
WALL_WIN = (0, 8)
WALL_SHUT = (2, 8)
WALL_BROWN = (2, 7)   # brown wall w/ dark door
SIGN = (10, 7)
WELL = (9, 8)

ground = [[GRASS for _ in range(W)] for _ in range(H)]
low = []    # {x,y,t}
high = []   # crown tiles
coll = []   # [x,y,w,h]
triggers = []


def rect_coll(x, y, w, h):
    coll.append([x, y, w, h])


def paint(x, y, w, h, t):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if 0 <= xx < W and 0 <= yy < H:
                ground[yy][xx] = t


def add_tree(x, y, kind=GR_TREE):
    ground[y][x] = GRASS
    low.append({"x": x, "y": y, "t": list(kind[2])})
    high.append({"x": x, "y": y - 1, "t": list(kind[1])})
    high.append({"x": x, "y": y - 2, "t": list(kind[0])})
    rect_coll(x, y, 1, 1)


# ---- พื้นฐาน: grass + ทางเดิน ----
paint(14, 6, 2, 16, DIRT)           # ทางตั้ง (ประตูใต้เมือง)
paint(1, 12, 28, 2, DIRT)           # ทางนอน
paint(5, 8, 1, 5, DIRT)             # ทางหน้าโรงเตี๊ยม
# จุดเน้น: ดอกไม้
ground[10][8] = FLOWER
ground[10][9] = FLOWER
ground[16][20] = FLOWER
ground[4][9] = FLOWER

# ---- อาคาร ----
# กิลด์หิน (12..17, 3..5) ประตู arch ตรงกลางล่าง (14,5)
STONE_BODY = [(0, 5), (5, 6), (1, 5), (5, 6), (1, 5), (2, 5)]
for i, x in enumerate(range(12, 18)):
    ground[3][x] = STONE_T[i % 3]
    ground[4][x] = STONE_BODY[i]
    ground[5][x] = STONE_BODY[(i + 2) % 6]
ground[5][14] = STONE_ARCH
rect_coll(12, 3, 6, 3)

# โรงเตี๊ยม (3..8, 6..7) หลังคาแดง + ผนัง ประตูเดียวที่ (5,7)
for i, x in enumerate(range(3, 9)):
    ground[6][x] = ROOF[i % 3]
tav_row = {3: WALL_WIN, 4: WALL_SHUT, 5: WALL_BROWN, 6: WALL_SHUT, 7: WALL_WIN, 8: WALL_SHUT}
for x, t in tav_row.items():
    ground[7][x] = t
rect_coll(3, 6, 6, 2)

# บ้านตะวันออก (22..26, 6..7)
for i, x in enumerate(range(22, 27)):
    ground[6][x] = ROOF[i % 3]
h_row = {22: WALL_WIN, 23: WALL_SHUT, 24: WALL_BROWN, 25: WALL_WIN, 26: WALL_SHUT}
for x, t in h_row.items():
    ground[7][x] = t
rect_coll(22, 6, 5, 2)

# ---- props ----
low.append({"x": 16, "y": 6, "t": list(SIGN)})   # ป้ายประกาศหน้ากิลด์
rect_coll(16, 6, 1, 1)
low.append({"x": 18, "y": 11, "t": list(WELL)})  # บ่อน้ำ
rect_coll(18, 11, 1, 1)

# ---- ต้นไม้ขอบ + กระจาย ----
for x in range(W):
    if not (13 <= x <= 16):
        add_tree(x, 0, GR_TREE if x % 3 else OR_TREE)
for y in range(1, H):
    add_tree(0, y, GR_TREE if y % 2 else OR_TREE)
    add_tree(W - 1, y, OR_TREE if y % 2 else GR_TREE)
# ขอบล่าง: เว้นช่องประตูใต้ x14-15
for x in range(W):
    if not (13 <= x <= 16):
        add_tree(x, H - 1, GR_TREE if x % 2 else OR_TREE)
# แถวสองของขอบบน (พุ่ม)
for x in range(1, W - 1, 4):
    if ground[2][x] == GRASS:
        low.append({"x": x, "y": 2, "t": list(BUSH)})
        rect_coll(x, 2, 1, 1)

# ต้นไม้กระจายในเมือง
for (x, y, k) in [(8, 16, GR_TREE), (10, 17, OR_TREE), (20, 17, GR_TREE), (22, 14, OR_TREE),
                  (7, 4, GR_TREE), (20, 3, GR_TREE), (9, 5, OR_TREE), (25, 17, GR_TREE)]:
    if ground[y][x] == GRASS:
        add_tree(x, y, k)
# พุ่มใกล้ทาง
for (x, y) in [(13, 11), (17, 14), (6, 14), (23, 11), (12, 19)]:
    if ground[y][x] == GRASS:
        low.append({"x": x, "y": y, "t": list(BUSH)})
        rect_coll(x, y, 1, 1)

# ---- เขตแดน (กันออกนอกแมพ) เว้นประตูใต้ ----
rect_coll(0, 0, W, 1)                 # top (มีต้นไม้แล้วแต่ซ้ำอีกชั้น ปลอดภัย)
rect_coll(0, 0, 1, H)                 # left
rect_coll(W - 1, 0, 1, H)             # right
rect_coll(0, H - 1, 13, 1)            # bottom-left
rect_coll(17, H - 1, W - 17, 1)       # bottom-right

# ---- triggers ( walk-on ) ----
triggers.append({"id": "quest_board", "x": 14, "y": 6, "w": 2, "h": 1})
triggers.append({"id": "tavern_door", "x": 5, "y": 8, "w": 1, "h": 1})
triggers.append({"id": "south_gate", "x": 14, "y": 21, "w": 2, "h": 1,
                 "exit": {"to": "forest", "spawn": "from_town"}})

# ---- NPCs ----
npcs = [{"id": "villager", "x": 17, "y": 13, "facing": "left", "timeline": "villager", "sprite": "gobot"}]

spawn = {"x": 14, "y": 19, "facing": "up"}
spawns = {"from_forest": {"x": 14, "y": 19, "facing": "up"}}

data = {
    "id": "town",
    "name": "เมืองอาร์คาเดีย",
    "tileset": "assets/tilesets/town_tilemap.png",
    "tileSize": TS,
    "width": W,
    "height": H,
    "spawn": spawn,
    "spawns": spawns,
    "ground": [[[t[0], t[1]] for t in row] for row in ground],
    "low": low,
    "high": high,
    "collisions": coll,
    "triggers": triggers,
    "npcs": npcs,
}

os.makedirs("content/maps", exist_ok=True)
with open("content/maps/town.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print("town.json bytes:", os.path.getsize("content/maps/town.json"))

# ---- preview ----
sheet = Image.open("public/assets/tilesets/town_tilemap.png").convert("RGBA")


def tile_img(t):
    c, r = t
    return sheet.crop((c * 16, r * 16, c * 16 + 16, r * 16 + 16))


prev = Image.new("RGBA", (W * TS, H * TS), (20, 24, 20, 255))
for y in range(H):
    for x in range(W):
        prev.alpha_composite(tile_img(ground[y][x]), (x * TS, y * TS))
for o in low:
    prev.alpha_composite(tile_img(o["t"]), (o["x"] * TS, o["y"] * TS))
for o in high:
    prev.alpha_composite(tile_img(o["t"]), (o["x"] * TS, o["y"] * TS))
d = ImageDraw.Draw(prev)
for t in triggers:
    d.rectangle([t["x"] * TS, t["y"] * TS, (t["x"] + t["w"]) * TS - 1, (t["y"] + t["h"]) * TS - 1], outline=(255, 255, 0, 255))
# player spawn marker
d.ellipse([spawn["x"] * TS + 3, spawn["y"] * TS + 3, spawn["x"] * TS + 12, spawn["y"] * TS + 12], outline=(0, 255, 255, 255))
S = 3
prev = prev.resize((prev.width * S, prev.height * S), Image.NEAREST)
os.makedirs("scratch", exist_ok=True)
prev.save("scratch/town_preview.png")
print("preview:", prev.size)
