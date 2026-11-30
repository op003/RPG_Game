# CHANGELOG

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
