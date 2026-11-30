# 🎨 Credits — ทรัพย์สินทางปัญญาที่ใช้ในเกมนี้

เกมนี้ใช้ **งานศิลปะ (art assets)** จาก SummerEngine/template-2d-rpg (OpenRPG)
ซึ่งรวบรวมจากแหล่งต่าง ๆ ดังนี้ — ขอบคุณผู้สร้างทุกท่าน! 🙏

## สัญญาอนุญาต

### จาก LICENSE ของ SummerEngine/template-2d-rpg
> Art assets (image textures and 3D models) are **CC-By 4.0**.
> Credit: **"Additional assets CC-By 4.0 GDQuest (https://www.gdquest.com/)"**

ส่วนของโค้ดในโปรเจกต์ต้นฉบับเป็น **MIT** — ในเกมนี้เรา**ไม่ได้คัดลอกโค้ด** ใช้เฉพาะ art + แนวคิดการออกแบบ (ดู `docs/DESIGN_REFERENCE.md`)

### ตาม `CREDITS.md` ของต้นฉบับ (รายการย่อ)
| asset | ผู้สร้าง | ลิขสิทธิ์ |
|---|---|---|
| Tiny Series (Tiny Town & Tiny Dungeon) — tilesets | **Kenney** (kenney.nl) | CC0 |
| Animated Characters (ตัวละครในแมพ) | **food_please** (derived from Kenney Tiny Town & DawnLike/DragonDePlatino) | CC0 |
| Emotes / RPG Audio / Interface Sounds | **Kenney** | CC0 |
| เพลงประกอบ (Apple Cider, Fun Run, Insect Factory ฯลฯ) | **Zane Little Music** | CC0 |

## ไฟล์ที่ใช้ในเกม (`public/assets/`)
- `tilesets/town_tilemap.png` — Kenney Tiny Town (CC0)
- `characters/character_generic.png`, `characters/gobot_field.png` — food_please animated characters (CC0)
- `battlers/wolf.png` — จาก template (CC-BY 4.0 GDQuest / ดู CREDITS ต้นฉบับ)

## แนวคิดระบบเกม
อ้างอิงเชิงแนวคิดจาก: **jynew** · **OpenMW** · **Dialogic** · **OpenRPG** · **WorkAdventure**
(ดู `docs/DESIGN_REFERENCE.md` — ไม่มีการคัดลอกโค้ด/asset จาก repo เหล่านี้)

## art ที่สร้างโดย AI ในโปรเจกต์นี้

สร้างใน-session ด้วยเครื่องมือ generate_image ของ Arena (สไตล์ pixel art) — ใช้เสรีภายในเกมนี้:

| ไฟล์ | ใช้ที่ |
|---|---|
| `assets/art/title_town.png` | พื้นหลังหน้าจอไตเติ้ล |
| `assets/art/battle_cave_wolf.png` · `battle_forest_wolf.png` · `battle_cave_rat.png` · `battle_cave_slime.png` | ภาพศัตรูในจอต่อสู้ |
