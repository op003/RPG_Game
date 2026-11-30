# CHANGELOG

## 0.3.1 — 2026-11-30

### Added
- **🕹️ touch controls สไตล์ Guardian Tales**: อนาล็อกเดิน (ซ้ายล่าง, pointer events ใช้ทั้งเมาส์/สัมผัส) + ปุ่ม 💬 โต้ตอบ (ขวาล่าง) — แสดงเฉพาะตอนขยับได้, คีย์บอร์ดยังใช้ได้ตามเดิม
- **`scripts/sim_flow.ts`** — จำลอง prologue ด้วย engine จริง (esbuild+node): เช็ค 4 เส้นทาง choice/explore/battle → จบถูกต้องทุกเส้น, choice5 มี 3 ตัวเลือกเมื่อ heard_rumor ✅

### Changed
- `state.ts` แยกออกจาก Phaser (ตัด import world) — ทดสอบ engine ใน node ได้ + `persist()` ใน main จำตำแหน่งผู้เล่นก่อนเซฟ
- วิธีเล่น: บอกการใช้อนาล็อกบนจอ · `touch-action: manipulation` กดปุ่มไม่หน่วง

## 0.3.0 — 2026-11-30

### Added
- **🌍 Open World (D13)** — แมพ 3 ใบเชื่อมอิสระ: `town` ↔ `forest` ↔ `cave` ออก exit ได้ตลอด ไม่ล็อกเนื้อเรื่อง
- **แผนที่ป่า + ถ้ำ**: `content/maps/forest.json` (24×30) / `cave.json` (20×22) — gen ด้วย `scripts/gen_forest.py` / `gen_cave.py` + preview
- **exit/spawns ใน trigger JSON** — `switchToMap(to, spawn)` ข้ามแมพ + จำตำแหน่งผู้เล่นในเซฟ (`state.pos`)
- **Roamers**: มอนสเตอร์เดินในแมพ (หมาป่าป่า/หนูยักษ์/สไลม์ถ้ำ) — contact → battle; ชนะ → หายจากแมพ (ไม่แตะ timeline, ไม่ autosave), หนี → cooldown 5 วิ
- **📋 ปุ่มเควส** — แผง journal: objective ปัจจุบัน + บันทึกทำสำเร็จ ( `state.journal` )
- **explore effect + `journal`** — objective ชี้เป้า; ถ้าเป้าหมายอยู่แมพอื่น → hint แทน marker (ไม่บัง)
- **`onEnter` reaction** — trigger เล่น timeline อัตโนมัติเมื่อก้าวเข้า (เช่น คำเตือนปากถ้ำเมื่อยังไม่มีใบอนุญาต)
- **เนื้อเรื่องใหม่ 33 events**: ป้ายกิลด์ → โรงเตี๊ยม → ประตูใต้ → ถ้ำ (battle ในห้องลึก) — `cave_locked.json` แยกด้วย
- Monster ใหม่ 3 ตัว + sprite จาก dungeon sheet (crops → `public/assets/battlers/`)

### Changed
- `src/world/world.ts` — multi-map registry, spawns ตามชื่อ, marker recheck ทุกครั้งที่เปลี่ยนแมพ
- autosave เพิ่ม: ทุกครั้งที่เปลี่ยนแมพ (บันทึกแมพ+ตำแหน่งล่าสุด)

## 0.2.0 — 2026-11-30

### Added
- **🗺️ สำรวจแมพแบบ 2D (Phaser 3)** — เดินด้วย WASD/ลูกศร, ชนสิ่งกีดขวาง, กล้อง follow, zoom 2x
- **แผนที่เมืองอาร์คาเดีย** (`content/maps/town.json`) — gen จาก `scripts/gen_town.py` + preview
- **explore event** ใน timeline engine — เดินไปถึงจุดเรืองแสง (trigger) แล้วเนื้อเรื่องเดินต่อ
- **NPC คุยได้** (Space/E) — บทสนทนาย่อยรันบน engine เดียวกัน (แยก scene ref)
- **D12**: presentation เป็นชั้นเดียว — world (Phaser) / dialog overlay / battle UI สลับได้โดย rules ไม่เปลี่ยน
- Art จาก SummerEngine/template-2d-rpg (Kenney CC0 + GDQuest CC-BY) — `public/assets/CREDITS.md`
- เกม: โรงเตี๊ยม (ปลดล็อกข่าวลือ), ประตูใต้ (สู่ถ้ำ), ป้ายประกาศกิลด์

### Fixed
- หนีจากการต่อสู้ค้าง (fled) — เดี๋ยวนี้เผชิญหน้าใหม่ทันที
- โครงไทม์ไลน์ใหม่พร้อม explore (checker ผ่าน: prologue 31 events / 5 ทางจบ)


## 0.1.0 — 2026-11-30

### Added
- **โครงสร้างเกมเว็บ (Vite + TypeScript)** — deploy ขึ้น Vercel แล้ว
- **D10 หน้าสร้างตัวละคร**: START → กรอกชื่อ → เลือกอาชีพ → ยืนยัน → เข้าโลก
- **D7 event-timeline engine**: `text/choice/set/if/jump/reward/battle/end`
- **D11 ต่อสู้ round-based** + ทอย d20 (D2) — 4 คลาส, สกิล, ไอเทม, หนี
- **D4 save schema v1** ใน localStorage + autosave ทุกจุดพัก
- **D5 คำสั่งคงที่**: สถานะ / ไอเทม / ประวัติ / บันทึก / โหลด / วิธีเล่น
- **เนื้อเรื่องบทที่ 0 (เดโม)**: 28 events, 5 เส้นทางจบ, โบนัสจากข่าวลือ (flag-gated choice)
- `scripts/check_timeline.mjs` — smoke check ไทม์ไลน์ทุกเส้นทาง
- เอกสาร: `DESIGN_REFERENCE.md` (4 repo อ้างอิง), `RULES.md`

### Known next
- บทที่ 1: ห้องสมบัติถ้ำมังกร (มอนใหม่, ดันเจี้ยน)
- ร้านค้า / เพิ่มไอเทม / equipment
- XP/level ปัจจุบันง่าย ๆ (50×level) — ปรับบาลานซ์ภายหลัง
