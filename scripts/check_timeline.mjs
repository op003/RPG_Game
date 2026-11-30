// smoke check: ตรวจสอบ event-timeline ทุกเส้นทาง (D7) — bounds, reachability, conditions
// ใช้กับทุกไฟล์ใน content/timelines/ (รวม explore event ของโลกเดินสำรวจ)
import fs from "node:fs";
import path from "node:path";

const dir = "content/timelines";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
let failed = false;

for (const file of files) {
  const tl = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  const evs = tl.events;
  const errors = [];
  const reachableEnds = [];
  const seen = new Set();

  function checkCond(cond, flags) {
    const v = flags[cond.flag];
    if (cond.truthy !== undefined) return cond.truthy ? !!v : !v;
    if (cond.equals !== undefined) return v === cond.equals;
    return !!v;
  }

  function walk(idx, flags, steps, p) {
    if (steps > 500) { errors.push(`loop at ${idx}: ${p}`); return; }
    const key = `${idx}|${JSON.stringify(Object.entries(flags).sort())}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (idx < 0 || idx >= evs.length) { errors.push(`OUT OF BOUNDS idx=${idx} via ${p}`); return; }
    const ev = evs[idx];
    const here = `${p} ->${idx}(${ev.type})`;
    switch (ev.type) {
      case "text": walk(idx + 1, { ...flags, ...(ev.set || {}) }, steps + 1, here); break;
      case "set": walk(idx + 1, { ...flags, [ev.key]: ev.value }, steps + 1, here); break;
      case "jump": walk(ev.to, flags, steps + 1, here); break;
      case "if": {
        const ok = checkCond(ev.condition, flags);
        walk(ok ? ev.then : ev.else ?? idx + 1, flags, steps + 1, here);
        break;
      }
      case "reward": walk(idx + 1, flags, steps + 1, here); break;
      case "explore": walk(idx + 1, flags, steps + 1, `${here}[trigger:${ev.trigger}]`); break;
      case "battle": walk(idx + 1, flags, steps + 1, `${here}[win]`); break;
      case "choice":
        ev.options.forEach((o, i) => {
          if (o.condition && !checkCond(o.condition, flags)) return;
          walk(o.goto ?? idx + 1, { ...flags, ...(o.set || {}) }, steps + 1, `${here}[opt${i}]`);
        });
        break;
      case "end": reachableEnds.push(here); break;
      default: errors.push(`UNKNOWN event at ${idx}: ${JSON.stringify(ev)}`);
    }
  }

  walk(0, {}, 0, `${file}:start`);
  if (reachableEnds.length === 0) errors.push("NO PATH REACHES END");
  console.log(`${file}: events=${evs.length} states=${seen.size} ends=${reachableEnds.length}`);
  if (errors.length) {
    failed = true;
    errors.forEach((e) => console.error(`  ERROR[${file}]:`, e));
  }
}

if (failed) process.exit(1);
console.log("OK ✅ all timelines valid");
