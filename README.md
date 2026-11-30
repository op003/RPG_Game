# ⚔️ RPG_Game

**ตำนานหุบเขาแห่งรุ่งอรุณสุดท้าย** — Web RPG (text-based) เล่นได้ในเบราว์เซอร์

🔗 **เล่นเลย:** https://rpg-game-lo279524-2290.vercel.app

## เล่นอย่างไร

1. กด **▶ เริ่มเกม**
2. 📝 **กรุณากรอกชื่อของคุณ**
3. ⚔️ **กรุณาเลือกอาชีพของคุณ** (นักรบ / โจร / จอมเวท / นักบวช)
4. 🛡️ ยืนยันตัวละคร → เข้าสู่โลกแห่งการผจญภัย

### 🗺️ สำรวจแมพ (v0.2)
- **เดิน**: `WASD` / `ลูกศร` — ทำตามจุดเรืองแสงเมื่อมีเป้าหมาย
- **คุย NPC**: ยืนใกล้แล้วกด `Space` / `E`
- **ต่อสู้**: เดินถึงจุดเสี่ยง → battle แบบ round + ทอย d20
- ระบบ: event-timeline เนื้อเรื่อง · flags/branching · save/load (autosave)

## พัฒนา

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # build ลง dist/
node scripts/check_timeline.mjs   # smoke check ไทม์ไลน์
```

## เอกสาร

- [`docs/DESIGN_REFERENCE.md`](docs/DESIGN_REFERENCE.md) — เข็มทิศออกแบบจาก 5 repo อ้างอิง (jynew · OpenMW · Dialogic · OpenRPG · WorkAdventure)
- [`docs/RULES.md`](docs/RULES.md) — กฎเกมคงที่ (dice/stats/combat)

## โครงสร้าง

```
content/            ← เนื้อหาเป็นข้อมูล (classes/monsters/items/timelines/maps)
content/maps/       ← แผนที่เมือง (town.json — gen ด้วย scripts/gen_town.py)
src/engine/         ← กฎเกม (timeline runner, battle, dice, save)
src/world/          ← Phaser world (เดินสำรวจ/ชน/trigger/NPC)
src/main.ts         ← UI + flow (D10) + โหมดเกม
docs/               ← กฎ + เอกสารอ้างอิง
public/assets/      ← art (ดู CREDITS.md — CC0 / CC-BY 4.0)
```
