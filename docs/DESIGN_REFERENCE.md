# 📚 DESIGN_REFERENCE — แนวทางอ้างอิงจากโปรเจกต์จริง

> ใช้เป็น "เข็มทิศ" ในการตัดสินใจออกแบบแชท RPG ของเรา
> ดึงข้อมูลจาก GitHub เมื่อ 2026-11-30 · **อ้างอิงเชิงแนวคิดเท่านั้น ห้ามคัดลอกโค้ด/asset เข้าโปรเจกต์**

---

## 1. jynew/jynew — ไวด์เซีย RPG (Unity + C# + Lua) ⭐9k

*JinYongLegend-like RPG framework · ลิขสิทธิ์ชุมชน (ใช้ได้เฉพาะในโครงการ/mod ของเขา)*

### โครงสร้างระบบ (สังเกตจาก `jyx2/Assets/Scripts/`)

| โมดูล | หน้าที่ | บทเรียนสำหรับเรา |
|---|---|---|
| `GameBattle/` | ต่อสู้แบบผลัดกันบน **กริด**: `BattleLoop`, `BattleManager`, `SkillCoverType` (รูปแบบการโจมตี/AOE), `AIResult` | ต่อสู้ต้องมี **loop ชัดเจน**: ลำดับเทิร์น → เลือกเป้าหมาย/สกิล → คำนวณ → ผลลัพธ์ |
| `GameCore/` | `StoryEngine` (ปลั๊ก叙述บางๆ), boot, settings | **Engine บาง เนื้อหาหนา** — ตัว engine ไม่ผูกกับเรื่องราว |
| `LuaScripts/` + `LuaCore/` + `MOD/` | เนื้อเรื่อง/แผนที่/ค่าต่อสู้ **ขับด้วย Lua** (`LuaToCsBridge`, `LuaExecutor`, coroutine) | **แยก "กฎเกม" ออกจาก "คอนเทนต์"** — กฎคงที่ เนื้อเรื่อง/ศัตรู/ดันเจี้ยนเป็นข้อมูลที่เปลี่ยนได้ |
| `GameSave/` | save archive เก็บ角色/แผนที่/ตำแหน่ง + ตรวจ **version & MOD match** | state ต้อง **serialize เป็นข้อมูล** + มีเวอร์ชัน จะได้โหลดต่อได้ |

### แนวคิดหลักที่ยืมมาใช้
1. **Battle loop มาตรฐาน**: เทิร์น → เลือก action → ทอย/คำนวณ → apply → เช็ค win/lose
2. **Skill มี "รูปแบบ"** (single / row / AOE / buff) — แม้เป็นแชทก็ประกาศรูปแบบสกิลให้ผู้เล่นเห็น
3. **Content-as-data**: ตารางศัตรู/สกิล/บทสนทนา เป็น "ไฟล์ข้อมูล" ไม่ใช่โค้ด
4. **Save ที่ตรวจสอบได้** — มี schema/version ก่อนโหลด

---

## 2. OpenMW — เอนจิ้น RPG open-world (C++ · GPLv3) ⭐6.8k

*Open-source engine เล่น Morrowind · mirror บน GitHub (main อยู่ที่ GitLab)*

### โครงสร้างระบบ (สังเกตจาก `components/` + `docs/source/reference/lua-scripting/`)

| โมดูล/ด็อก | หน้าที่ | บทเรียนสำหรับเรา |
|---|---|---|
| `esm/esm3/esm4` + `interpreter` | โหลด **ข้อมูลเกม** (ESM) กับ **สคริปต์** คนละชั้น | เนื้อหาเกม = ไฟล์ข้อมูล, ตรรกะ = โค้ด/สคริปต์ |
| `serialization` + `settings` | save/load + config เป็นระบบเดี่ยว | state machine เดียวสำหรับ save — อย่ากระจาย |
| Lua API: `interface_combat`, `interface_skill_progression`, `interface_spellcasting`, `interface_ai`, `events` | **เปิดระบบ gameplay เป็น interface ให้สคริปต์เรียก** | ระบบย่อย (ต่อสู้/สกิล/AI) ต้อง **มี interface ชัด** คุยกันด้วยสัญญาชัดเจน |
| `docs/source/reference/modding` | เอกสาร mod ครบวงจร | ถ้ามี content เยอะ → ต้องมี "คู่มือระบบ" แบบนี้ |

### แนวคิดหลักที่ยืมมาใช้
1. **แยกชั้น (layering)**: ข้อมูล (content) / กฎ (systems) / interface (สัญญา) / UI (การแสดงผล=แชท)
2. **ระบบย่อยเป็น service**: ต่อสู้, ไอเทม, เวท, AI — คุยกันผ่าน interface ที่ตายตัว
3. **สคริปต์ขับเนื้อหา**: เหตุการณ์/เควส/บทสนทนาถูก "รัน" บนกฎที่ engine กำหนด

---

## 3. dialogic-godot/dialogic — ระบบบทสนทนา/Visual Novel สำหรับ Godot ⭐6.2k

*Dialogic 2 · MIT License · GDScript · push ล่าสุด พ.ย. 2026 — ใช้สร้าง dialogs / VN / RPG dialogs*

### โครงสร้างระบบ (สังเกตจาก `addons/dialogic/`)

| โมดูล | หน้าที่ | บทเรียนสำหรับเรา |
|---|---|---|
| `Resources/timeline.gd` + `event.gd` + `character.gd` | **Timeline = ลำดับของ events**, ตัวละครเป็น resource ข้อมูลล้วน | เนื้อเรื่องแชท = **timeline ของ scene events** (ข้อความ/เลือก/เงื่อนไข/กระโดด) เป็น data |
| `Modules/` (แยกเป็น event-type): `Text`, `Choice`, `Condition`, `Variable`, `Jump`, `Character`, `Wait`, `History`, `Save`, `End`, `TextInput`, `Signal`... | แต่ละ "คำสั่งเนื้อเรื่อง" เป็น **โมดูลแยก** ที่หน้าตาคงที่ | คำสั่งในเกมเรา = event types มาตรฐาน: `text` / `choice` / `if` / `goto` / `set` |
| `Core/Dialogic_Subsystem.gd` + `save_state.gd` | เกม handler กลาง + subsystem แต่ละระบบมี interface ตรงกัน + state กลางเดียว | ระบบย่อย (ต่อสู้/ไอเทม/ค่าสถานะ) = subsystem ที่มี interface ตรงกัน คุยกับ state กลาง |
| `Modules/Choice` + `Condition` + `Variable` | **ตัวเลือกมีเงื่อนไข** (เช็ค flag/ค่า) และ **variable เป็นข้อมูล** | ทางเลือกในแชทล็อค/ปลดล็อคด้วย **flags** (quest flags) — เพิ่มความลึกแบบ RPG จริง |
| `Modules/History` + `Save` | ย้อนดูประวัติบทสนทนา + save ระหว่าง timeline | เพิ่มคำสั่ง `history`/`recap` ให้ผู้เล่นย้อนอ่านได้ |

### แนวคิดหลักที่ยืมมาใช้
1. **Event-based narrative**: เนื้อเรื่อง = ลำดับ/แผนผังของ events ที่อ่านจาก data ไม่ใช่ย่อหน้าที่ผม "นึกสด" อย่างเดียว
2. **Choice + Condition + Variable**: ตัวเลือก checking flags → เลือกผิด/ถูกสะสมผล (branching จริงจัง)
3. **History เป็นระบบ** — แชท RPG ยาวๆ ต้องมีคำสั่นย้อนดู
4. **ทุกอย่างเป็น resource ที่โหลดได้** — content แก้ได้โดยไม่แตะ engine

---

## 4. SummerEngine/template-2d-rpg — OpenRPG เทมเพลต turn-based 2D (Godot 4) ⭐เล็กแต่ตรง

*OpenRPG by Summer Engine · ดัดแปลงจาก GDQuest's Godot 4 Open RPG · code MIT + art CC-By · push พ.ย. 2026*

### โครงสร้างระบบ (สังเกตจาก README + `src/`, `combat/`, `overworld/`)

| ส่วน | หน้าที่ | บทเรียนสำหรับเรา |
|---|---|---|
| `src/field/` + `src/combat/` | **แยก field (สำรวจ) กับ combat (ต่อสู้)** คนละโมดูลชัดเจน | โครงเกมเรา: แยก scene สำรวจ/สนทนา ออกจาก scene ต่อสู้ ให้ชัด |
| **Classic turn-based round** | *"each round you choose actions and targets for your party, then everyone acts in turn"* | **Round = เลือก action+target ทั้งทีมก่อน → แล้ว resolve ตามลำดับความเร็ว** (ล้ำกว่าเลือกทีละตัว) |
| **Battle actions as code** | attack / heal / projectile / stat-modifier เป็น action ที่ต่อขยายได้ | สกิลในเกมเรา = action object ที่มี field คงที่ (power, cost, target-type) — ต่อขยายง่าย |
| Dialogic ใช้ในเทมเพลตนี้ด้วย | dialogue + cutscene + interactions | ยืนยันแนว event-timeline (D7) ว่าเป็นมาตรฐานจริงของเกมแนวนี้ |
| `CHANGELOG.md` เล่าพัฒนาระบบ | บันทึกว่า combat/field ระบบวิวัฒนาการยังไง | จดบันทึกการเปลี่ยนแปลงระบบเกมไว้ใน repo ด้วย |

### แนวคิดหลักที่ยืมมาใช้
1. **Round-based party combat**: เลือกทั้งทีมก่อน แล้วปล่อยตามลำดับ → จัดการง่ายในแชท (ประกาศ "ผู้เล่นกำหนดแผน → ทอย resolve")
2. **Action = โครงสร้างข้อมูล** ไม่ใช่โค้ดฝัง — monsters/items เป็น data เติมได้เรื่อยๆ
3. **แยก field/combat scene** ให้ engine ตัวละตัวรับผิดชอบชัด

---

## 5. workadventure/workadventure — Virtual office สไตล์เกม RPG 16-bit (TypeScript) ⭐6k

*"collaborative web application presented as a 16-bit RPG video game" · TS monorepo · push ล่าสุดวันนี้ (พ.ย. 2026) · GitHub ไม่ detect ลิขสิทธิ์ชัดเจน → ยืมแต่แนวคิด ห้ามคัดลอกโค้ด*

### โครงสร้างระบบ (สังเกตจาก root + `AGENTS.md`)

| ส่วน | หน้าที่ | บทเรียนสำหรับเรา |
|---|---|---|
| `play/` = **Svelte + Phaser** frontend | UI/เกมรันฝั่ง client | **presentation เป็นชั้นเดียวที่ถูกแทนได้** — rules ของเราไม่ผูกกับ DOM (D12) |
| `libs/` (`@workadventure/*`) + `back/` + `messages/` (protobuf) | ระบบกลางแชร์ + backend + protocol | ถ้าวันหนึ่งมี multiplayer/ซิงก์เซฟข้ามเครื่อง → แยก protocol ออกเป็นของตัวเอง |
| `maps/` (Tiled JSON: `Tuto`, `starter`) | **แผนที่เป็นข้อมูล** ไม่ใช่โค้ด | ถ้าอัปเกรดเป็นมุมมองสำรวจ → แผนที่/ตำแหน่งเหตุการณ์ก็เป็น content JSON (ต่อยอด D1) |
| Zone/trigger pattern (แผนที่มีโซน → รันสคริปต์เมื่อเข้าโซน) | เหตุการณ์ผูกกับ "สถานที่" | ในเกมข้อความ: scene ≈ ห้อง/สถานที่ — อนาคตเพิ่ม "เข้าโซน → รัน timeline" ได้โดยไม่พังโครงเดิม |
| `AGENTS.md` + `CLAUDE.md` + `docs/agent/*.md` | **เอกสารสำหรับ AI agent** ที่ทำงานใน repo (scope, lint, testing, i18n) | ทำตาม: มี docs สำหรับคน/เอเจนต์ที่จะมาช่วยต่อยอดเกมนี้ทีหลัง |

### แนวคิดหลักที่ยืมมาใช้
1. **UI = ชั้นบางๆ เหนือ rules** — วันนี้เป็นข้อความ พรุ่งนี้เป็น Phaser 2D ได้โดย rules/contents ไม่ต้องเขียนใหม่
2. **Maps/zones เป็น data** — สถานที่เป็นเนื้อหา ไม่ใช่ตรรกะ
3. **เอกสาร repo เป็นมิตรกับเอเจนต์** — AGENTS.md-style ช่วยให้ contributor (คนหรือ AI) เริ่มเร็ว

---

## 6. ✅ ข้อตัดสินใจสำหรับแชท RPG ของเรา (สรุปเป็นแนวทาง)

| # | การตัดสินใจ | อ้างอิงจาก |
|---|---|---|
| D1 | **กฎเกม (engine) แยกจากเนื้อเรื่อง (content)** — กฎ: dice/HP/MP/inventory คงที่ใน docs; เนื้อเรื่อง/มอน/ดันเจี้ยนเป็น data เปลี่ยนได้ | jynew Lua split + OpenMW ESM |
| D2 | **ต่อสู้เป็น turn-based loop ชัด**: ประกาศเทิร์น → ผู้เล่นเลือก → ทอย d20 ที่จุดสำคัญ → สรุปผล | jynew BattleLoop |
| D3 | **สกิลมีรูปแบบ** (เดี่ยว/หมู่/รักษา/บัฟ) ประกาศเสมอตอนใช้ | jynew SkillCoverType |
| D4 | **state เก็บเป็นไฟล์ JSON มี schema/version** — พิมพ์ `save`/`load` ได้ | jynew GameSave + OpenMW serialization |
| D5 | **คำสั่งแชทเป็น interface คงที่**: `status`, `inventory`, `save`, `load`, `help`, `history` — เหมือน Lua API ที่หน้าตาคงที่ | OpenMW lua interfaces + Dialogic History |
| D6 | เก็บ **เอกสารกฎไว้ใน repo** (`docs/`) ให้ตัดสินใจต่อเนื่องได้ทุกเทิร์น | OpenMW docs culture |
| D7 | **เนื้อเรื่องเป็น event-timeline**: scene = ลำดับ `text/choice/condition/jump/set` — ผม "รัน"  timeline ไม่ใช่นึกสดล้วน | Dialogic Modules |
| D8 | **Quest/Flags เป็น variable ใน state** — ตัวเลือกปลดล็อคด้วยเงื่อนไข (`if has_sword → ...`) ทำให้ทางเลือกมีน้ำหนัก | Dialogic Choice+Condition+Variable |
| D9 | ระบบย่อยเป็น **subsystem ที่ interface ตรงกัน** (battle/inventory/quest/dialog) คุยกับ state กลางเดียว | Dialogic_Subsystem + OpenMW interface |
| D10 | **หน้าสร้างตัวละครเป็นขั้นตอนในเกม**: `START → "กรุณากรอกชื่อของคุณ" → "กรุณาเลือกอาชีพของคุณ" → ยืนยัน → เข้าโลก` — เป็น flow ที่เกม render เอง ไม่ใช่ถามนอกเกม | ตามที่ผู้เล่นสั่ง + Dialogic TextInput/Choice pattern |
| D11 | **ต่อสู้แบบ round-based**: ผู้เล่นเลือก action+target ของทุกฝ่ายก่อน 1 รอบ → resolve ตามลำดับความเร็ว → สรุป | OpenRPG template round structure |
| D12 | **presentation เป็นชั้นเดียวที่ถูกแทนได้** — engine (rules) ไม่ผูกกับ DOM/UI ทำให้วันหน้าอัปเกรด text → 2D map/ sprites ได้โดยไม่เขียน rules ใหม่ | WorkAdventure Svelte/Phaser split |
| D13 | **Open World**: แมพหลายใบเชื่อมอิสระ (เมือง↔ป่า↔ถ้ำ) — ออก exit ได้ตลอด, เควสชี้เป้าแทนการล็อกทาง, roamers เดินในแมพ (สู้/หนีได้), story ผ่าน explore objective + `onEnter` reaction | OpenMW open-world (ideas only) + เลือกโดยผู้เล่น |

### สิ่งที่ "ไม่เอา" จากทุกโปรเจกต์
- ❌ โค้ด/asset จริง (ลิขสิทธิ์: jynew = ชุมชนจำกัด, OpenMW = GPLv3, Dialogic = MIT → ใช้สิทธิ์ได้ แต่เป็น Godot addon ไม่ตรงกับแชทเกมเรา ยืมแต่แนวคิด, WorkAdventure = ไม่พบไฟล์ LICENSE ชัดเจน → ยืมแต่แนวคิด)
- ❌ ระบบกริด/3D/Godot runtime — เกมเราเป็นแชท text
- ❌ ความซับซ้อนแบบเอนจิ้นเต็ม (navmesh, renderer, ESM parser)

---

## 7. 📁 โครงสร้างไฟล์ที่จะขยายตามแนวนี้

```
RPG_Game/
├── docs/
│   ├── DESIGN_REFERENCE.md   ← ไฟล์นี้ (เข็มทิศ)
│   └── RULES.md              ← กฎเกมคงที่ (dice, stats, combat) — สร้างเมื่อระบบเริ่มเป็นทางการ
├── content/                  ← เนื้อหาเป็นข้อมูล (data-as-content)
│   ├── monsters.json
│   ├── items.json
│   └── timelines/            ← เนื้อเรื่องแบบ event-timeline (D7)
│       └── prologue.json     ← เช่น scene เริ่มเกม: text/choice/if/goto
├── game_state/               ← save files (schema + version) (D4)
│   └── save_shin.json
└── src/                      ← ตรรกะ engine (rules) เมื่อเริ่มเป็นทางการ
```

*ยังไม่สร้างไฟล์ content ทั้งหมด — สร้างตามที่เกมต้องใช้จริง (D1: อย่าทำระบบที่ยังไม่ใช้)*
