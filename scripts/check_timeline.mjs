// smoke check: ตรวจสอบ event-timeline ทุกเส้นทาง (D7) — bounds, reachability, conditions
import fs from "node:fs";

const tl = JSON.parse(fs.readFileSync("content/timelines/prologue.json", "utf8"));
const evs = tl.events;
const errors = [];
const reachableEnds = [];
const seen = new Set(); // `${idx}|${sortedFlags}`

function checkCond(cond, flags) {
  const v = flags[cond.flag];
  if (cond.truthy !== undefined) return cond.truthy ? !!v : !v;
  if (cond.equals !== undefined) return v === cond.equals;
  return !!v;
}

function walk(idx, flags, steps, path) {
  if (steps > 500) {
    errors.push(`loop at ${idx}: ${path}`);
    return;
  }
  const key = `${idx}|${JSON.stringify(Object.entries(flags).sort())}`;
  if (seen.has(key)) return;
  seen.add(key);

  if (idx < 0 || idx >= evs.length) {
    errors.push(`OUT OF BOUNDS idx=${idx} via ${path}`);
    return;
  }
  const ev = evs[idx];
  const here = `${path} ->${idx}(${ev.type})`;

  switch (ev.type) {
    case "text":
      walk(idx + 1, { ...flags, ...(ev.set || {}) }, steps + 1, here);
      break;
    case "set":
      walk(idx + 1, { ...flags, [ev.key]: ev.value }, steps + 1, here);
      break;
    case "jump":
      walk(ev.to, flags, steps + 1, here);
      break;
    case "if": {
      const ok = checkCond(ev.condition, flags);
      walk(ok ? ev.then : ev.else ?? idx + 1, flags, steps + 1, here);
      break;
    }
    case "reward":
      walk(idx + 1, flags, steps + 1, here);
      break;
    case "battle":
      walk(idx + 1, flags, steps + 1, `${here}[win]`);
      break;
    case "choice":
      ev.options.forEach((o, i) => {
        if (o.condition && !checkCond(o.condition, flags)) return;
        walk(o.goto ?? idx + 1, { ...flags, ...(o.set || {}) }, steps + 1, `${here}[opt${i}]`);
      });
      break;
    case "end":
      reachableEnds.push(here);
      break;
    default:
      errors.push(`UNKNOWN event at ${idx}: ${JSON.stringify(ev)}`);
  }
}

walk(0, {}, 0, "start");

if (reachableEnds.length === 0) errors.push("NO PATH REACHES END");
console.log(`events: ${evs.length}`);
console.log(`states explored: ${seen.size}`);
console.log(`end reached: ${reachableEnds.length} path(s)`);
if (errors.length) {
  console.error("ERRORS:");
  errors.forEach((e) => console.error(" -", e));
  process.exit(1);
}
console.log("OK ✅ timeline paths valid");
