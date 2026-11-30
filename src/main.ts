import {
  CLASSES,
  getClass,
  getItem,
  getMonster,
  getTimeline,
} from "./engine/content";
import { createGame, hasSave, loadGame, saveGame, clearSave } from "./engine/state";
import { applyChoice, checkCondition, runTimeline, type ChoiceItem, type SceneRef } from "./engine/timeline";
import { performRound, type PlayerAction } from "./engine/battle";
import {
  createWorld, isMovementEnabled, setMovementEnabled, setTargetTrigger,
  setStartMap, getCurrentMapId, hasTrigger, removeRoamer, switchToMap,
  setAnalog, requestInteract, getPlayerTile,
} from "./world/world";
import type { ChoiceOption, GameState } from "./engine/types";

/* ---------- helpers ---------- */
const $ = (id: string) => document.getElementById(id)!;
const $input = (id: string) => document.getElementById(id) as HTMLInputElement;
const $btn = (id: string) => document.getElementById(id) as HTMLButtonElement;

let state: GameState | null = null;
let pendingChoice: { options: ChoiceOption[]; items: ChoiceItem[] } | null = null;
let selectedClass: string | null = null;

/* world/play mode */
let worldReady = false;
let awaitingTrigger: string | null = null; // รอผู้เล่นเดินถึงจุด (explore effect)
let awaitingHintShown = false;             // บอก "เป้าหมายอยู่แมพอื่น" แล้วหรือยัง
let activeRoamerId: string | null = null;  // roamer ที่กำลังสู้ด้วย (จบ → หายจากแมพ)
let npcScene: SceneRef | null = null;       // บทสนทนาย่อย (แยกจาก scene หลัก)
let freeRoam = false;                       // เนื้อเรื่องหลักจบรึยัง
let activeScene: SceneRef | null = null;

/** แสดง/ซ่อนอนาล็อก+ปุ่มโต้ตอบ ตามโหมดขยับได้ */
function syncTouch(): void {
  $("touch-controls").classList.toggle("hidden", !(state && isMovementEnabled()));
}

/** setMovementEnabled + sync UI สัมผัส ในที่เดียว */
function move(on: boolean): void {
  setMovementEnabled(on);
  syncTouch();
}

/** บันทึกพร้อมจำตำแหน่งผู้เล่น (open world) */
function persist(): void {
  if (!state) return;
  const p = getPlayerTile();
  if (p) state.pos = p;
  saveGame(state);
}

function showScreen(id: string): void {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}

function toast(msg: string): void {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 2000);
}

type LogKind = "narrative" | "player" | "enemy" | "banner" | "info" | "choice" | "system" | "end";

function addLog(text: string, kind: LogKind = "narrative"): void {
  const el = document.createElement("div");
  el.className = `log-entry entry-${kind}`;
  el.textContent = text;
  $("log").appendChild(el);
  $("log").scrollTop = $("log").scrollHeight;
}

function clearLog(): void {
  $("log").innerHTML = "";
}

/* ---------- header ---------- */
function renderHeader(): void {
  if (!state) return;
  const p = state.player;
  const cls = getClass(p.classId);
  $("hdr-name").textContent = p.name;
  $("hdr-class").textContent = `${cls.icon} ${cls.name}`;
  $("hdr-level").textContent = `Lv.${p.level}  ⭐${p.xp}/${p.level * 50}`;
  $("hdr-gold").textContent = `💰 ${p.gold}`;
  const hpPct = Math.max(0, (p.hp / p.maxHp) * 100);
  const mpPct = Math.max(0, (p.mp / p.maxMp) * 100);
  $("bar-hp").style.width = `${hpPct}%`;
  $("bar-mp").style.width = `${mpPct}%`;
  $("txt-hp").textContent = `${p.hp}/${p.maxHp}`;
  $("txt-mp").textContent = `${p.mp}/${p.maxMp}`;
}

/* ---------- movement gate ---------- */
function restoreMovement(): void {
  const can = !!state && !npcScene && !!(awaitingTrigger || freeRoam);
  move(can);
}

/* ---------- D10: character creation flow ---------- */
function renderClassGrid(): void {
  const grid = $("class-grid");
  grid.innerHTML = "";
  Object.values(CLASSES).forEach((c) => {
    const card = document.createElement("button");
    card.className = "class-card";
    card.type = "button";
    card.innerHTML = `
      <div class="cc-icon">${c.icon}</div>
      <div class="cc-name">${c.name}</div>
      <div class="cc-desc">${c.desc}</div>
      <div class="cc-stats">HP ${c.base.maxHp} · MP ${c.base.maxMp} · STR ${c.base.str} · DEX ${c.base.dex} · VIT ${c.base.vit}</div>`;
    card.addEventListener("click", () => {
      selectedClass = c.id;
      grid.querySelectorAll(".class-card").forEach((el) => el.classList.remove("selected"));
      card.classList.add("selected");
      $btn("btn-class-ok").disabled = false;
    });
    grid.appendChild(card);
  });
}

function renderConfirm(): void {
  if (!selectedClass) return;
  const name = ($input("input-name").value || "").trim();
  const c = getClass(selectedClass);
  $("confirm-summary").innerHTML = `
    <div class="cs-row"><span>ชื่อ</span><strong>${escapeHtml(name)}</strong></div>
    <div class="cs-row"><span>อาชีพ</span><strong>${c.icon} ${c.name}</strong></div>
    <div class="cs-row"><span>HP / MP</span><strong>${c.base.maxHp} / ${c.base.maxMp}</strong></div>
    <div class="cs-row"><span>STR / DEX / INT / VIT</span><strong>${c.base.str} / ${c.base.dex} / ${c.base.int} / ${c.base.vit}</strong></div>
    <div class="cs-row"><span>สกิล</span><strong>${c.skills.map((s) => s.name).join(", ")}</strong></div>
    <div class="cs-quote">พร้อมหรือยัง? กดเข้าสู่โลกได้เลย</div>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (m) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]!
  );
}

/* ---------- engine step ---------- */
function step(scene: SceneRef | null = null): void {
  if (!state) return;
  const ref = scene ?? state.scene;
  activeScene = ref;
  hideChoices();
  hideBattle();
  $("btn-continue-story").classList.add("hidden");
  const effect = runTimeline(state, (t) => addLog(t, "narrative"), ref);
  handleEffect(effect, ref);
  renderHeader();
  persist();
}

function handleEffect(effect: ReturnType<typeof runTimeline>, ref: SceneRef): void {
  const isMain = !!state && ref === state.scene;

  switch (effect.kind) {
    case "choice": {
      const ev = getTimeline(ref.timelineId).events[ref.index];
      if (ev.type !== "choice") return;
      pendingChoice = { options: ev.options, items: effect.options };
      move(false);
      const box = $("choices");
      box.innerHTML = "";
      if (effect.prompt) {
        const p = document.createElement("div");
        p.className = "choice-prompt";
        p.textContent = effect.prompt;
        box.appendChild(p);
      }
      effect.options.forEach((o) => {
        const btn = document.createElement("button");
        btn.className = "btn btn-choice";
        btn.textContent = o.text;
        btn.addEventListener("click", () => onChoose(o.i));
        box.appendChild(btn);
      });
      box.classList.remove("hidden");
      $("log").scrollTop = $("log").scrollHeight;
      break;
    }
    case "battle": {
      move(false);
      renderBattle();
      break;
    }
    case "explore": {
      if (!state || !isMain) return;
      awaitingTrigger = effect.trigger;
      state.objective = { trigger: effect.trigger, text: effect.journal ?? `ไปที่ ${effect.trigger}` };
      const jt = `🎯 ${state.objective.text}`;
      if (state.journal[state.journal.length - 1] !== jt) state.journal.push(jt);
      awaitingHintShown = false;
      restoreMovement();
      recheckMarker();
      addLog(`🎯 เควส: ${state.objective.text}`, "system");
      break;
    }
    case "ended": {
      if (!isMain) {
        // จบบทสนทนา NPC → คืนสู่โหมดก่อนหน้า
        npcScene = null;
        if (effect.text) addLog(effect.text, "system");
        restoreMovement();
        return;
      }
      freeRoam = true;
      awaitingTrigger = null;
      setTargetTrigger(null);
      restoreMovement();
      if (effect.text) addLog(effect.text, "end");
      const btn = $("btn-continue-story");
      btn.textContent = "🔄 เริ่มใหม่";
      btn.classList.remove("hidden");
      btn.onclick = () => {
        clearSave();
        location.reload();
      };
      break;
    }
    case "idle":
      break;
  }
}

function onChoose(originalIndex: number): void {
  if (!state || !pendingChoice || !activeScene) return;
  addLog(`▸ ${pendingChoice.options[originalIndex]?.text ?? ""}`, "choice");
  applyChoice(state, pendingChoice.options, originalIndex, activeScene);
  pendingChoice = null;
  step(activeScene === state.scene ? null : activeScene);
}

function hideChoices(): void {
  $("choices").classList.add("hidden");
  $("choices").innerHTML = "";
}

/* ---------- world bridge (v0.3 open world) ---------- */
interface TriggerInfo {
  id: string;
  exit?: { to: string; spawn: string };
  onEnter?: { timeline: string; once?: string; require?: unknown };
}

function handleTrigger(def: TriggerInfo): void {
  if (!state || npcScene || state.battle || pendingChoice) return;
  let advanced = false;
  if (awaitingTrigger === def.id) {
    awaitingTrigger = null;
    awaitingHintShown = false;
    setTargetTrigger(null);
    if (state.objective?.trigger === def.id) {
      state.journal.push(`✅ ${state.objective.text}`);
      state.objective = null;
    }
    addLog(`✅ บรรลุเป้าหมาย: ${def.id}`, "system");
    state.scene.index += 1; // ผ่าน event "explore" แล้ว เดินเรื่องต่อ
    advanced = true;
  }

  // เล่นผลของ story ก่อน (ถ้าต้อง) — text/explore ใหม่จะตั้ง marker, onMapChange จะ recheck ให้
  if (advanced) step();

  if (def.exit) {
    switchToMap(def.exit.to, def.exit.spawn); // onMapChange → state.map + save + recheckMarker
    // ไม่ return — trigger บางตัว (cave_mouth) มีทั้ง exit + onEnter
  }

  // onEnter: บทสนทนาอัตโนมัติเมื่อก้าวเข้า — เนื้อเรื่องเปิด ไม่บังทาง
  if (def.onEnter && !npcScene && !state.battle && !pendingChoice) {
    const oe = def.onEnter;
    const onceOk = !oe.once || !state.flags[oe.once];
    const reqOk = !oe.require || checkCondition(oe.require as never, state.flags);
    if (onceOk && reqOk) {
      if (oe.once) state.flags[oe.once] = true;
      npcScene = { timelineId: oe.timeline, index: 0 };
      move(false);
      step(npcScene);
    }
  }
}

/** marker อยู่ในแมพปัจจุบัน? ไม่อยู่ → บอกทางแทน (open world ไม่บัง) */
function recheckMarker(): void {
  if (!state) return;
  if (!awaitingTrigger) {
    setTargetTrigger(null);
    return;
  }
  const map = getCurrentMapId();
  if (map && hasTrigger(map, awaitingTrigger)) {
    setTargetTrigger(awaitingTrigger);
  } else {
    setTargetTrigger(null);
    if (!awaitingHintShown) {
      awaitingHintShown = true;
      addLog("🧭 เป้าหมายอยู่ในแมพอื่น — เดินทางผ่านประตู/ทางออกได้อิสระ (ดูปุ่ม 📋 เควส)", "system");
    }
  }
}

/** ศัตรูเดินในแมพ (roamer) — จบแบบไม่แตะ timeline ไม่ autosave */
function startRoamBattle(monsterId: string, roamerId: string): void {
  if (!state || npcScene || state.battle || pendingChoice || !isMovementEnabled()) return;
  const m = getMonster(monsterId);
  if (!m) return;
  state.battle = { monsterId, monsterHp: m.hp, round: 1, over: null, source: "roam" };
  activeRoamerId = roamerId;
  move(false);
  addLog(`⚔️ ${m.icon} ${m.name} โจมตีคุณระหว่างทาง!`, "system");
  renderBattle();
}

function initWorld(): void {
  if (worldReady) return;
  worldReady = true;
  createWorld($("phaser-root"), {
    onTrigger(def) {
      handleTrigger(def);
    },
    onNpcTalk(timelineId) {
      if (!state || npcScene || !isMovementEnabled()) return;
      npcScene = { timelineId, index: 0 };
      move(false);
      step(npcScene);
    },
    onRoamContact(monsterId, roamerId) {
      startRoamBattle(monsterId, roamerId);
    },
    onMapChange(mapId, x, y) {
      if (!state) return;
      state.map = mapId;
      state.pos = { x, y };
      persist();
      recheckMarker();
    },
  });
}

/* ---------- battle (D11) ---------- */
function renderBattle(): void {
  if (!state?.battle) return;
  const b = state.battle;
  const m = getMonster(b.monsterId);
  $("battle-panel").classList.remove("hidden");
  $("enemy-icon").textContent = m.icon;
  // ภาพศัตรู (art) — มีก็ใช้ภาพ ไม่มีก็ใช้อิโมจิ
  const artEl = $("enemy-art") as HTMLImageElement;
  if (m.art) {
    artEl.src = import.meta.env.BASE_URL + m.art;
    artEl.classList.remove("hidden");
    $("enemy-icon").classList.add("hidden");
  } else {
    artEl.classList.add("hidden");
    $("enemy-icon").classList.remove("hidden");
  }
  $("enemy-name").textContent = `${m.name}`;
  const pct = Math.max(0, (b.monsterHp / m.hp) * 100);
  $("enemy-hp-fill").style.width = `${pct}%`;
  $("enemy-hp-txt").textContent = `${b.monsterHp}/${m.hp}`;
  $("battle-round").textContent = `⚡ ROUND ${b.round} — เลือกการกระทำของคุณ (D11: resolve ตาม DEX)`;

  const box = $("battle-actions");
  box.innerHTML = "";

  const addAction = (label: string, disabled: boolean, fn: () => void) => {
    const btn = document.createElement("button");
    btn.className = "btn btn-action";
    btn.innerHTML = label;
    btn.disabled = disabled;
    btn.addEventListener("click", fn);
    box.appendChild(btn);
  };

  const p = state.player;
  addAction(`⚔️ โจมตี`, false, () => doAction({ kind: "attack" }));

  const cls = getClass(p.classId);
  cls.skills.forEach((s) => {
    const noMp = p.mp < s.mp;
    addAction(
      `${s.name} <small>(MP ${s.mp})</small>`,
      noMp,
      () => doAction({ kind: "skill", skillId: s.id })
    );
  });

  state.inventory.forEach((slot) => {
    const item = getItem(slot.id);
    if (item.type === "consumable") {
      addAction(`${item.icon} ${item.name} ×${slot.qty}`, slot.qty <= 0, () =>
        doAction({ kind: "item", itemId: slot.id })
      );
    }
  });

  addAction(`🏃 หนี`, false, () => doAction({ kind: "flee" }));
}

function hideBattle(): void {
  $("battle-panel").classList.add("hidden");
}

function doAction(action: PlayerAction): void {
  if (!state?.battle) return;
  const result = performRound(state, action);
  result.lines.forEach((l) => addLog(l.text, l.who as LogKind));
  renderHeader();

  if (result.over) {
    const over = result.over;
    const src = state.battle?.source;
    state.battle = null;
    hideBattle();
    if (over === "lose") {
      // ไม่เซฟ hp=0 — ไฟล์เซฟล่าสุดยังเป็นจุดก่อน battle ที่โหลดกลับได้
      move(false);
      showScreen("screen-gameover");
      return;
    }
    if (over === "win") {
      if (src === "roam") {
        // ชนะศัตรูเดินในแมพ → จบตรงนี้ ไม่แตะ timeline, ไม่ autosave
        if (activeRoamerId) {
          removeRoamer(activeRoamerId);
          activeRoamerId = null;
        }
        addLog("🗺️ ผ่านไปได้ — เดินทางต่อได้เลย", "system");
        restoreMovement();
        return;
      }
      state.scene.index += 1;
      step();
      return;
    }
    if (src === "roam") {
      addLog("💨 หนีออกมาได้ — แต่มันยังวนอยู่แถวนี้!", "system");
      restoreMovement(); // roamer ยังอยู่ ไม่เกี่ยวกับ timeline
      return;
    }
    // fled → คง index ที่ battle event → เจอใหม่เมื่อ step
    addLog("🏃 คุณถอยออกมา — แต่ศัตรูยังขวางทางอยู่! (เผชิญหน้าอีกครั้ง)", "system");
    step();
    return;
  }
  renderBattle();
}

/* ---------- side panels ---------- */
function openPanel(kind: string): void {
  if (!state) return;
  const title = $("side-title");
  const body = $("side-body");
  if (kind === "status") {
    const p = state.player;
    const c = getClass(p.classId);
    title.textContent = "📊 สถานะ";
    body.innerHTML = `
      <div class="st-line"><strong>${escapeHtml(p.name)}</strong> — ${c.icon} ${c.name} Lv.${p.level}</div>
      <div class="st-line">HP ${p.hp}/${p.maxHp} · MP ${p.mp}/${p.maxMp}</div>
      <div class="st-line">⭐ XP ${p.xp}/${p.level * 50} · 💰 ${p.gold} ทอง</div>
      <div class="st-line">💪 STR ${p.stats.str} · 🏃 DEX ${p.stats.dex} · 🧠 INT ${p.stats.int} · 🛡️ VIT ${p.stats.vit}</div>
      <div class="st-line">🗡️ อาวุธ +${p.weaponAtk}</div>
      <div class="st-hint">สกิล: ${c.skills.map((s) => `${s.name} (MP ${s.mp})`).join(", ")}</div>`;
  } else if (kind === "inventory") {
    title.textContent = "🎒 ไอเทม";
    if (state.inventory.length === 0) {
      body.innerHTML = `<div class="st-line">ไม่มีไอเทม</div>`;
    } else {
      body.innerHTML = state.inventory
        .map((s) => {
          const it = getItem(s.id);
          return `<div class="inv-row"><span>${it.icon} ${it.name} ×${s.qty}</span><small>${it.desc}</small></div>`;
        })
        .join("");
    }
  } else if (kind === "journal") {
    title.textContent = "📋 เควส";
    const lines: string[] = [];
    lines.push(`<div class="st-line">${state.objective ? `ตอนนี้: 🎯 ${escapeHtml(state.objective.text)}` : "ตอนนี้: — (ยังไม่มีเป้าหมาย)"}</div>`);
    lines.push(`<div class="st-line">🗺️ แผนที่: ${escapeHtml(state.map || "town")}</div>`);
    if (state.journal.length === 0) {
      lines.push(`<div class="st-line">(ยังไม่มีบันทึก)</div>`);
    } else {
      lines.push(...state.journal.slice(-20).map((j) => `<div class="hist-line">${escapeHtml(j)}</div>`));
    }
    body.innerHTML = lines.join("");
    body.scrollTop = body.scrollHeight;
  } else if (kind === "history") {
    title.textContent = "📜 ประวัติ";
    body.innerHTML =
      state.history.length === 0
        ? `<div class="st-line">ยังไม่มีเรื่องราว</div>`
        : state.history
            .slice(-80)
            .map((h) => `<div class="hist-line">${escapeHtml(h)}</div>`)
            .join("");
    body.scrollTop = body.scrollHeight;
  } else if (kind === "help") {
    title.textContent = "❓ วิธีเล่น";
    body.innerHTML = `
      <div class="st-line">• <strong>เดินสำรวจ</strong>: WASD / ลูกศร — หรือ <strong>อนาล็อกบนจอ</strong> (ซ้ายล่าง) บนมือถือ · ปุ่ม 💬 ขวาล่าง = คุย</div>
      <div class="st-line">• <strong>คุย NPC</strong>: ยืนใกล้แล้วกด <strong>Space / E</strong></div>
      <div class="st-line">• อ่านเรื่องแล้วกด <strong>ตัวเลือก</strong> เพื่อเดินเรื่อง</div>
      <div class="st-line">• ต่อสู้แบบ <strong>round</strong>: โจมตี/สกิล/ไอเทม/หนี — ทอย d20</div>
      <div class="st-line">• 💾 บันทึก / 📂 โหลด — เกม autosave ทุกจุดพัก</div>
      <div class="st-line">• 🌍 <strong>Open World</strong>: เมือง ↔ ป่า ↔ ถ้ำ เดินได้อิสระ · 📋 ดูเควส · เจอศัตรูเดินเรื่อยๆ</div>
      <div class="st-line">• 📜 ประวัติ = ย้อนอ่านเรื่องที่ผ่านมา</div>
      <div class="st-hint">แนวคิดระบบ: jynew · OpenMW · Dialogic · OpenRPG · WorkAdventure</div>`;
  }
  $("side-panel").classList.remove("hidden");
}

function closePanel(): void {
  $("side-panel").classList.add("hidden");
}

/* ---------- enter game ---------- */
function enterGame(newState: GameState): void {
  state = newState;
  showScreen("screen-game");
  clearLog();
  closePanel();
  // open world: คืนค่าแมพ/ตำแหน่งจากเซฟ (ก่อน initWorld → create ใช้ startMapId)
  const mapId = state.map || "town";
  setStartMap(mapId, state.pos);
  initWorld();
  if (worldReady && getCurrentMapId() && getCurrentMapId() !== mapId) {
    switchToMap(mapId, undefined, state.pos); // เซฟคนละแมพ → สลับ + คืนตำแหน่ง
  }
  // แสดงประวัติย้อนหลังเป็น log
  const recent = state.history.slice(-60);
  recent.forEach((h) => addLog(h, "narrative"));
  renderHeader();
  // reset mode จาก scene ที่บันทึกไว้
  awaitingTrigger = null;
  awaitingHintShown = false;
  activeRoamerId = null;
  npcScene = null;
  freeRoam = false;
  setTargetTrigger(null);
  move(false);
  if (state.battle) {
    addLog(`⚔️ ต่อสู้ต่อ! ${getMonster(state.battle.monsterId).name} ยังขวางอยู่`, "system");
    renderBattle();
  } else {
    step();
  }
}

/* ---------- wire up ---------- */
function init(): void {
  // start
  $("btn-continue").classList.toggle("hidden", !hasSave());
  $("btn-start").addEventListener("click", () => {
    showScreen("screen-name");
    $input("input-name").focus();
  });
  $("btn-continue").addEventListener("click", () => {
    const s = loadGame();
    if (s) enterGame(s);
    else toast("ไม่พบไฟล์เซฟ");
  });

  // name (D10 step 1)
  $("btn-name-back").addEventListener("click", () => showScreen("screen-start"));
  $("btn-name-ok").addEventListener("click", confirmName);
  $input("input-name").addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key === "Enter") confirmName();
  });

  // class (D10 step 2)
  renderClassGrid();
  $("btn-class-back").addEventListener("click", () => showScreen("screen-name"));
  $("btn-class-ok").addEventListener("click", () => {
    if (!selectedClass) return;
    renderConfirm();
    showScreen("screen-confirm");
  });

  // confirm (D10 step 3)
  $("btn-confirm-back").addEventListener("click", () => showScreen("screen-class"));
  $("btn-confirm-go").addEventListener("click", () => {
    const name = ($input("input-name").value || "").trim();
    if (!selectedClass) return;
    const s = createGame(name, selectedClass);
    saveGame(s);
    enterGame(s);
  });

  // touch controls: อนาล็อกเดิน + ปุ่มโต้ตอบ (Guardian Tales style)
  {
    const joy = $("joystick");
    const knob = $("joystick-knob");
    let joyId: number | null = null;
    const joyUpdate = (e: PointerEvent): void => {
      const r = joy.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const max = r.width / 2;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx = (dx / len) * max;
        dy = (dy / len) * max;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      setAnalog(dx / max, dy / max);
    };
    const joyEnd = (e: PointerEvent): void => {
      if (joyId !== e.pointerId) return;
      joyId = null;
      knob.style.transform = "translate(-50%, -50%)";
      setAnalog(0, 0);
    };
    joy.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      joyId = e.pointerId;
      joy.setPointerCapture(e.pointerId);
      joyUpdate(e);
    });
    joy.addEventListener("pointermove", (e) => {
      if (joyId === e.pointerId) joyUpdate(e);
    });
    joy.addEventListener("pointerup", joyEnd);
    joy.addEventListener("pointercancel", joyEnd);
    $("btn-interact").addEventListener("click", () => requestInteract());
  }

  // toolbar (D5)
  document.querySelectorAll<HTMLButtonElement>(".tool[data-panel]").forEach((b) => {
    b.addEventListener("click", () => openPanel(b.dataset.panel!));
  });
  $("side-close").addEventListener("click", closePanel);
  $("tool-save").addEventListener("click", () => {
    if (!state) return;
    persist();
    toast("💾 บันทึกแล้ว!");
  });
  $("tool-load").addEventListener("click", () => {
    const s = loadGame();
    if (s) {
      enterGame(s);
      toast("📂 โหลดแล้ว");
    } else toast("ไม่พบไฟล์เซฟ");
  });

  // game over
  $("btn-go-load").addEventListener("click", () => {
    const s = loadGame();
    if (s) enterGame(s);
    else {
      toast("ไม่พบไฟล์เซฟ — เริ่มใหม่");
      showScreen("screen-name");
    }
  });
  $("btn-go-restart").addEventListener("click", () => {
    clearSave();
    location.reload();
  });
}

function confirmName(): void {
  const name = ($input("input-name").value || "").trim();
  if (!name) {
    $("name-error").classList.remove("hidden");
    return;
  }
  $("name-error").classList.add("hidden");
  $("class-player-name").textContent = name;
  selectedClass = null;
  $btn("btn-class-ok").disabled = true;
  renderClassGrid();
  showScreen("screen-class");
}

init();
