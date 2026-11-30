# ⚔️ RPG_Game

**ตำนานหุบเขาแห่งรุ่งอรุณสุดท้าย** — Web RPG (text-based) เล่นได้ในเบราว์เซอร์

🔗 **เล่นเลย:** https://rpg-game-lo279524-2290.vercel.app

## เล่นอย่างไร

1. กด **▶ เริ่มเกม**
2. 📝 **กรุณากรอกชื่อของคุณ**
3. ⚔️ **กรุณาเลือกอาชีพของคุณ** (นักรบ / โจร / จอมเวท / นักบวช)
4. 🛡️ ยืนยันตัวละคร → เข้าสู่โลกแห่งการผจญภัย

ระบบ: event-timeline เนื้อเรื่อง · ต่อสู้ round-based + ทอย d20 · flags/branching · save/load (autosave)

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
content/       ← เนื้อหาเป็นข้อมูล (classes/monsters/items/timelines)
src/engine/    ← กฎเกม (timeline runner, battle, dice, save)
src/main.ts    ← UI + flow (D10)
docs/          ← กฎ + เอกสารอ้างอิง
```
