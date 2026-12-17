"use strict";

const host = window.chrome && window.chrome.webview;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const send = (cmd, data = {}) => {
  const msg = JSON.stringify(Object.assign({ cmd }, data));
  if (host) host.postMessage(msg); else console.log("to AHK:", msg);
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24">${ICONS[name] || ""}</svg>`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const ACCENTS = [
  ["Nightmare", "#f87171", "#dc2626"], ["Hex", "#d8b4fe", "#9333ea"],
  ["Starlight", "#7dd3fc", "#38bdf8"], ["Petal", "#f9a8d4", "#ec4899"], ["Aurora", "#c4b5fd", "#8b5cf6"],
  ["Meadow", "#86efac", "#22c55e"], ["Ember", "#fcd34d", "#f59e0b"], ["Crimson", "#fda4af", "#f43f5e"],
];
const OLD_ACCENTS = { Purple: "Starlight", Cyan: "Starlight", Pink: "Petal", Emerald: "Meadow", Amber: "Ember" };
const PAGES = [
  ["dash", "Dashboard", "layout-dashboard"], ["build", "Units", "swords"],
  ["dungeon", "Nightmare", "moon"], ["settings", "Settings", "settings"],
  ["custom", "Custom", "sparkles"],
];

let S = null;
let run = "idle";
let spotMap = "";
let total = 20;

function fillIcons(root = document) {
  $$("svg[data-icon]", root).forEach((s) => { s.setAttribute("viewBox", "0 0 24 24"); s.innerHTML = ICONS[s.dataset.icon] || ""; });
}

function buildRail() {
  const rail = $("#rail");
  const btn = (id, label, ic) => `<button class="nav" data-page="${id}" aria-label="${label}">${icon(ic)}<span class="tip">${label}</span></button>`;
  rail.innerHTML = PAGES.map((p) => btn(...p)).join("") + '<div class="rail-gap"></div>' + btn("look", "Look", "palette");
  rail.addEventListener("click", (e) => { const b = e.target.closest(".nav"); if (b) showPage(b.dataset.page); });
}

function showPage(id) {
  $$(".nav").forEach((n) => n.classList.toggle("on", n.dataset.page === id));
  $$(".page").forEach((p) => p.classList.toggle("on", p.id === "p-" + id));
  try { localStorage.setItem("page", id); } catch (e) {}
  if (id === "spots") send("spots", { map: spotMap });
  if (id === "dungeon" && S) renderCfg();
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cmd]");
  if (!b) return;
  const cmd = b.dataset.cmd;
  if (["spotPick", "spotClear", "recordWalk", "pickWalk", "testWalk", "clearWalk"].includes(cmd)) send(cmd, { map: spotMap });
  else send(cmd);
});

function dropMenu(box, open) {
  box = typeof box === "string" ? $(box) : box;
  if (!box) return;
  open = open === undefined ? !box.classList.contains("open") : !!open;
  box.classList.toggle("open", open);
  $(".mode-btn", box).setAttribute("aria-expanded", open);
  if (open) { const on = $(".mode-menu button.on", box); if (on) on.focus(); }
}
const modeMenu = (open) => dropMenu("#modePick", open);
$("#modeBtn").addEventListener("click", () => modeMenu());
$("#cfgBtn").addEventListener("click", () => dropMenu("#cfgPick"));
document.addEventListener("click", (e) => $$(".mode-pick.open").forEach((b) => { if (!b.contains(e.target)) dropMenu(b, false); }));
document.addEventListener("keydown", (e) => {
  const open = $(".mode-pick.open");
  if (e.key !== "Escape" || !open) return;
  dropMenu(open, false); $(".mode-btn", open).focus();
});

$("#title").addEventListener("mousedown", (e) => {
  if (e.button === 0 && !e.target.closest("button")) send("drag");
});
document.addEventListener("contextmenu", (e) => { if (!e.target.closest("input, textarea")) e.preventDefault(); });

function setVal(key, value) {
  S.cfg[key] = value;
  send("set", { key, value });
}

let unitsUnlocked = false;
function unitsLockState() {
  const on = !!+S.cfg.useBuild && (S.cfg.build || []).some(isMoveStep);
  document.body.classList.toggle("build-on", on);
  const empty = !!+S.cfg.useBuild && !on;
  document.body.classList.toggle("build-empty", empty);
  document.body.classList.toggle("units-unlocked", (on || empty) && unitsUnlocked);
  $$(".unlock-btn").forEach((b) => {
    b.textContent = unitsUnlocked ? "Done" : "Edit anyway";
    b.onclick = () => { unitsUnlocked = !unitsUnlocked; unitsLockState(); };
  });
}

function buildOn() {
  if (+S.cfg.useBuild) return;
  setVal("useBuild", 1);
  $$('.toggle[data-key="useBuild"] .switch').forEach((s) => s.classList.add("on"));
  toast("Build order switched on", "good");
  unitsLockState();
}

const ORDER_MINS = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720];
const minsLabel = (m) => m < 60 ? m + " min" : (m % 60 ? (m / 60).toFixed(1) : m / 60) + " h";
function renderOrder() {
  const on = !!+S.cfg.orderOn, list = S.cfg.order || [];
  $("#orderSub").classList.toggle("open", on);
  const modes = MODES;
  const save = () => send("order", { list: S.cfg.order });
  $("#orderList").innerHTML = list.map((e, i) => {
    const mins = ORDER_MINS.includes(+e.mins) ? ORDER_MINS : [...ORDER_MINS, +e.mins].sort((a, b) => a - b);
    return `<div class="order-row" data-i="${i}"><span class="n">${i + 1}</span>
      <select class="m">${options(modes.map(modeLabel), Math.max(0, modes.indexOf(e.mode)))}</select>
      <select class="t">${options(mins.map(minsLabel), mins.indexOf(+e.mins))}</select>
      <button class="btn sm sq" title="Remove">${icon("x")}</button></div>`;
  }).join("") || `<div class="muted" style="font-size:12px">No modes yet: add the first one</div>`;
  $$("#orderList .order-row").forEach((r) => {
    const i = +r.dataset.i, e = list[i];
    const mins = ORDER_MINS.includes(+e.mins) ? ORDER_MINS : [...ORDER_MINS, +e.mins].sort((a, b) => a - b);
    $("select.m", r).onchange = (ev) => { e.mode = modes[+ev.target.value]; save(); };
    $("select.t", r).onchange = (ev) => { e.mins = mins[+ev.target.value]; save(); renderOrder(); };
    $("button", r).onclick = () => { list.splice(i, 1); save(); renderOrder(); };
  });
  $("#orderAdd").onclick = () => {
    if (list.length >= 20) return toast("20 modes at most", "bad");
    list.push({ mode: list.length ? (list[list.length - 1].mode === "Dungeon" ? "Fool's Hunt" : "Dungeon") : (S.cfg.mode || "Dungeon"), mins: 120 });
    S.cfg.order = list; save(); renderOrder();
  };
  const total = list.reduce((a, e) => a + +e.mins, 0);
  $("#orderTotal").textContent = list.length ? "Total " + minsLabel(total) : "";
}

function bindToggles() {
  $$(".toggle[data-key]").forEach((t) => {
    const sw = $(".switch", t), key = t.dataset.key;
    sw.classList.toggle("on", !!+S.cfg[key]);
    t.onclick = (e) => {
      e.preventDefault();
      const v = +S.cfg[key] ? 0 : 1;
      $$(`.toggle[data-key="${key}"] .switch`).forEach((s) => s.classList.toggle("on", !!v));
      setVal(key, v);
      if (key === "bgAnimate") applyLook();
      if (key === "useBuild") unitsLockState();
      if (key === "orderOn") renderOrder();
      if (key === "mistyWaitNext" || key === "mistySkipNight") $("#mistySteps").innerHTML = mistySteps();
      if (key === "nmAskStart") $("#nightmareSteps").innerHTML = nightmareSteps();
      if (key === "nmMySpots") renderNmSpotsEd();
      if (key === "lookAhead" || key === "lookAheadExp") lookAheadExpDim();
      if (key === "stopAfterDefeat") stopDefeatsDim();
      if (key === "camFine" || key === "camQuick") camFineDim();
      if (key === "cfgAuto") renderCfg();
    };
  });
  lookAheadExpDim();
  stopDefeatsDim();
}

function stopDefeatsDim() {
  const r = $("#stopDefeatsRow");
  if (r) r.classList.toggle("dim", !+S.cfg.stopAfterDefeat);
}

function lookAheadExpDim() {
  const t = $("#lookAheadExp");
  if (t) t.classList.toggle("dim", !+S.cfg.lookAhead);
  const r = $("#lookIgnoreRow");
  if (r) r.classList.toggle("dim", !+S.cfg.lookAhead || !+S.cfg.lookAheadExp);
}

const EXP_ROOMS = ["Rare_Chest", "Chest", "Shrine", "Hoard", "Shop", "Boss"];
function renderLookIgnore() {
  const el = $("#lookIgnore"); if (!el) return;
  const raw = S.cfg.lookAheadIgnore == null ? "Hoard,Shop,Boss" : String(S.cfg.lookAheadIgnore);
  const off = raw.split(",").filter((k) => EXP_ROOMS.includes(k));
  const name = (k) => (S.roomNames || [])[(S.roomKeys || []).indexOf(k)] || k.replace("_", " ");
  el.innerHTML = EXP_ROOMS.map((k) => `<button class="chip ${off.includes(k) ? "on" : ""}" data-k="${k}">${icon("ban")}${esc(name(k))}</button>`).join("");
  el.onclick = (e) => {
    const c = e.target.closest(".chip"); if (!c) return;
    const k = c.dataset.k, i = off.indexOf(k);
    if (i >= 0) off.splice(i, 1); else off.push(k);
    c.classList.toggle("on", i < 0);
    setVal("lookAheadIgnore", EXP_ROOMS.filter((x) => off.includes(x)).join(","));
  };
  lookAheadExpDim();
}

function seg(el, items, current, onPick) {
  el.innerHTML = items.map((t, i) => `<button class="${i === current ? "on" : ""}" data-i="${i}">${esc(t)}</button>`).join("");
  el.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $$("button", el).forEach((x) => x.classList.toggle("on", x === b));
    onPick(+b.dataset.i);
  };
}

function stepper(el, value, min, max, onChange, step = 1) {
  el.innerHTML = `<button aria-label="Less">${icon("minus")}</button><input type="text" inputmode="numeric" maxlength="${String(max).length + (min < 0 ? 1 : 0)}" value="${value}" aria-label="Value"><button aria-label="More">${icon("plus")}</button>`;
  const [dn, up] = $$("button", el), out = $("input", el);
  const set = (v) => { v = Math.max(min, Math.min(max, Math.round(v))); out.value = v; if (v === value) return; value = v; onChange(v); };
  dn.onclick = () => set(value - step);
  up.onclick = () => set(value + step);
  out.oninput = () => { out.value = out.value.replace(min < 0 ? /[^\d-]/g : /\D/g, ""); };
  const typed = () => { const v = parseInt(out.value, 10); if (isNaN(v)) out.value = value; else set(v); };
  out.onchange = typed;
  out.onblur = typed;
  out.onfocus = () => out.select();
  out.onkeydown = (e) => {
    if (e.key === "Enter") { typed(); out.blur(); }
    else if (e.key === "Escape") { out.value = value; out.blur(); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); set(value + (e.key === "ArrowUp" ? step : -step)); out.select(); }
  };
}

const options = (list, sel) => list.map((t, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${esc(t)}</option>`).join("");

function sortable(list, onMove) {
  list._onMove = onMove;
  if (list._sortable) return;
  list._sortable = true;
  list.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("button, .switch")) return;
    const item = e.target.closest(".item.drag");
    if (!item || item.parentElement !== list) return;
    e.preventDefault();
    const rows = () => [...list.children].filter((c) => c.classList.contains("item"));
    const from = rows().indexOf(item), startY = e.clientY;
    let moving = false;
    const move = (ev) => {
      if (!moving) { if (Math.abs(ev.clientY - startY) < 4) return; moving = true; item.classList.add("dragging"); list.classList.add("sorting"); }
      let before = null;
      for (const o of rows()) {
        if (o === item) continue;
        const b = o.getBoundingClientRect();
        if (ev.clientY < b.top + b.height / 2) { before = o; break; }
      }
      if (before !== item.nextElementSibling || (!before && list.lastElementChild !== item))
        before ? list.insertBefore(item, before) : list.appendChild(item);
      const lr = list.getBoundingClientRect();
      if (ev.clientY < lr.top + 24) list.scrollTop -= 10; else if (ev.clientY > lr.bottom - 24) list.scrollTop += 10;
    };
    const up = () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      if (!moving) return;
      item.classList.remove("dragging"); list.classList.remove("sorting");
      const to = rows().indexOf(item);
      if (to !== from) list._onMove(from, to);
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  });
}

function renderUnits() {
  const lim = ["Max", ...Array.from({ length: 9 }, (_, i) => "Level " + (i + 1))];
  $("#slots").innerHTML = S.cfg.slots.map((s, i) => `
    <div class="pane slot ${s.on ? "" : "off"}" data-i="${i}">
      <div class="slot-top"><kbd>${i + 1}</kbd><b>Slot ${i + 1}</b><i class="switch ${s.on ? "on" : ""}" data-p="on"></i></div>
      <div class="body">
        <div class="row"><span class="lbl">Units</span><span class="stepper" data-p="count"></span></div>
        <div class="row"><span class="lbl">Priority</span><span class="stepper" data-p="prio"></span></div>
        <div class="row"><span class="lbl">Upgrade</span><i class="switch ${s.up ? "on" : ""}" data-p="up"></i></div>
        <div class="row"><span class="lbl">Until</span><select data-p="limit">${options(lim, s.limit)}</select></div>
        <div class="row" title="Placed only on the green hill spots the game shows while it's held"><span class="lbl">Hill unit</span><i class="switch ${s.hill ? "on" : ""}" data-p="hill"></i></div>
        <div class="row" title="Placed from the outside of the map inward (the opposite of the Grid pattern: edges and corners first). With Hill also on: the hill spots, from the outside in"><span class="lbl">Farm unit</span><i class="switch ${s.farm ? "on" : ""}" data-p="farm"></i></div>
      </div>
    </div>`).join("");
  $$(".slot").forEach((card) => {
    const i = +card.dataset.i, s = S.cfg.slots[i];
    const put = (prop, v) => { s[prop] = v; send("slot", { i: i + 1, prop, value: v }); };
    $$(".switch", card).forEach((sw) => sw.onclick = () => {
      const p = sw.dataset.p, v = s[p] ? 0 : 1;
      sw.classList.toggle("on", !!v); put(p, v);
      if (p === "on") card.classList.toggle("off", !v);
      if (p === "hill" || p === "farm") { builderSlots(); renderBuild(); }
    });
    stepper($('[data-p="count"]', card), s.count, 1, S.maxCount || 6, (v) => put("count", v));
    stepper($('[data-p="prio"]', card), s.prio, 1, 6, (v) => put("prio", v));
    $('select[data-p="limit"]', card).onchange = (e) => put("limit", +e.target.value);
  });
  builderSlots();
  seg($("#segPattern"), S.patterns, Math.max(0, S.patterns.indexOf(S.cfg.pattern)), (i) => { setVal("pattern", S.patterns[i]); renderGridEd(); });
  const PATTERN_TIPS = { Spiral: "Squares outward from the middle", Circle: "Rings around the middle", Grid: "A grid, nearest the middle first",
    Random: "Random spots around the middle", Line: "Rows, left to right: the middle row first, down to the bottom, then the rows above the middle. Farm units: from the top row down" };
  $$("#segPattern button").forEach((b) => b.title = PATTERN_TIPS[b.textContent] || "");
  seg($("#segRetries"), ["Few", "Normal", "Many", "Max"], S.cfg.retries - 1, (i) => setVal("retries", i + 1));
}

const EL_COLORS = { Fire: "#ff9a1f", Aqua: "#1aa7fb", Storm: "#b9e6fe", Air: "#7dfc9a", Rose: "#ffade3", Dark: "#8f8fd6", Light: "#f9f2a0" };
const EL_ICONS = { Fire: "flame", Aqua: "droplet", Storm: "snowflake", Air: "wind", Rose: "flower", Dark: "moon", Light: "sun" };
const elIcon = (el) => EL_ICONS[el]
  ? `<img class="eimg" src="img/elements/${el}.png" alt="${el}" draggable="false">`
  : `<span class="eico" style="--ec:#aaa">${icon("sparkles")}</span>`;
function renderTeams() {
  const T = S.teams && S.teams.list && S.teams.list.length ? S.teams : { list: [{ name: "Team 1", element: "", game: 1 }], active: 1, def: 1 };
  const els = S.elements || Object.keys(EL_COLORS);
  const act = +T.active || 1, cur = T.list[act - 1] || T.list[0];
  const tabs = T.list.map((t, i) => `<button class="tteam ${i + 1 === act ? "on" : ""}" data-t="${i + 1}" title="${t.element ? esc(t.element) + " team" : "No element picked"}">`
      + (t.element ? elIcon(t.element) : "") + esc(t.name)
      + (i + 1 === +T.def ? `<span class="tdef">${icon("star")}</span>` : "")
      + (i ? `<span class="tdel" data-del="${i + 1}" title="Remove ${esc(t.name)}">${icon("x")}</span>` : "") + "</button>").join("")
    + (T.list.length < 8 ? `<button class="tteam add" data-t="add" aria-label="Add a team" title="Add a team">${icon("plus")}</button>` : "");
  $$(".teamtabs").forEach((el) => {
    el.innerHTML = tabs;
    el.onclick = (e) => {
      const d = e.target.closest("[data-del]"); if (d) return send("teamDel", { i: +d.dataset.del });
      const b = e.target.closest("[data-t]"); if (!b) return;
      if (b.dataset.t === "add") send("teamAdd"); else if (+b.dataset.t !== act) send("team", { i: +b.dataset.t });
    };
  });
  const games = Array.from({ length: 10 }, (_, i) => "Game team " + (i + 1));
  $$(".teamrow").forEach((row) => {
  row.innerHTML = `
    <input type="text" class="tname" maxlength="20" value="${esc(cur.name)}" title="The team's name" aria-label="Team name">
    <span class="lbl">Element</span>${cur.element ? elIcon(cur.element) : ""}<select data-k="element">${options(["None", ...els], cur.element ? els.indexOf(cur.element) + 1 : 0)}</select>
    <span class="lbl" title="Its row in Units &gt; Teams in the game">Loads</span><select data-k="game">${options(games, (+cur.game || 1) - 1)}</select>
    <button class="btn sm ${act === +T.def ? "acc" : ""}" data-k="default" title="Used when a room boosts none of your teams' elements">${icon("star")}${act === +T.def ? "Default" : "Make default"}</button>
    ${act > 1 ? `<button class="btn sm" data-k="del" title="Remove this team">${icon("trash-2")}</button>` : ""}`;
  $$("select", row).forEach((sel) => sel.onchange = () => {
    const k = sel.dataset.k, v = k === "element" ? (+sel.value ? els[+sel.value - 1] : "") : +sel.value + 1;
    send("teamSet", { i: act, key: k, value: v });
  });
  row.onclick = (e) => {
    const b = e.target.closest("button[data-k]"); if (!b) return;
    if (b.dataset.k === "default") send("teamSet", { i: act, key: "default", value: 1 });
    else if (b.dataset.k === "del") send("teamDel", { i: act });
  };
  const nm = $(".tname", row);
  const saveName = () => { const v = nm.value.trim(); if (v && v !== cur.name) send("teamSet", { i: act, key: "name", value: v }); else nm.value = cur.name; };
  nm.onchange = saveName;
  nm.onkeydown = (e) => { if (e.key === "Enter") nm.blur(); else if (e.key === "Escape") { nm.value = cur.name; nm.blur(); } };
  });
}

const EVERY = [0, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20, -1];
const everyName = (n) => n < 0 ? "turn on Auto" : n ? "again every " + n + (n == 1 ? " wave" : " waves") : "once";
const BUFF_OPTS = [[20, 0], [25, 0], [30, 0], [35, 0], [40, 0], [45, 0], [60, 0]];
const buffName = (o) => o[1] ? `Erwin method: 4 copies in pairs, 4 s apart (buff ${o[0]} s)` : `one copy every ${o[0]} s, in turn`;
const isMoveStep = (st) => st.kind !== "ability" && st.kind !== "buff";
const isPair = (st) => st.kind === "erwin" || st.kind === "wenda";
const pairGap = (st) => +st.gap || 4, pairSecs = (st) => +st.secs || 30;
const pairTimes = (st) => pairGap(st) === 4 && pairSecs(st) === 30 ? "" : `, 2nd after ${pairGap(st)} s, 3rd after ${pairSecs(st)} s`;
const sideIcon = (st) => icon(st.kind === "buff" ? "sparkles" : "zap");

const slotOf = (slot) => S && S.cfg.slots && S.cfg.slots[(+slot || 0) - 1];
const isHill = (slot) => { const s = slotOf(slot); return !!(s && +s.hill); };
const isFarm = (slot) => { const s = slotOf(slot); return !!(s && +s.farm); };
const stepHill = (st) => st.kind === "place" && (!!+st.hill || isHill(st.slot));
const stepFarm = (st) => st.kind === "place" && (!!+st.farm || isFarm(st.slot));
function builderSlots() {
  const sel = $("#bSlot");
  if (!sel || !S || !S.cfg.slots) return;
  const cur = sel.value ? +sel.value : 0;
  sel.innerHTML = options([1, 2, 3, 4, 5, 6].map((n) => "Slot " + n + (isHill(n) ? " · Hill" : "") + (isFarm(n) ? " · Farm" : "")), cur);
}

const PRIOS = ["First", "Last", "Strongest", "Weakest", "Closest", "Farthest", "Flying", "Wall Breakers", "Bombers", "Spitters", "Shields"];
const prioChoices = () => isNightmare() ? [1, 3, 4, 5, 8, 9, 10, 11, 2, 6, 7] : [1, 2, 3, 4, 5, 6, 7];
const prioName = (n) => PRIOS[(+n || 1) - 1] || "First";
function stepText(st) {
  if (st.kind === "prio") return `Set slot ${st.slot}'s targeting to ${prioName(st.prio)}, ` + (+st.units ? `unit ${st.units} only` : "all units");
  if (st.kind === "auto" && +st.manual) return `Press E for slot ${st.slot}'s ability ${+st.count || 1} time${+st.count == 1 ? "" : "s"} (Manual), ` + (+st.units ? `unit ${st.units} only` : "all units");
  if (st.kind === "auto") return `Turn on slot ${st.slot}'s ability (Auto), ` + (+st.units ? `unit ${st.units} only` : "all units");
  if (st.kind === "wait") return `Wait ${st.count} second${st.count == 1 ? "" : "s"}`;
  if (st.kind === "hordes") return `Press ${+st.count === 3 ? "Yes" : "Ask"} next to Auto Hordes (Nightmare)`;
  if (st.kind === "walls") return "Walls on your Wall spots: " + (+st.rep ? `again every ${st.count} s until VICTORY / DEFEAT` : "once") + " (Nightmare)";
  if (st.kind === "charm") return `Charm ${st.slot}: ` + (+st.rep ? `click every ${st.count} s until VICTORY / DEFEAT` : "click once") + " (Nightmare)";
  if (st.kind === "yen") return `Wait until you have ${(+st.amount).toLocaleString("en-US")} yen`;
  if (isPair(st)) return `${st.kind === "wenda" ? "Wenda" : "Erwin"} buff: slot ${st.slot}, 4 copies as in the video` + pairTimes(st) + (st.up == -2 ? ", auto upgrade (the game's)" : st.up ? `, upgrade each ${st.up < 0 ? "to max" : st.up + (st.up == 1 ? " time" : " times")}` : "");
  if (st.kind === "buff") return `Buff rotation: slot ${st.slot}, ` + (+st.pairs ? `Erwin pairs (4 s apart, buff ${st.secs} s)` : `one copy every ${st.secs} s`);
  if (st.kind === "ability")
    return `Wave ${st.wave}: slot ${st.slot}'s ability, ${+st.units ? st.units + (st.units == 1 ? " unit" : " units") : "all units"}`
      + (+st.every < 0 ? ", switched to Auto from then" : +st.every ? `, again every ${st.every} wave${st.every == 1 ? "" : "s"}` : ", once");
  const up = st.up == -2 ? "auto upgrade (the game's)" : st.up < 0 ? "to max" : st.up + (st.up == 1 ? " time" : " times");
  if (st.kind === "place") return `Place slot ${st.slot} ×${st.count}` + (stepHill(st) ? (stepFarm(st) ? " on a hill, outside in" : " on a hill") : stepFarm(st) ? (S.cfg.pattern === "Line" ? " on the farm spots (top row down)" : " on the farm spots (outside in)") : "") + (+st.near ? ` near slot ${st.near}'s unit ${+st.nearUnit || 1}` : "") + (st.up == 0 ? "" : st.up == -2 ? `, ${up}` : `, upgrade each ${up}`);
  const n = +st.units || 0;
  if (st.up == -2) return (n ? `Upgrade ${n} unit${n == 1 ? "" : "s"} of slot ${st.slot}` : `Upgrade slot ${st.slot}`) + `: ${up}`;
  return n ? `Upgrade ${n} unit${n == 1 ? "" : "s"} of slot ${st.slot} ${up}` : `Upgrade slot ${st.slot} ${up}`;
}

function renderBuild() {
  const list = S.cfg.build;
  const T = S.teams, team = T && T.list.length > 1 ? T.list[(+T.active || 1) - 1] : null;
  $("#stepTitle").textContent = "Steps" + (team ? " · " + team.name : "");
  unitsLockState();
  const el = $("#steps");
  const tip = (st) => st.kind === "ability" ? "Fires at its wave, doesn't wait for the steps above"
    : st.kind === "buff" ? "From the slot's first copy down, doesn't wait for the steps above"
    : isPair(st) ? `Places the 4 ${st.kind === "wenda" ? "Wendas" : "Erwins"} in its turn, then keeps the 100% buff going all round` : "";
  el.innerHTML = list.length ? list.map((st, i) => `
    <div class="item drag ${isMoveStep(st) && !isPair(st) ? "" : "abil"}" data-i="${i}" title="${esc(stepText(st) + (tip(st) ? ". " + tip(st) : ""))}"><span class="grip">${icon("grip-vertical")}</span><span class="num">${isPair(st) ? icon("sparkles") : isMoveStep(st) ? i + 1 : sideIcon(st)}</span><span class="txt">${esc(stepText(st))}</span>
      <span class="acts"><button class="del" data-a="del" aria-label="Remove">${icon("x")}</button></span>
    </div>`).join("")
    : '<div class="empty">No steps yet. Add the first one below, like "Place slot 1 ×2, upgrade each 2 times".</div>';
  if (list.some(isMoveStep) && !list.some((st) => isMoveStep(st) && st.up)) el.innerHTML += '<div class="empty warn">Nothing gets upgraded with these steps. To upgrade units you already placed, add an <b>Upgrade</b> step.</div>';
  el.onclick = (e) => {
    const b = e.target.closest("button[data-a]"); if (!b) return;
    list.splice(+b.closest(".item").dataset.i, 1);
    send("build", { steps: list }); renderBuild();
  };
  sortable(el, (from, to) => { list.splice(to, 0, list.splice(from, 1)[0]); send("build", { steps: list }); renderBuild(); });
}

let bKind = 0;
function builderKinds() {
  const ids = [0, 1, 2, 6, 7], names = ["Place", "Upgrade", "Ability", "Wait", "Prio"];
  if (isNightmare()) { ids.push(8, 9, 10); names.push("Hordes", "Charm", "Walls"); }
  if (!ids.includes(bKind)) bKind = 0;
  seg($("#bKind"), names, Math.max(0, ids.indexOf(bKind)), (i) => { bKind = ids[i]; builderState(); });
  builderState();
}
function initBuilder() {
  builderKinds();
  $("#bSlot").innerHTML = options([1, 2, 3, 4, 5, 6].map((n) => "Slot " + n), 0);
  builderSlots();
  $("#bCount").innerHTML = options(Array.from({ length: S.maxCount || 6 }, (_, i) => String(i + 1)), 0);
  builderState();
  $("#bNear").innerHTML = options(["Not near", ...[1, 2, 3, 4, 5, 6].map((n) => "Near slot " + n)], 0);
  $("#bNearUnit").innerHTML = options(Array.from({ length: 6 }, (_, i) => "unit " + (i + 1)), 0);
  $("#bNear").onchange = () => builderState();
  $("#bHill").onclick = () => $("#bHill").classList.toggle("on");
  $("#bFarm").onclick = () => $("#bFarm").classList.toggle("on");
  $("#bManual").onclick = () => { $("#bManual").classList.toggle("on"); builderState(); };
  $("#bRepeat").onclick = () => { $("#bRepeat").classList.toggle("on"); builderState(); };
  const add = (st) => {
    S.cfg.build.push(st);
    send("build", { steps: S.cfg.build }); renderBuild();
    if (isMoveStep(st)) buildOn();
    const el = $("#steps"); el.scrollTop = el.scrollHeight;
  };
  $("#bAdd").onclick = () => {
    if (bKind === 7) {
      const p = +$("#bUp").value;
      add({ kind: "prio", slot: +$("#bSlot").value + 1, count: p, prio: p, up: 0, units: +$("#bCount").value });
      return;
    }
    if (bKind === 8) {
      add({ kind: "hordes", slot: 1, count: $("#bHordes").value === "3" ? 3 : 2, up: 0, units: 0 });
      return;
    }
    if (bKind === 9) {
      const rep = $("#bRepeat").classList.contains("on") ? 1 : 0, secs = Math.round(+$("#bCharmSecs").value || 0);
      if (rep && secs < 1) return toast("Type how many seconds between clicks", "bad");
      add({ kind: "charm", slot: +$("#bCharm").value || 1, count: rep ? Math.min(3600, secs) : 30, up: 0, units: 0, rep });
      return;
    }
    if (bKind === 10) {
      if (!nmSpotsGet().Wall.length) return toast("Pick some Wall spots first: Custom > Nightmare > My defense spots", "bad");
      const rep = $("#bRepeat").classList.contains("on") ? 1 : 0, secs = Math.round(+$("#bCharmSecs").value || 0);
      if (rep && secs < 1) return toast("Type how many seconds between tries", "bad");
      add({ kind: "walls", slot: 1, count: rep ? Math.min(3600, secs) : 30, up: 0, units: 0, rep });
      return;
    }
    if (bKind === 6) {
      const secs = Math.round(+$("#bWait").value || 0);
      if (secs < 1) return toast("Type how many seconds to wait", "bad");
      add({ kind: "wait", slot: 1, count: Math.min(3600, secs), up: 0, units: 0 });
      return;
    }
    if (bKind === 2) {
      if ($("#bManual").classList.contains("on")) {
        const n = Math.round(+$("#bClicks").value || 0);
        if (n < 1) return toast("Type how many times to click", "bad");
        add({ kind: "auto", slot: +$("#bSlot").value + 1, count: Math.min(999, n), up: 0, units: +$("#bCount").value, manual: 1 });
        return;
      }
      add({ kind: "auto", slot: +$("#bSlot").value + 1, count: 1, up: 0, units: +$("#bCount").value });
      return;
    }
    if (bKind === 5) {
      const y = Math.round(+$("#bYen").value || 0);
      if (y < 1) return toast("Type how much yen to wait for", "bad");
      add({ kind: "yen", slot: 1, count: 1, up: 0, amount: Math.min(999999, y) });
      return;
    }
    if (bKind >= 3) {
      const gap = Math.max(1, Math.min(30, Math.round(+$("#bGap").value || 4))), secs = Math.max(10, Math.min(120, Math.round(+$("#bSecs").value || 30)));
      add({ kind: bKind === 4 ? "wenda" : "erwin", slot: +$("#bSlot").value + 1, count: 4, up: S.upValues[+$("#bUp").value] || 0, secs, gap });
      return;
    }
    if (bKind === 2) {
      const w = Math.max(1, Math.min(999, Math.round(+$("#bWave").value || 0)));
      if (!$("#bWave").value) return toast("Pick the wave", "bad");
      add({ kind: "ability", slot: +$("#bSlot").value + 1, count: 1, up: 0, units: +$("#bCount").value, wave: w, every: EVERY[+$("#bUp").value] });
      return;
    }
    const up = S.upValues[+$("#bUp").value];
    if (bKind === 1 && up === 0) return toast("Pick how many times to upgrade", "bad");
    const st = bKind ? { kind: "upgrade", slot: +$("#bSlot").value + 1, count: 1, up, units: +$("#bCount").value }
      : { kind: "place", slot: +$("#bSlot").value + 1, count: +$("#bCount").value + 1, up, units: 0, hill: $("#bHill").classList.contains("on") ? 1 : 0, farm: $("#bFarm").classList.contains("on") ? 1 : 0, near: +$("#bNear").value, nearUnit: +$("#bNearUnit").value + 1 };
    const before = S.cfg.build.findIndex((o) => o.kind === "place" && o.slot === st.slot);
    if (st.kind === "place" && before >= 0 && !st.near) {
      const upTxt = up == -2 ? "with the game's Auto" : up < 0 ? "to max" : up ? up + (up == 1 ? " time" : " times") : "";
      return modal(`Slot ${st.slot} is already placed`,
        `<p class="muted">Step ${before + 1} already places slot ${st.slot}. A Place step always puts down <b>new</b> units, so this adds ${st.count} more.` +
        (upTxt ? ` Did you mean to upgrade the ones you placed?</p>` : `</p>`),
        upTxt ? "Upgrade them " + upTxt : "Place more", () => add(upTxt ? { kind: "upgrade", slot: st.slot, count: 1, up } : st),
        upTxt ? "Place " + st.count + " more" : "Cancel", upTxt ? () => add(st) : null);
    }
    add(st);
  };
}
function builderState() {
  $("#bX").style.display = bKind ? "none" : "";
  $$(".place-only").forEach((e) => e.style.display = bKind === 0 ? "" : "none");
  $$(".auto-only").forEach((e) => e.style.display = bKind === 2 ? "" : "none");
  $$(".near-only").forEach((e) => e.style.display = bKind === 0 && +$("#bNear").value ? "" : "none");
  $$(".manual-only").forEach((e) => e.style.display = bKind === 2 && $("#bManual").classList.contains("on") ? "" : "none");
  $$(".abil-only").forEach((e) => e.style.display = "none");
  $$(".wait-only").forEach((e) => e.style.display = bKind === 6 ? "" : "none");
  $$(".hordes-only").forEach((e) => e.style.display = bKind === 8 ? "" : "none");
  $$(".charm-only").forEach((e) => e.style.display = bKind === 9 ? "" : "none");
  $$(".walls-only").forEach((e) => e.style.display = bKind === 10 ? "" : "none");
  const rpt = bKind === 9 || bKind === 10;
  $("#bRepeat").style.display = rpt ? "" : "none";
  $$(".charm-rep").forEach((e) => e.style.display = rpt && $("#bRepeat").classList.contains("on") ? "" : "none");
  $("#bRepeat").title = bKind === 10 ? "Repeat: the Walls go on your Wall spots now and again every N seconds until VICTORY or DEFEAT is detected (broken ones get a new Wall; a spot with a Wall still on it is skipped). The build order doesn't wait here. Off: once, in its turn"
    : "Repeat: the charm is clicked now and again every N seconds until VICTORY or DEFEAT is detected. The build order doesn't wait here: it goes on with the next steps while the charm keeps being clicked. Off: clicked once, in its turn";
  if (bKind === 10) { const n = nmSpotsGet().Wall.length; $("#bWallsInfo").textContent = n ? `on your ${n} Wall spot${n === 1 ? "" : "s"}` : "no Wall spots yet (Custom > Nightmare > My defense spots)"; }
  $$(".yen-only").forEach((e) => e.style.display = bKind === 5 ? "" : "none");
  $$(".pair-only").forEach((e) => e.style.display = bKind === 3 || bKind === 4 ? "" : "none");
  const prio = bKind === 7;
  $("#bCount").style.display = bKind >= 3 && !prio ? "none" : "";
  $("#bSlot").style.display = bKind >= 5 && !prio ? "none" : "";
  $("#bUp").style.display = (bKind >= 5 || bKind === 2) && !prio ? "none" : "";
  const max = S.maxCount || 6;
  $("#bUp").innerHTML = prio ? prioChoices().map((n, i) => `<option value="${n}" ${i ? "" : "selected"}>Target: ${esc(PRIOS[n - 1])}</option>`).join("") : bKind >= 3 ? options(S.upNames, Math.max(0, S.upValues.indexOf(-1)))
    : bKind === 2 ? options(EVERY.map(everyName), 0) : options(S.upNames, 0);
  $("#bUp").title = prio ? "What the unit attacks first: the light blue button in its menu (First, Last, Strongest, Weakest, Closest, Farthest, Flying" + (isNightmare() ? "; in Nightmare also Wall Breakers, Bombers, Spitters, Shields)" : ")") : bKind === 4 ? "Wenda buff: the same as Erwin's (players' guides): places 2, switches the 1st one's Auto on, places the 3rd, the 2nd's Auto 4 s after the 1st, places the 4th; then the 3rd's Auto when the 1st buff runs out (30 s), the 4th's 4 s later. From then the game's Auto keeps the 100% buff going. Put all 4 in each other's range (Spots). Each one gets upgraded like this: if the buff drops off after a while, its SPA is off: pick the upgrades that put it where it holds (Fatcobo tested Erwin at 16.1, Wenda at 15 to 15.5; watch the SPA in its menu)"
    : bKind === 3 ? "Erwin buff (Commander), as in the video: places 2, switches the 1st one's Auto on, places the 3rd, the 2nd's Auto 4 s after the 1st, places the 4th; then the 3rd's Auto when the 1st buff runs out (30 s), the 4th's 4 s later. From then the game's Auto keeps the 100% buff going. Put all 4 in each other's range (Spots). Each one gets upgraded like this: if the buff drops off after a while, its SPA is off: pick the upgrades that put it where it holds (Fatcobo tested Erwin at 16.1, Wenda at 15 to 15.5; watch the SPA in its menu)" : "";
  $("#bCount").innerHTML = bKind === 2 || prio
    ? options(["all units", ...Array.from({ length: max }, (_, i) => "unit " + (i + 1) + (i ? "" : " (first placed)"))], 0)
    : bKind
    ? options(["all units", ...Array.from({ length: max }, (_, i) => (i + 1) + (i ? " units" : " unit"))], 0)
    : options(Array.from({ length: max }, (_, i) => String(i + 1)), 0);
  $("#bCount").title = prio ? "Which of that slot's units gets this targeting: all of them, or only that one (counted in the order they were placed)" : bKind === 2 ? "Which of that slot's units gets its ability switched to Auto: all of them, or only that one (counted in the order they were placed)" : bKind ? "How many of that slot's units: all, or only the first ones placed" : "How many to place";
}
function bigEditor(on) {
  document.body.classList.toggle("build-full", on);
  $("#bBig").innerHTML = on ? icon("check") + "Done" : icon("maximize") + "Bigger editor";
}
$("#bBig").onclick = () => bigEditor(!document.body.classList.contains("build-full"));

function renderSpotsPage() {
  $("#spotMap").innerHTML = S.maps.map((m) => `<option ${m === spotMap ? "selected" : ""}>${esc(m)}</option>`).join("");
  $("#spotMap").onchange = (e) => { spotMap = e.target.value; send("spots", { map: spotMap }); };
}

const MODES = ["Nightmare"];
const isLegend = () => S.cfg.mode === "Legend";
const isRaid = () => S.cfg.mode === "Raid";
const isPortal = () => S.cfg.mode === "Portal";
const isMisty = () => S.cfg.mode === "Misty Village";
const isNightmare = () => S.cfg.mode === "Nightmare";
const isIC = () => S.cfg.mode === "Infinity Castle";
const isFool = () => S.cfg.mode === "Fool's Hunt";
const modeLabel = (m) => m === "Fool's Hunt" ? "Summer Hunt" : m === "Portal" ? "Portals" : m;
const PORTAL_NAMES = ["Sky Portal", "Sky God's Portal", "Shibuya Portal"];
const portalWhat = () => (S.cfg.portalName || "any portal") + ((+S.cfg.portalTier || 1) > 1 ? " T" + S.cfg.portalTier + "+" : "");
function portalSteps() {
  const name = S.cfg.portalName ? `'${S.cfg.portalName}'` : "nothing (all portals)", t = +S.cfg.portalTier || 1;
  const pick = ["Portals tab", "search " + name, t > 1 ? `first T${t}+ card` : "first card"];
  const first = ["Lobby: green Items square", "Items", ...pick, "Use", "Open (Friends Only)", "Start", "load map + play"];
  const next = ["Pick Next Portal", ...pick, "Select", "load map + play", "repeat"];
  let n = 0;
  const li = (s) => `<li><b>${++n}</b>${esc(s)}</li>`;
  return first.map(li).join("") + `<li class="sep">After each round:</li>` + next.map(li).join("");
}
function mistySteps() {
  const first = ["Lobby: Play", "Misty Village square", "hold D 3 s, then S 1 s", +S.cfg.mistySkipNight ? "Day Stages (Open day and night)" : "Night Stages (Day Stages when night stages are closed)",
    "Select", "Play Here (if asked)", "Open (Friends Only)", "Start", "load map + play"];
  const next = +S.cfg.mistyWaitNext ? ["wait for the next map to load", "play", "repeat"]
    : +S.cfg.mistyLobby ? ["Return to lobby", "back to step 1"] : ["Replay", "load map + play", "repeat"];
  let n = 0;
  const li = (s) => `<li><b>${++n}</b>${esc(s)}</li>`;
  return first.map(li).join("") + `<li class="sep">After each round:</li>` + next.map(li).join("");
}
function nightmareSteps() {
  const surv = !!+S.cfg.nightmareKind, ask = !!+S.cfg.nmAskStart;
  const play = (s) => ask ? ["start vote gone: No (Auto Hordes)", s] : [s];
  const first = surv ? ["Lobby: Play", "Survival Mode", "Host Lobby", "Start", ...play("play the round")]
    : ["Lobby: Play", "Stadium Fight", "Climb Floor (the next floor)", "Start", ...play("load map + play")];
  const next = surv ? ["click the popups away", "Replay (Victory or Defeat)", ...play("load map + play"), "repeat"] : ["click the popups away", "Next Floor", ...play("load map + play"), "repeat"];
  let n = 0;
  const li = (s) => `<li><b>${++n}</b>${esc(s)}</li>`;
  return first.map(li).join("") + (next.length ? `<li class="sep">After each round:</li>` + next.map(li).join("") : "");
}
function renderMode() {
  const cur = Math.max(0, MODES.indexOf(S.cfg.mode || "Dungeon"));
  const pick = (i) => {
    modeMenu(false);
    setVal("mode", MODES[i]);
    renderMode(); renderBuild(); renderCfg(); builderKinds(); if (run) setRun(run);
  };
  seg($("#segModeHome"), MODES.map(modeLabel), cur, pick);
  $("#modeCur").textContent = modeLabel(MODES[cur]);
  const mb = $("#segModeHome");
  if (!mb.dataset.wheel) {
    mb.dataset.wheel = "1";
    mb.addEventListener("wheel", (e) => {
      if (mb.scrollWidth <= mb.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      mb.scrollLeft += e.deltaY;
    }, { passive: false });
  }
  requestAnimationFrame(() => {
    const on = $("button.on", mb);
    if (on && (on.offsetLeft < mb.scrollLeft || on.offsetLeft + on.offsetWidth > mb.scrollLeft + mb.clientWidth))
      mb.scrollLeft = on.offsetLeft - (mb.clientWidth - on.offsetWidth) / 2;
  });
  $("#modeSub").classList.toggle("open", isIC());
  $("#foolSub").classList.toggle("open", isFool());
  document.body.classList.toggle("fool-mode", isFool());
  $("#legendSub").classList.toggle("open", isLegend());
  $("#raidSub").classList.toggle("open", isRaid());
  $("#autoChallenge").classList.toggle("dim", isFool());
  $("#portalSub").classList.toggle("open", isPortal());
  const pn = $("#portalName");
  $("#portalNames").innerHTML = PORTAL_NAMES.map((n) => `<option value="${esc(n)}"></option>`).join("");
  pn.value = S.cfg.portalName ?? "Sky Portal";
  pn.onchange = () => { setVal("portalName", pn.value.trim().slice(0, 40)); $("#portalSteps").innerHTML = portalSteps(); if (run) setRun(run); };
  stepper($("#portalTier"), Math.max(1, +S.cfg.portalTier || 1), 1, 15, (v) => { setVal("portalTier", v); $("#portalSteps").innerHTML = portalSteps(); if (run) setRun(run); });
  $("#portalSteps").innerHTML = portalSteps();
  $("#mistySub").classList.toggle("open", isMisty());
  seg($("#segMistyEnd"), ["Replay", "Return to lobby"], +S.cfg.mistyLobby ? 1 : 0, (i) => { setVal("mistyLobby", i); $("#mistySteps").innerHTML = mistySteps(); });
  $("#mistySteps").innerHTML = mistySteps();
  $("#nightmareSub").classList.toggle("open", isNightmare());
  document.body.classList.toggle("nightmare-mode", isNightmare());
  const nmSurv = () => document.body.classList.toggle("nm-survival", isNightmare() && !!+S.cfg.nightmareKind);
  nmSurv();
  seg($("#segNightmareKind"), ["Stadium Fight", "Survival Mode"], +S.cfg.nightmareKind ? 1 : 0, (i) => { setVal("nightmareKind", i); nmSurv(); $("#nightmareSteps").innerHTML = nightmareSteps(); if (run) setRun(run); });
  $("#nightmareSteps").innerHTML = nightmareSteps();
  const lw = $("#legendWorld"), worlds = S.legendWorlds || ["Magic Hills (Elf Invasion)"];
  lw.innerHTML = options(worlds, Math.max(0, worlds.indexOf(S.cfg.legendWorld || worlds[0])));
  lw.onchange = () => { setVal("legendWorld", worlds[+lw.value]); if (run) setRun(run); };
  const ls = $("#legendStage"), stages = [1, 2, 3, 4, 5, 6].map((n) => "Stage " + n);
  ls.innerHTML = options(stages, Math.min(5, Math.max(0, (+S.cfg.legendStage || 1) - 1)));
  ls.onchange = () => { setVal("legendStage", +ls.value + 1); if (run) setRun(run); };
  const rw = $("#raidWorld"), raidWorlds = S.raidWorlds || ["Sacred Planet"];
  rw.innerHTML = options(raidWorlds, Math.max(0, raidWorlds.indexOf(S.cfg.raidWorld || "Sacred Planet")));
  rw.onchange = () => { setVal("raidWorld", raidWorlds[+rw.value]); if (run) setRun(run); };
  const ra = $("#raidAct"), acts = [1, 2, 3, 4, 5].map((n) => "Raid " + n);
  ra.innerHTML = options(acts, Math.min(4, Math.max(0, (+S.cfg.raidAct || 1) - 1)));
  ra.onchange = () => { setVal("raidAct", +ra.value + 1); if (run) setRun(run); };
  seg($("#segRaidJoin"), ["Play Here", "Find Match"], +S.cfg.raidMatch ? 1 : 0, (i) => setVal("raidMatch", i));
  seg($("#segFoolJoin"), ["Play Here", "Find Match"], +S.cfg.foolMatch ? 1 : 0, (i) => {
    setVal("foolMatch", i);
  });
  seg($("#segIcDiff"), ["Normal", "Hard"], +S.cfg.icHard ? 1 : 0, (i) => setVal("icHard", i));
  stepper($("#icStop"), +S.cfg.icStopFloors || 0, 0, 500, (v) => setVal("icStopFloors", v));
}

const CFG_HAS = ["Dungeon", "Fool's Hunt", "Nightmare"];
const cfgAutoOn = () => S.cfg.cfgAuto === undefined || !!+S.cfg.cfgAuto;
let cfgView = null;
try { cfgView = localStorage.getItem("cfgView") || null; } catch (e) {}
function renderCfg() {
  if (!$("#segCfg") || !S) return;
  const auto = cfgAutoOn(), farm = S.cfg.mode || "Dungeon";
  const mode = (!auto && MODES.includes(cfgView)) ? cfgView : farm, i = Math.max(0, MODES.indexOf(mode));
  seg($("#segCfg"), MODES.map(modeLabel), i, (j) => {
    cfgView = MODES[j];
    try { localStorage.setItem("cfgView", cfgView); } catch (e) {}
    dropMenu("#cfgPick", false); renderCfg();
  });
  $("#cfgCur").textContent = modeLabel(MODES[i]);
  $("#cfgBtn").disabled = auto;
  $("#cfgPick").classList.toggle("auto", auto);
  if (auto) dropMenu("#cfgPick", false);
  $("#cfgBtn").title = auto ? "Follows the mode picked on the Dashboard. Switch it off in Settings to pick it here" : "";
  $("#cfgHint").textContent = auto ? "" : MODES[i] === farm ? "The mode you farm" : "Only shows its settings: you farm " + modeLabel(farm);
  const has = CFG_HAS.includes(MODES[i]);
  $$("#p-dungeon [data-cfg]").forEach((el) => el.classList.toggle("cfg-hide", el.dataset.cfg === "other" ? has : el.dataset.cfg !== MODES[i]));
  $("#cfgEmptyTitle").textContent = `${modeLabel(MODES[i])} has no settings on this page`;
}

function renderDungeon() {
  $("#route").innerHTML = S.cfg.route.map((key, i) => `
    <div class="route"><span class="num">${i + 1}</span><select data-i="${i}">${options(S.roomNames, Math.max(0, S.roomKeys.indexOf(key)))}</select></div>`).join("");
  $$("#route select").forEach((sel) => sel.onchange = () => {
    const i = +sel.dataset.i; S.cfg.route[i] = S.roomKeys[+sel.value];
    send("route", { i: i + 1, key: S.cfg.route[i] });
  });
  renderMode();
  renderCurses();
  renderShop();
  renderLookIgnore();
  foolSortInit();
  renderFoolCards();
  renderCfg();
  stepper($("#skipWorst"), S.cfg.skipWorst, 0, S.curses.length, (v) => { setVal("skipWorst", v); renderCurses(); });
  stepper($("#stopDefeats"), +S.cfg.stopDefeats || 1, 1, 99, (v) => setVal("stopDefeats", v));
  const names = ["Burst", "Armor", "Chaos", "Vamparism", "Frenzy", "Eruption", "Vitality"];
  const chips = names.map((n) => `<button class="chip ${S.cfg.denyShrine[n] ? "on" : ""}" data-n="${n}" data-tip="${esc(SHRINE_INFO[n])}">${icon("ban")}${n}</button>`);
  chips.push(`<button class="chip ${S.cfg.denyUnknownShrine ? "on" : ""}" data-k="denyUnknownShrine" data-tip="A shrine whose curse the macro couldn't read">${icon("ban")}Unknown</button>`);
  chips.push(`<button class="chip ${S.cfg.denyAllShrines ? "on" : ""}" data-k="denyAllShrines" data-tip="Turn down every shrine, whatever its curse">${icon("ban")}Every shrine</button>`);
  $("#shrines").innerHTML = chips.join("");
  $("#shrines").onclick = (e) => {
    const c = e.target.closest(".chip"); if (!c) return;
    if (c.dataset.n) { const v = S.cfg.denyShrine[c.dataset.n] ? 0 : 1; S.cfg.denyShrine[c.dataset.n] = v; c.classList.toggle("on", !!v); send("deny", { name: c.dataset.n, value: v }); }
    else { const k = c.dataset.k, v = +S.cfg[k] ? 0 : 1; c.classList.toggle("on", !!v); setVal(k, v); }
  };
}

const SHOP_INFO = {
  "Philosophers Stone": "Turns all current chests into rare chests (rare)", "Mask of Riches": "-50% placement and upgrade cost (rare)",
  "Golden Mushroom": "-30% placement and upgrade cost", "Golden Branch": "-15% placement and upgrade cost",
  "Genie Lamp": "+100% chest luck (rare)", "Golden Fishhook": "+40% chest luck", "Fish Hook": "+20% chest luck (Fishhook)",
  "Shimmering Moon Fragment": "+1 star remnant for each chest you open (rare)", "Celestial Blade": "+777% true damage (rare)",
  "Archmage's Hat": "+250% magic damage (rare)", "Aures Maul": "Physical damage boost", "Magic Tome": "+100% magic damage",
  "Solar Cleaver": "+100% physical crit chance (rare)", "Mage Coat": "+50% magic damage", "Reaper Scythe": "+75% boss damage",
  "Glacial Axe": "-30% enemy speed", "Ninja Belt": "-12% attack cooldown", "Elf Bow": "+50% range", "Bow": "+20% range",
  "Headsplitter": "+75% physical damage", "Ice Dagger": "-20% enemy speed", "Dagger": "+15% attack",
  "Stormbringer": "-50% attack cooldown (rare, 1000 coins)", "Nimble Cloak": "-7% attack cooldown",
  "Axe": "+50% physical crit chance", "Longbow": "+30% range", "Scimitar": "+75% attack", "Sword": "+30% attack", "Speedy Boots": "-20% attack cooldown",
};
const SHOP_MAGIC = ["Archmage's Hat", "Magic Tome", "Mage Coat"], SHOP_PHYSICAL = ["Aures Maul", "Solar Cleaver", "Headsplitter", "Axe"];
const DMG = ["Magic", "Physical", "Both"];
function renderShop() {
  const list = S.cfg.shopRank || [], off = S.cfg.shopOff || (S.cfg.shopOff = {}), dmg = S.cfg.dmgType || "Both";
  const minBox = $("#shopMin");
  if (document.activeElement !== minBox) minBox.value = Math.max(0, +S.cfg.shopMinCoins || 0);
  minBox.onchange = () => {
    const v = Math.max(0, Math.min(99999, Math.round(+minBox.value || 0)));
    minBox.value = v;
    if (v !== +S.cfg.shopMinCoins) setVal("shopMinCoins", v);
  };
  seg($("#segDmg"), DMG, Math.max(0, DMG.indexOf(dmg)), (i) => { S.cfg.dmgType = DMG[i]; send("set", { key: "dmgType", value: DMG[i] }); renderShop(); });
  const wrongType = (n) => (dmg === "Magic" && SHOP_PHYSICAL.includes(n)) || (dmg === "Physical" && SHOP_MAGIC.includes(n));
  const el = $("#shopList");
  el.innerHTML = list.map((n, i) => {
    const wrong = wrongType(n), on = !+off[n] && !wrong;
    return `<div class="item drag tall ${on ? "" : "dim"}" data-i="${i}"><span class="grip">${icon("grip-vertical")}</span><span class="num">${i + 1}</span>
      <span class="txt">${esc(n)}<small>${esc(wrong ? "Not your damage type" : SHOP_INFO[n] || "")}</small></span>
      <i class="switch ${on ? "on" : ""} ${wrong ? "locked" : ""}" data-n="${esc(n)}" role="switch" aria-checked="${on}" aria-label="Buy ${esc(n)}"></i></div>`;
  }).join("");
  el.onclick = (e) => {
    const sw = e.target.closest(".switch"); if (!sw || sw.classList.contains("locked")) return;
    const n = sw.dataset.n, v = +off[n] ? 0 : 1;
    off[n] = v; send("shopOff", { name: n, value: v }); renderShop();
  };
  sortable(el, (from, to) => { list.splice(to, 0, list.splice(from, 1)[0]); send("shopRank", { list }); renderShop(); });
}

const FOOL_DB = [
  ["shield1", "Enemy Shield I", "Enemy", 30, "+3 enemy shield"],
  ["shield2", "Enemy Shield II", "Enemy", 70, "+6 enemy shield, +25% secret drop rate"],
  ["shield3", "Enemy Shield III", "Enemy", 150, "Even more enemy shield, +50% secret drop rate", 1],
  ["regen1", "Enemy Regen I", "Enemy", 30, "+0.5% enemy regen"],
  ["regen2", "Enemy Regen II", "Enemy", 70, "More enemy regen, +25% secret drop rate"],
  ["regen3", "Enemy Regen III", "Enemy", 150, "Even more enemy regen, +50% secret drop rate", 1],
  ["health1", "Enemy Health I", "Enemy", 30, "+50% enemy health"],
  ["health2", "Enemy Health II", "Enemy", 70, "+80% enemy health, +25% secret drop rate"],
  ["health3", "Enemy Health III", "Enemy", 150, "+200% enemy health, +50% secret drop rate"],
  ["speed1", "Enemy Speed I", "Enemy", 30, "+25% enemy speed"],
  ["speed2", "Enemy Speed II", "Enemy", 70, "+50% enemy speed, +25% secret drop rate"],
  ["speed3", "Enemy Speed III", "Enemy", 150, "+100% enemy speed, +50% secret drop rate"],
  ["resistant1", "Resistant Enemies I", "Enemy", 30, "+50 enemy physical AND magic resist"],
  ["resistant2", "Resistant Enemies II", "Enemy", 70, "+100 enemy physical AND magic resist"],
  ["resistant3", "Resistant Enemies III", "Enemy", 150, "+200 enemy physical AND magic resist, +50% secret drop rate"],
  ["spellproof1", "Spellproof Enemies I", "Enemy", 30, "+75 enemy magic resist"],
  ["plated1", "Plated Enemies I", "Enemy", 30, "+75 enemy physical resist"],
  ["plated2", "Plated Enemies II", "Enemy", 70, "+150 enemy physical resist"],
  ["explosive1", "Explosive Deaths I", "Enemy", 30, "Enemies explode when they die (+6 range)"],
  ["explosive2", "Explosive Deaths II", "Enemy", 70, "Enemies explode when they die (+12 range), +25% secret drop rate"],
  ["explosive3", "Explosive Deaths III", "Enemy", 150, "Enemies explode when they die (bigger range), +50% secret drop rate", 1],
  ["randomcurse1", "Random Curses I", "Enemy", 70, "Gain 2 random tier 1 curses, +25% secret drop rate"],
  ["randomcurse2", "Random Curses II", "Enemy", 150, "Gain 2 random tier 2 curses, +50% secret drop rate"],
  ["boss", "Boss Damage", "Enemy", 30, "Bosses get stronger", 1],
  ["yen1", "Yen I", "Buff", 0, "+3000 yen right away"],
  ["yen2", "Yen II", "Buff", 0, "+6000 yen right away"],
  ["attack1", "Attack I", "Buff", 0, "+12% attack for your units"],
  ["attack2", "Attack II", "Buff", 0, "+25% attack for your units"],
  ["attack3", "Attack III", "Buff", 0, "+40% attack for your units"],
  ["range1", "Range I", "Buff", 0, "+15% range for your units"],
  ["range2", "Range II", "Buff", 0, "+25% range for your units"],
  ["cooldown1", "Cooldown I", "Buff", 0, "-5% cooldown for your units"],
  ["cooldown2", "Cooldown II", "Buff", 0, "-10% cooldown for your units", 1],
  ["cooldown3", "Cooldown III", "Buff", 0, "-15% cooldown for your units"],
  ["activecd2", "Active Cooldown II", "Buff", 0, "-30% active ability cooldown"],
  ["doubleatk", "Double Attack, Half Range", "Buff", 0, "Doubles your attack, halves your range"],
  ["whiteout", "Whiteout", "Blizzard", 100, "+50% enemy health, -15% range"],
  ["permafrost", "Permafrost", "Blizzard", 50, "+3 enemy shield"],
  ["bonfire", "Bonfire", "Blizzard", 0, "+75% fire damage taken by enemies"],
  ["icebreaker", "Ice Breaker", "Blizzard", 0, "+50% boss damage"],
  ["hailstorm", "Hailstorm", "Blizzard", 50, "Not on a screenshot yet: values are a guess", 1],
  ["frostbite", "Frostbite", "Blizzard", 50, "Not on a screenshot yet: values are a guess", 1],
  ["dispel", "Dispel", "Magical", 0, "-110 enemy physical resist"],
  ["arcanestorm", "Arcane Storm", "Magical", 100, "+50% enemy health, +150 enemy physical resist"],
  ["arcaneward", "Arcane Ward", "Magical", 50, "+75 enemy physical resist"],
  ["leyline", "Leyline", "Magical", 0, "-15% cooldown for your units"],
  ["manasurge", "Mana Surge", "Magical", 0, "+40% magic damage taken by enemies"],
  ["manashield", "Mana Shield", "Magical", 50, "+3 enemy shield"],
  ["tidalsurge", "Tidal Surge", "Flooded", 50, "+50% burst enemy speed"],
  ["risingtide", "Rising Tide", "Flooded", 50, "+50% enemy health"],
  ["salvage", "Salvage", "Flooded", 0, "+6000 yen"],
  ["lowtide", "Low Tide", "Flooded", 0, "-25% enemy speed"],
  ["tsunami", "Tsunami", "Flooded", 100, "+50% enemy speed, +50% enemy health"],
  ["sandarmor", "Sand Armor", "Sandstorm", 50, "+3 enemy shield"],
  ["sandblast", "Sandblast", "Sandstorm", 0, "+40% physical damage taken by enemies"],
  ["buriedtreasure", "Buried Treasure", "Sandstorm", 0, "+6000 yen"],
  ["clearskies", "Clear Skies", "Sandstorm", 0, "-55 enemy magic resist"],
  ["dustdevil", "Dust Devil", "Sandstorm", 50, "+40 enemy magic resist"],
  ["haboob", "Haboob", "Sandstorm", 100, "+50% enemy health, +75 enemy physical resist"],
  ["rainbarrel", "Rain Barrel", "Rainy", 0, "+6000 yen"],
  ["washout", "Washout", "Rainy", 50, "+50% enemy health"],
  ["flashflood", "Flash Flood", "Rainy", 50, "+25% enemy speed"],
  ["mud", "Mud", "Rainy", 0, "-25% enemy speed"],
  ["torrent", "Torrent", "Rainy", 100, "+50% enemy speed, +50% enemy health"],
  ["gale", "Gale", "Windy", 50, "+15% enemy flying chance"],
  ["updraft", "Updraft", "Windy", 50, "+25% flyers soaring"],
  ["grounded", "Grounded", "Windy", 0, "-20% enemy flying chance"],
  ["cyclone", "Cyclone", "Windy", 100, "+30% enemy flying chance, +25% enemy speed"],
  ["crosswind", "Crosswind", "Windy", 50, "+15% cooldown for your units"],
  ["phoenix", "Phoenix", "Inferno", 100, "+50% enemy health, +25% enemy speed"],
  ["cinders", "Cinders", "Inferno", 0, "+50% boss damage"],
  ["firebreak", "Firebreak", "Inferno", 0, "-30% enemy speed"],
  ["heatwave", "Heatwave", "Inferno", 50, "+25% enemy speed"],
  ["scorch", "Scorch", "Inferno", 50, "+15% cooldown for your units"],
  ["thunderhead", "Thunderhead", "Stormy", 50, "-15% range for your units"],
  ["squall", "Squall", "Stormy", 50, "+25% enemy speed"],
  ["eyestorm", "Eye of the Storm", "Stormy", 0, "+25% range for your units"],
  ["supercell", "Supercell", "Stormy", 100, "+50% enemy health, -15% range"],
  ["conductor", "Conductor", "Stormy", 0, "+75% storm damage taken by enemies"],
  ["lightningrod", "Lightning Rod", "Stormy", 0, "-50% lightning strikes"],
  ["wishingstar", "Wishing Star", "Starfall", 0, "+100% star golem chance"],
  ["stardust", "Stardust", "Starfall", 0, "+6000 yen"],
  ["starforged", "Starforged", "Starfall", 50, "+50% secret drop rate, +50% enemy health"],
  ["doomsday", "Doomsday", "Starfall", 100, "+100% secret drop rate, +100% enemy health"],
  ["cosmicrays", "Cosmic Rays", "Starfall", 50, "+15% cooldown for your units"],
];
const FOOL_CATS = ["Enemy", "Buff", "Blizzard", "Flooded", "Inferno", "Magical", "Rainy", "Sandstorm", "Starfall", "Stormy", "Windy"];
const FOOL_CAT_NAMES = { Enemy: "Enemy cards", Buff: "Your buffs" };
const FOOL_INFO = Object.fromEntries(FOOL_DB.map(([k, n, c, p, e, g]) => [k, { name: n, cat: c, pearls: p, info: e, guess: !!g }]));
const foolBase = (k) => FOOL_INFO[k].name.replace(/\s+(I|II|III)$/, "");
const foolLvl = (k) => { const m = FOOL_INFO[k].name.match(/\s(I{1,3})$/); return m ? m[1].length : 0; };
const foolCmp = (a, b) => FOOL_CATS.indexOf(FOOL_INFO[a].cat) - FOOL_CATS.indexOf(FOOL_INFO[b].cat) || FOOL_INFO[b].pearls - FOOL_INFO[a].pearls
  || foolBase(a).localeCompare(foolBase(b)) || foolLvl(b) - foolLvl(a);
const FOOL_DEFAULT = FOOL_DB.map((r) => r[0]).sort(foolCmp);
function foolFix(list) {
  const out = [], legacy = { shield: ["shield3", "shield2", "shield1"], regen: ["regen3", "regen2", "regen1"], health: ["health3", "health2", "health1"], speed: ["speed3", "speed2", "speed1"],
    yen: ["yen2", "yen1"], range: ["range2", "range1"], cooldown: ["cooldown3", "cooldown2", "cooldown1"], attack: ["attack3", "attack2", "attack1"], slow: ["firebreak"],
    explosive: ["explosive3", "explosive2", "explosive1"], resistant: ["resistant3", "resistant2", "resistant1"], spellproof: ["spellproof1"], plated: ["plated2", "plated1"] };
  for (const k of list || []) for (const v of FOOL_INFO[k] ? [k] : legacy[k] || []) if (!out.includes(v)) out.push(v);
  for (const k of FOOL_DEFAULT) if (!out.includes(k)) out.push(k);
  return out;
}
let foolFilter = "All";
function foolSave(list) { S.cfg.foolCards = list; send("foolCards", { list }); renderFoolCards(); }
function renderFoolCards() {
  const el = $("#foolCards");
  if (!el) return;
  const list = (S.cfg.foolCards = foolFix(S.cfg.foolCards));
  const shown = list.map((k, i) => [k, i]).filter(([k]) => foolFilter === "All" || FOOL_INFO[k].cat === foolFilter);
  el.innerHTML = shown.map(([k, i]) => {
    const c = FOOL_INFO[k], pr = c.pearls ? `<span class="pearl" data-tip="SummerPearls this card gives">+${c.pearls}%</span>` : `<span class="pearl none" data-tip="No SummerPearls">0%</span>`;
    return `<div class="item drag tall" data-i="${i}"><span class="grip">${icon("grip-vertical")}</span><span class="num">${i + 1}</span>
      <span class="txt">${esc(c.name)}<small>${esc(c.info)}${c.guess ? " (guess)" : ""}</small></span>
      <span class="ctag cat-${c.cat}">${esc(FOOL_CAT_NAMES[c.cat] || c.cat)}</span>${pr}</div>`;
  }).join("");
  const bar = $("#foolFilter");
  if (bar && !bar._on) {
    bar._on = true;
    bar.innerHTML = ["All", ...FOOL_CATS].map((c) => `<button class="chip" data-c="${c}">${esc(FOOL_CAT_NAMES[c] || c)}</button>`).join("");
    bar.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; foolFilter = b.dataset.c; renderFoolCards(); });
  }
  if (bar) bar.querySelectorAll(".chip").forEach((b) => b.classList.toggle("on", b.dataset.c === foolFilter));
  const all = foolFilter === "All";
  el.classList.toggle("filtered", !all);
  if (all) sortable(el, (from, to) => { const l = S.cfg.foolCards; l.splice(to, 0, l.splice(from, 1)[0]); foolSave(l); });
  else el._onMove = () => renderFoolCards();
}
function foolSortInit() {
  const by = (id, fn) => { const b = $(id); if (b && !b._on) { b._on = true; b.addEventListener("click", fn); } };
  by("#foolSortCat", () => { foolFilter = "All"; foolSave([...S.cfg.foolCards].sort(foolCmp)); });
  by("#foolSortPearls", () => { foolFilter = "All"; const cur = S.cfg.foolCards; foolSave([...cur].sort((a, b) => FOOL_INFO[b].pearls - FOOL_INFO[a].pearls || cur.indexOf(a) - cur.indexOf(b))); });
  by("#foolSortReset", () => { foolFilter = "All"; foolSave([...FOOL_DEFAULT]); });
}

const SHRINE_INFO = {
  Burst: "Enemies get +100% chance to spawn with the Burst trait. Lasts the rest of the dungeon.",
  Armor: "Enemies get +100% chance to spawn with the Armor trait. Lasts the rest of the dungeon.",
  Chaos: "All curses are random. Lasts the rest of the dungeon.",
  Vamparism: "Enemies regenerate 3% health. Lasts the rest of the dungeon.",
  Frenzy: "Enemies move 50% faster. Lasts the rest of the dungeon.",
  Eruption: "Enemies explode further when they die (+24 range). Lasts the rest of the dungeon.",
  Vitality: "Enemies get +200% health. Lasts the rest of the dungeon.",
};
const CURSE_INFO = {
  Flying: "+20% chance of Flying enemies (Curse of Flight). Lasts the rest of the dungeon",
  Wind: "Enemies move 25% faster. Lasts the rest of the dungeon",
  Money: "Curse of Money (-10% hoard money) and Curse of Shopping (+10% shop prices). Lasts the rest of the dungeon",
  Health: "Enemies have +80% HP ([*] Vitality: +200%). Lasts the rest of the dungeon",
  Shielding: "Enemies get +3 shield. Lasts the rest of the dungeon",
  Regen: "Enemies regenerate 1% health. Lasts the rest of the dungeon",
  Exploding: "Enemies explode further when they die: +12 range ([*] Eruption: +24). Lasts the rest of the dungeon",
};

function renderCurses() {
  const rank = S.cfg.curseRank, skip = S.cfg.skipWorst;
  $("#curses").innerHTML = rank.map((c, i) => `
    <div class="item drag sm ${i < skip ? "skip" : ""}" data-i="${i}" data-tip="${esc(CURSE_INFO[c] || "")}"><span class="grip">${icon("grip-vertical")}</span><span class="num">${i + 1}</span><span class="txt">${esc(c === "Money" ? "Shopping" : c)}</span>
      ${i < skip ? '<span class="tag">avoided</span>' : ""}
    </div>`).join("");
  sortable($("#curses"), (from, to) => { rank.splice(to, 0, rank.splice(from, 1)[0]); send("curses", { list: rank }); renderCurses(); });
}

const KEYBOARDS = [["Auto", "Auto (detect it)"], ["QWERTY", "QWERTY (English and most others)"], ["AZERTY", "AZERTY (French, Belgian)"],
  ["QWERTZ", "QWERTZ (German, Swiss, Czech...)"], ["Non-Latin", "Russian, Greek, other non-Latin"]];
function camFineDim() {
  const r = $("#camFineTolRow"), q = $("#camQuickRow");
  if (r) r.classList.toggle("dim", !+S.cfg.camFine || !!+S.cfg.camQuick);
  if (q) q.classList.toggle("dim", !+S.cfg.camFine);
}

function renderSettings() {
  if ($("#camFineTol")) {
    const tol = Number.isFinite(+S.cfg.camFineTol) && S.cfg.camFineTol !== "" ? +S.cfg.camFineTol : 5;
    stepper($("#camFineTol"), Math.min(30, Math.max(0, tol)), 0, 30, (v) => setVal("camFineTol", v));
    camFineDim();
  }
  const kb = $("#kbSel");
  if (kb) {
    kb.innerHTML = options(KEYBOARDS.map((k) => k[1]), Math.max(0, KEYBOARDS.findIndex((k) => k[0] === (S.cfg.keyboard || "Auto"))));
    kb.onchange = () => setVal("keyboard", KEYBOARDS[+kb.value][0]);
  }
  const spOrder = S.speeds.map((t, i) => i).sort((a, b) => (b === 7) - (a === 7));
  $("#speed").innerHTML = spOrder.map((i) => `<option value="${i}" ${i === S.cfg.placeSpeed - 1 ? "selected" : ""}>${esc(S.speeds[i])}</option>`).join("");
  $("#speed").onchange = (e) => setVal("placeSpeed", +e.target.value + 1);
  for (const id of ["webhook", "chestHook", "psLink"]) {
    const inp = $("#" + id);
    inp.value = S.cfg[id] || "";
    inp.onchange = () => setVal(id, inp.value.trim());
  }
  renderHookMore();
  renderGridEd();
  renderNmPathEd();
  renderNmSpotsEd();
}

const BOX_DEF = [180, 150, 600, 450], BOX_LIM = [30, 90, 770, 540], BOX_MIN = 60;
const NOPLACE = [[13, 9, 205, 59], [621, 11, 783, 55], [642, 56, 794, 136], [204, 509, 595, 575], [77, 533, 137, 593], [6, 553, 49, 595], [755, 278, 792, 325]];
const CUT_MIN = 20;
function placeCut() {
  const f = String(S.cfg.placeCut || "").split(",").map(Number);
  return f.length === 4 && f.every(Number.isFinite) ? f : null;
}
function fitCut(c, b) {
  if (!c) return null;
  let w = Math.min(c[2] - c[0], b[2] - b[0]), h = Math.min(c[3] - c[1], b[3] - b[1]);
  w = Math.max(CUT_MIN, w); h = Math.max(CUT_MIN, h);
  const x1 = Math.max(b[0], Math.min(b[2] - w, c[0])), y1 = Math.max(b[1], Math.min(b[3] - h, c[1]));
  return [x1, y1, x1 + w, y1 + h];
}
const inCut = (c, x, y) => c && x >= c[0] && x <= c[2] && y >= c[1] && y <= c[3];
function placeBox() {
  const f = String(S.cfg.placeBox || "").split(",").map(Number);
  return f.length === 4 && f.every(Number.isFinite) ? f : BOX_DEF.slice();
}
function patternSpots(b, name) {
  let pts = [];
  const cx = 390, cy = 300;
  if (name === "Grid" || name === "Line") {
    const rows = []; for (let y = b[1]; y <= b[3]; y += 30) rows.push(y);
    if (name === "Line") { const m = Math.floor((rows.length + 1) / 2) - 1; rows.splice(0, rows.length, ...rows.slice(m), ...rows.slice(0, m).reverse()); }
    for (const y of rows) for (let x = b[0]; x <= b[2]; x += 30) pts.push([x, y]);
  } else {
    if (name === "Circle") for (const r of [45, 90, 135, 180]) { const n = r === 45 ? 8 : 16; for (let i = 0; i < n; i++) pts.push([Math.round(cx + r * Math.cos(i * 6.283185 / n)), Math.round(cy + r * Math.sin(i * 6.283185 / n))]); }
    else if (name === "Random") for (let i = 0; i < 400 && pts.length < 45; i++) { const p = [cx - 200 + Math.random() * 400, cy - 150 + Math.random() * 300]; if (pts.every((q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 >= 1600)) pts.push(p); }
    else { const d = [[1, 0], [0, 1], [-1, 0], [0, -1]]; let x = cx, y = cy, len = 1, dir = 0; pts.push([x, y]); while (pts.length < 81) { for (let k = 0; k < 2; k++) { for (let j = 0; j < len; j++) { x += d[dir][0] * 40; y += d[dir][1] * 40; pts.push([x, y]); } dir = (dir + 1) % 4; } len++; } }
    const sx = (b[2] - b[0]) / 420, sy = (b[3] - b[1]) / 300, mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2;
    pts = pts.map(([x, y]) => [Math.round(mx + (x - cx) * sx), Math.round(my + (y - cy) * sy)]);
  }
  const noPlace = (x, y) => NOPLACE.some((z) => x >= z[0] - 6 && x <= z[2] + 6 && y >= z[1] - 6 && y <= z[3] + 6);
  return pts.filter(([x, y]) => !(x < 30 || x > 770 || y < 90 || y > 540) && !(x < 295 && y < 120) && !noPlace(x, y)
    && !(x >= 655 && y >= 135 && y <= 260) && !(x >= 735 && y >= 260 && y <= 340));
}
function renderGridEd() {
  const ed = $("#gridEd");
  if (!ed || !S) return;
  let b = placeBox(), c = fitCut(placeCut(), b);
  const pc = (v, of) => (v / of * 100).toFixed(3) + "%";
  ed.innerHTML = (S.gridBg ? `<img src="${esc(S.gridBg)}" alt="" draggable="false">` : '<div class="ge-empty">Press Game picture while you\'re in a stage to see the map here</div>')
    + NOPLACE.map((z) => `<div class="nz" style="left:${pc(z[0], 800)};top:${pc(z[1], 600)};width:${pc(z[2] - z[0], 800)};height:${pc(z[3] - z[1], 600)}"></div>`).join("")
    + '<svg viewBox="0 0 800 600" preserveAspectRatio="none"></svg><div id="gridBox"><i class="nw"></i><i class="ne"></i><i class="sw"></i><i class="se"></i></div>'
    + '<div id="gridCut"><span>No units</span><i class="nw"></i><i class="ne"></i><i class="sw"></i><i class="se"></i></div>';
  const svg = $("svg", ed), box = $("#gridBox", ed), cut = $("#gridCut", ed);
  const draw = () => {
    box.style.left = pc(b[0], 800); box.style.top = pc(b[1], 600);
    box.style.width = pc(b[2] - b[0], 800); box.style.height = pc(b[3] - b[1], 600);
    cut.style.display = c ? "" : "none";
    if (c) { cut.style.left = pc(c[0], 800); cut.style.top = pc(c[1], 600); cut.style.width = pc(c[2] - c[0], 800); cut.style.height = pc(c[3] - c[1], 600); }
    $("#gridCutBtn").innerHTML = c ? '<svg class="i" data-icon="x"></svg>Remove restricted area' : '<svg class="i" data-icon="square"></svg>Add restricted area';
    fillIcons($("#gridCutBtn"));
    const pts = patternSpots(b, S.cfg.pattern).filter(([x, y]) => !inCut(c, x, y));
    svg.innerHTML = pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i ? 3 : 6}" style="fill:${i ? "rgba(255,255,255,.85)" : "var(--acc)"};stroke:rgba(0,0,0,.55);stroke-width:1"/>`).join("");
    const def = b.every((v, i) => v === BOX_DEF[i]);
    $("#gridTxt").textContent = `x ${b[0]}–${b[2]}, y ${b[1]}–${b[3]}${def ? " (default)" : ""}${c ? ` · no units in x ${c[0]}–${c[2]}, y ${c[1]}–${c[3]}` : ""} · ${pts.length} spots with ${S.cfg.pattern}${S.cfg.pattern === "Random" ? " (a sample)" : ""}`;
  };
  draw();
  box.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const mode = e.target.matches("i") ? e.target.className : "move", start = b.slice(), cStart = c && c.slice(), r = ed.getBoundingClientRect();
    const k = 800 / r.width, x0 = e.clientX, y0 = e.clientY;
    box.setPointerCapture(e.pointerId);
    box.onpointermove = (ev) => {
      const dx = Math.round((ev.clientX - x0) * k), dy = Math.round((ev.clientY - y0) * k);
      let [x1, y1, x2, y2] = start;
      if (mode === "move") {
        const w = x2 - x1, h = y2 - y1;
        x1 = Math.max(BOX_LIM[0], Math.min(BOX_LIM[2] - w, x1 + dx)); y1 = Math.max(BOX_LIM[1], Math.min(BOX_LIM[3] - h, y1 + dy));
        x2 = x1 + w; y2 = y1 + h;
      } else {
        if (mode.includes("w")) x1 = Math.max(BOX_LIM[0], Math.min(x2 - BOX_MIN, x1 + dx));
        if (mode.includes("e")) x2 = Math.min(BOX_LIM[2], Math.max(x1 + BOX_MIN, x2 + dx));
        if (mode.includes("n")) y1 = Math.max(BOX_LIM[1], Math.min(y2 - BOX_MIN, y1 + dy));
        if (mode.includes("s")) y2 = Math.min(BOX_LIM[3], Math.max(y1 + BOX_MIN, y2 + dy));
      }
      b = [x1, y1, x2, y2];
      if (cStart) {
        const mx = mode === "move" ? x1 - start[0] : 0, my = mode === "move" ? y1 - start[1] : 0;
        c = fitCut([cStart[0] + mx, cStart[1] + my, cStart[2] + mx, cStart[3] + my], b);
      }
      draw();
    };
    box.onpointerup = box.onpointercancel = () => {
      box.onpointermove = box.onpointerup = box.onpointercancel = null;
      if (b.some((v, i) => v !== start[i])) setVal("placeBox", b.every((v, i) => v === BOX_DEF[i]) ? "" : b.join(","));
      if (c && cStart && c.some((v, i) => v !== cStart[i])) setVal("placeCut", c.join(","));
      renderBoxSaves();
    };
  };
  cut.onpointerdown = (e) => {
    if (e.button !== 0 || !c) return;
    e.preventDefault(); e.stopPropagation();
    const mode = e.target.matches("i") ? e.target.className : "move", start = c.slice(), r = ed.getBoundingClientRect();
    const k = 800 / r.width, x0 = e.clientX, y0 = e.clientY;
    cut.setPointerCapture(e.pointerId);
    cut.onpointermove = (ev) => {
      const dx = Math.round((ev.clientX - x0) * k), dy = Math.round((ev.clientY - y0) * k);
      let [x1, y1, x2, y2] = start;
      if (mode === "move") {
        const w = x2 - x1, h = y2 - y1;
        x1 = Math.max(b[0], Math.min(b[2] - w, x1 + dx)); y1 = Math.max(b[1], Math.min(b[3] - h, y1 + dy));
        x2 = x1 + w; y2 = y1 + h;
      } else {
        if (mode.includes("w")) x1 = Math.max(b[0], Math.min(x2 - CUT_MIN, x1 + dx));
        if (mode.includes("e")) x2 = Math.min(b[2], Math.max(x1 + CUT_MIN, x2 + dx));
        if (mode.includes("n")) y1 = Math.max(b[1], Math.min(y2 - CUT_MIN, y1 + dy));
        if (mode.includes("s")) y2 = Math.min(b[3], Math.max(y1 + CUT_MIN, y2 + dy));
      }
      c = [x1, y1, x2, y2]; draw();
    };
    cut.onpointerup = cut.onpointercancel = () => {
      cut.onpointermove = cut.onpointerup = cut.onpointercancel = null;
      if (c.some((v, i) => v !== start[i])) setVal("placeCut", c.join(","));
    };
  };
  $("#gridCutBtn").onclick = () => {
    if (c) { setVal("placeCut", ""); toast("Restricted area removed", "good"); }
    else {
      const w = Math.max(CUT_MIN, Math.round((b[2] - b[0]) / 3)), h = Math.max(CUT_MIN, Math.round((b[3] - b[1]) / 3));
      const x1 = Math.round((b[0] + b[2] - w) / 2), y1 = Math.round((b[1] + b[3] - h) / 2);
      setVal("placeCut", [x1, y1, x1 + w, y1 + h].join(","));
      toast("Restricted area added: drag it where no units should go", "good");
    }
    renderGridEd();
  };
  $("#gridReset").onclick = () => { setVal("placeBox", ""); if (c) setVal("placeCut", fitCut(c, BOX_DEF).join(",")); renderGridEd(); toast("Placing area back to the default", "good"); };
  renderBoxSaves();
  $("#gridShot").onclick = () => send("gridShot");
}

const NMPATH_DEF = [[175, 70], [630, 70], [630, 470], [175, 470]], NMPATH_MAX = 24;
function nmPathPoly() {
  const v = String(S.cfg.nmPathBox || "").trim();
  if (v.includes("|")) {
    const pts = v.split("|").map((e) => e.split(",").map(Number));
    if (pts.length >= 3 && pts.every((p) => p.length === 2 && p.every(Number.isFinite))) return pts;
  } else {
    const f = v.split(",").map(Number);
    if (f.length === 4 && f.every(Number.isFinite)) {
      const [x1, x2, y1, y2] = [Math.min(f[0], f[2]), Math.max(f[0], f[2]), Math.min(f[1], f[3]), Math.max(f[1], f[3])];
      return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
    }
  }
  return NMPATH_DEF.map((p) => p.slice());
}
const nmPathIsDef = (pts) => pts.length === 4 && pts.every((p, i) => p[0] === NMPATH_DEF[i][0] && p[1] === NMPATH_DEF[i][1]);
const nmPathSave = (pts) => setVal("nmPathBox", nmPathIsDef(pts) ? "" : pts.map((p) => p.join(",")).join("|"));
const NMCUT_MAX = 8, NMCUT_MIN = 16;
function nmPathCuts() {
  return String(S.cfg.nmPathCut || "").split(";").map((e) => e.split(",").map(Number))
    .filter((f) => f.length === 4 && f.every(Number.isFinite)).slice(0, NMCUT_MAX);
}
const nmCutSave = (cuts) => setVal("nmPathCut", cuts.map((c) => c.join(",")).join(";"));
function renderNmPathEd() {
  const ed = $("#nmPathEd");
  if (!ed || !S) return;
  let pts = nmPathPoly();
  const pc = (v, of) => (v / of * 100).toFixed(3) + "%";
  const clampP = ([x, y]) => [Math.max(0, Math.min(800, Math.round(x))), Math.max(0, Math.min(600, Math.round(y)))];
  ed.innerHTML = (S.gridBg ? `<img src="${esc(S.gridBg)}" alt="" draggable="false">` : '<div class="ge-empty">Press Game picture before the start vote to see the pink path here</div>')
    + '<svg class="nmpoly" viewBox="0 0 800 600" preserveAspectRatio="none"><polygon class="def" points="' + NMPATH_DEF.map((p) => p.join(",")).join(" ") + '"/><polygon class="cur"/></svg><div class="nmc"></div><div class="nmh"></div>';
  const poly = $("polygon.cur", ed), defPoly = $("polygon.def", ed), hl = $(".nmh", ed), cl = $(".nmc", ed);
  let cuts = nmPathCuts();
  const drawCuts = () => {
    cl.innerHTML = cuts.map((c, j) => `<div class="nmcut" data-j="${j}" style="left:${pc(c[0], 800)};top:${pc(c[1], 600)};width:${pc(c[2] - c[0], 800)};height:${pc(c[3] - c[1], 600)}"><span>No path</span><b title="Delete this restricted area">×</b><i class="nw"></i><i class="ne"></i><i class="sw"></i><i class="se"></i></div>`).join("");
    const btn = $("#nmPathCutBtn");
    btn.disabled = cuts.length >= NMCUT_MAX;
  };
  const gameK = () => 800 / ed.getBoundingClientRect().width;
  const draw = () => {
    poly.setAttribute("points", pts.map((p) => p.join(",")).join(" "));
    const def = nmPathIsDef(pts);
    defPoly.style.display = def ? "none" : "";
    let h = pts.map(([x, y], i) => `<i class="pt" data-i="${i}" style="left:${pc(x, 800)};top:${pc(y, 600)}" title="Drag to move · double-click to remove"></i>`).join("");
    if (pts.length < NMPATH_MAX)
      h += pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return `<i class="mid" data-i="${i}" style="left:${pc((p[0] + q[0]) / 2, 800)};top:${pc((p[1] + q[1]) / 2, 600)}" title="Drag to add a corner"></i>`; }).join("");
    hl.innerHTML = h;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const nc = cuts.length ? ` · ${cuts.length} restricted area${cuts.length === 1 ? "" : "s"}` : "";
    $("#nmPathTxt").textContent = (def ? "x 175–630, y 70–470 (default)"
      : `${pts.length} corners, x ${Math.min(...xs)}–${Math.max(...xs)}, y ${Math.min(...ys)}–${Math.max(...ys)} · the dashed box is the default`) + nc;
  };
  draw(); drawCuts();
  const drag = (e, el, mv) => {
    e.preventDefault(); e.stopPropagation();
    const k = gameK(), x0 = e.clientX, y0 = e.clientY, before = JSON.stringify(pts);
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (ev) => { mv(Math.round((ev.clientX - x0) * k), Math.round((ev.clientY - y0) * k)); draw(); };
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      if (JSON.stringify(pts) !== before) { nmPathSave(pts); draw(); }
    };
  };
  const removeAt = (i) => {
    if (pts.length <= 3) { toast("A shape needs 3 corners at least", "bad"); return; }
    pts.splice(i, 1); nmPathSave(pts); draw();
  };
  let lastDown = { i: -1, t: 0 };
  hl.onpointerdown = (e) => {
    const t = e.target; if (e.button !== 0 || !t.matches("i")) return;
    let i = +t.dataset.i;
    if (t.classList.contains("pt")) {
      const now = performance.now(), dbl = lastDown.i === i && now - lastDown.t < 400;
      lastDown = dbl ? { i: -1, t: 0 } : { i, t: now };
      if (dbl) { e.preventDefault(); removeAt(i); return; }
    } else lastDown = { i: -1, t: 0 };
    if (t.classList.contains("mid")) {
      const q = pts[(i + 1) % pts.length];
      pts.splice(i + 1, 0, clampP([(pts[i][0] + q[0]) / 2, (pts[i][1] + q[1]) / 2])); i++;
    }
    const start = pts[i].slice();
    drag(e, hl, (dx, dy) => { pts[i] = clampP([start[0] + dx, start[1] + dy]); });
  };
  hl.oncontextmenu = (e) => { if (e.target.matches("i.pt")) { e.preventDefault(); removeAt(+e.target.dataset.i); } };
  poly.onpointerdown = (e) => {
    if (e.button !== 0) return;
    const start = pts.map((p) => p.slice()), xs = start.map((p) => p[0]), ys = start.map((p) => p[1]);
    const lo = [-Math.min(...xs), -Math.min(...ys)], hi = [800 - Math.max(...xs), 600 - Math.max(...ys)];
    drag(e, poly, (dx, dy) => {
      dx = Math.max(lo[0], Math.min(hi[0], dx)); dy = Math.max(lo[1], Math.min(hi[1], dy));
      pts = start.map(([x, y]) => [x + dx, y + dy]);
    });
  };
  cl.onpointerdown = (e) => {
    const box = e.target.closest(".nmcut"); if (e.button !== 0 || !box) return;
    const j = +box.dataset.j;
    if (e.target.matches("b")) { e.preventDefault(); cuts.splice(j, 1); nmCutSave(cuts); drawCuts(); draw(); return; }
    e.preventDefault(); e.stopPropagation();
    const mode = e.target.matches("i") ? e.target.className : "move", start = cuts[j].slice();
    const k = gameK(), x0 = e.clientX, y0 = e.clientY;
    cl.setPointerCapture(e.pointerId);
    cl.onpointermove = (ev) => {
      const dx = Math.round((ev.clientX - x0) * k), dy = Math.round((ev.clientY - y0) * k);
      let [x1, y1, x2, y2] = start;
      if (mode === "move") {
        const w = x2 - x1, h = y2 - y1;
        x1 = Math.max(0, Math.min(800 - w, x1 + dx)); y1 = Math.max(0, Math.min(600 - h, y1 + dy)); x2 = x1 + w; y2 = y1 + h;
      } else {
        if (mode.includes("w")) x1 = Math.max(0, Math.min(x2 - NMCUT_MIN, x1 + dx));
        if (mode.includes("e")) x2 = Math.min(800, Math.max(x1 + NMCUT_MIN, x2 + dx));
        if (mode.includes("n")) y1 = Math.max(0, Math.min(y2 - NMCUT_MIN, y1 + dy));
        if (mode.includes("s")) y2 = Math.min(600, Math.max(y1 + NMCUT_MIN, y2 + dy));
      }
      cuts[j] = [x1, y1, x2, y2];
      const el = cl.children[j];
      el.style.left = pc(x1, 800); el.style.top = pc(y1, 600); el.style.width = pc(x2 - x1, 800); el.style.height = pc(y2 - y1, 600);
    };
    cl.onpointerup = cl.onpointercancel = () => {
      cl.onpointermove = cl.onpointerup = cl.onpointercancel = null;
      if (cuts[j].some((v, i) => v !== start[i])) nmCutSave(cuts);
    };
  };
  $("#nmPathCutBtn").onclick = () => {
    if (cuts.length >= NMCUT_MAX) return toast(NMCUT_MAX + " restricted areas at most", "bad");
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const w = Math.max(40, Math.round((Math.max(...xs) - Math.min(...xs)) / 4)), h = Math.max(40, Math.round((Math.max(...ys) - Math.min(...ys)) / 4));
    const off = cuts.length * 15;
    const x1 = Math.max(0, Math.min(800 - w, Math.round((Math.min(...xs) + Math.max(...xs) - w) / 2) + off));
    const y1 = Math.max(0, Math.min(600 - h, Math.round((Math.min(...ys) + Math.max(...ys) - h) / 2) + off));
    cuts.push([x1, y1, x1 + w, y1 + h]); nmCutSave(cuts); drawCuts(); draw();
    toast("Restricted area added: drag it over what isn't path", "good");
  };
  $("#nmPathResetShape").onclick = () => { setVal("nmPathBox", ""); renderNmPathEd(); toast("Shape back to the default box", "good"); };
  $("#nmPathResetCut").onclick = () => {
    if (!cuts.length) return toast("No restricted areas to clear", "bad");
    setVal("nmPathCut", ""); renderNmPathEd(); toast("Restricted areas cleared", "good");
  };
  $("#nmPathReset").onclick = () => { setVal("nmPathBox", ""); setVal("nmPathCut", ""); renderNmPathEd(); toast("Pink path area back to the default", "good"); };
  $("#nmPathShot").onclick = () => send("gridShot");
}

let heroTimers = [], heroTimerTick = 0;
function renderHeroTimers() {
  const el = $("#heroTimers"); if (!el) return;
  if (!heroTimers.length) { el.hidden = true; el.innerHTML = ""; clearInterval(heroTimerTick); heroTimerTick = 0; return; }
  const now = Date.now();
  el.hidden = false;
  el.innerHTML = heroTimers.map((t) => {
    const left = Math.ceil((t.due - now) / 1000), p = t.gap ? Math.min(100, Math.max(0, 100 - (t.due - now) / t.gap * 100)) : 0;
    const txt = left > 0 ? (left >= 60 ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") : left + " s") : "due";
    return `<span class="tmr${left > 0 ? "" : " due"}" title="${esc(t.name)}: every ${Math.round(t.gap / 1000)} s until VICTORY / DEFEAT, done ${t.n} time${t.n === 1 ? "" : "s"} so far${left > 0 ? "" : ". Due: it goes as soon as nothing is held and no menu is open"}">${esc(t.name)} <b>${txt}</b><i style="--p:${p.toFixed(1)}%"></i></span>`;
  }).join("");
  if (!heroTimerTick) heroTimerTick = setInterval(renderHeroTimers, 250);
}

const NM_SPOT_ITEMS = ["Wall", "Decoy", "Landmine", "Cannon", "Gummy", "Sniper Tower"];
const NM_SPOT_COL = ["#f8fafc", "#f472b6", "#facc15", "#fb923c", "#4ade80", "#60a5fa"];
const NM_SPOT_MAX = 20, NM_TURNS = 4, NM_SETUP_MAX = 20;
// only the Cannon's and the Gummy's facing matters: the other items are never turned (a saved turn is ignored)
const nmTurns = (n) => n === "Cannon" || n === "Gummy";
const NM_SETUP_COL = ["#a78bfa", "#f87171", "#34d399", "#fbbf24", "#38bdf8", "#e879f9", "#a3e635", "#fb7185"];
let nmSpotItem = 0, nmHandRot = 0, nmOver = null, nmPtr = null, nmSel = -1;
const nmOverlays = new Set();
function nmSpotsParse(txt) {
  const out = {};
  NM_SPOT_ITEMS.forEach((n) => (out[n] = []));
  String(txt || "").split("|").forEach((e) => {
    const i = e.indexOf("="); if (i < 1) return;
    const n = e.slice(0, i); if (!out[n]) return;
    out[n] = e.slice(i + 1).split(";").map((p) => p.split(",").map(Number))
      .filter((p) => (p.length === 2 || p.length === 3) && p.every(Number.isFinite))
      .map((p) => [p[0], p[1], ((Math.round(p[2] || 0) % NM_TURNS) + NM_TURNS) % NM_TURNS]);
  });
  return out;
}
const nmSpotsText = (all) => NM_SPOT_ITEMS.filter((n) => all[n].length)
  .map((n) => n + "=" + all[n].map(([x, y, r]) => x + "," + y + (r ? "," + r : "")).join(";")).join("|");
const nmSpotsGet = () => nmSpotsParse(S.cfg.nmSpots);
const nmSpotsSave = (all) => setVal("nmSpots", nmSpotsText(all));
function nmSetups() {
  return String(S.cfg.nmSpotSaves || "").split("~").map((e) => {
    const i = e.indexOf(":"); if (i < 1) return null;
    const txt = nmSpotsText(nmSpotsParse(e.slice(i + 1)));
    return txt ? { name: e.slice(0, i), txt } : null;
  }).filter(Boolean);
}
const nmSetupsSave = (list) => setVal("nmSpotSaves", list.map((s) => s.name + ":" + s.txt).join("~"));
const nmSetupCode = (txt, name) => `AA spots${name ? " (" + name.replace(/[()~:|=,;]/g, " ").replace(/\s+/g, " ").trim() + ")" : ""}: ${txt}`;
function nmSetupFromCode(code) {
  const m = /aa spots\s*(?:\(([^)]*)\))?\s*:\s*(.*)/i.exec(String(code || "").replace(/\s*[\r\n]+\s*/g, " "));
  if (!m) return null;
  const all = nmSpotsParse(m[2].trim());
  NM_SPOT_ITEMS.forEach((n) => (all[n] = all[n].slice(0, NM_SPOT_MAX).map(([x, y, r]) =>
    [Math.max(0, Math.min(800, Math.round(x))), Math.max(0, Math.min(600, Math.round(y))), r])));
  const txt = nmSpotsText(all);
  return txt ? { name: (m[1] || "").replace(/[~:|=,;]/g, " ").trim().slice(0, 24), txt, all } : null;
}
const nmTurnTxt = (r) => (r ? ` · turned ${r * 90}° counter-clockwise` : "");

document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() !== "r" || e.ctrlKey || e.altKey || e.metaKey || !nmOver || !S) return;
  if (e.target.closest && e.target.closest("input, textarea, select")) return;
  const ed = $("#nmSpotsEd"); if (!ed || !ed.offsetParent) return;
  e.preventDefault();
  const d = e.shiftKey ? -1 : 1, all = nmSpotsGet(), cur = NM_SPOT_ITEMS[nmSpotItem];
  if (!nmTurns(cur)) return toast(`${cur} isn't turned: only Cannon and Gummy face a way`);
  const j = nmOver.j >= 0 ? nmOver.j : nmSel;
  if (nmOver.j >= 0 && all[cur][j]) {
    all[cur][j][2] = (all[cur][j][2] + d + NM_TURNS) % NM_TURNS; nmSel = j;
    nmSpotsSave(all); renderNmSpotsEd();
  } else {
    nmHandRot = (nmHandRot + d + NM_TURNS) % NM_TURNS; renderNmSpotsEd();
  }
});

function renderNmSetups() {
  const sel = $("#nmSetupSel"), ov = $("#nmOverlay");
  if (!sel || !S) return;
  const list = nmSetups(), now = nmSpotsText(nmSpotsGet());
  [...nmOverlays].forEach((n) => { if (!list.some((s) => s.name === n)) nmOverlays.delete(n); });
  const cur = list.findIndex((s) => s.txt === now);
  sel.innerHTML = `<option value="-1" ${cur < 0 ? "selected" : ""}>${list.length ? "Saved setups…" : "No saved setups yet"}</option>`
    + list.map((s, i) => {
      const a = nmSpotsParse(s.txt), n = NM_SPOT_ITEMS.reduce((t, k) => t + a[k].length, 0);
      return `<option value="${i}" ${i === cur ? "selected" : ""}>${esc(s.name)} (${n} spot${n === 1 ? "" : "s"})</option>`;
    }).join("");
  sel.onchange = () => {
    const s = nmSetups()[+sel.value]; if (!s) return;
    setVal("nmSpots", s.txt); nmSel = -1; renderNmSpotsEd(); toast(`Setup "${s.name}" loaded`, "good");
  };
  ov.innerHTML = list.length ? `<span class="lbl">Overlay</span>` + list.map((s, i) =>
    `<button class="chip ${nmOverlays.has(s.name) ? "on" : ""}" data-i="${i}" style="--c:${NM_SETUP_COL[i % NM_SETUP_COL.length]}" title="Show ${esc(s.name)}'s spots as rings">${esc(s.name)}</button>`).join("") : "";
  ov.onclick = (e) => {
    const b = e.target.closest("button.chip"); if (!b) return;
    const s = nmSetups()[+b.dataset.i]; if (!s) return;
    if (nmOverlays.has(s.name)) nmOverlays.delete(s.name); else nmOverlays.add(s.name);
    renderNmSpotsEd();
  };
  $("#nmSetupSave").onclick = () => {
    if (!now) return toast("Pick some spots first, then save them as a setup", "bad");
    modal("Save this setup", `<p class="sub">Give it a name. A name you already have is replaced.</p>
      <input type="text" id="nmSetupName" maxlength="24" style="width:100%" placeholder="e.g. Floor 40 funnel" value="${cur >= 0 ? esc(list[cur].name) : ""}">`, "Save", (m) => {
      const name = $("#nmSetupName", m).value.replace(/[~:|=,;]/g, " ").trim().slice(0, 24);
      if (!name) { toast("Type a name for it", "bad"); return false; }
      const all = nmSetups(), at = all.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
      if (at >= 0) all[at] = { name, txt: now };
      else if (all.length >= NM_SETUP_MAX) { toast(`You have ${NM_SETUP_MAX} saved setups: delete one first`, "bad"); return false; }
      else all.push({ name, txt: now });
      nmSetupsSave(all); renderNmSetups(); toast(`Setup "${name}" saved`, "good");
    });
    setTimeout(() => { const i = $("#nmSetupName"); if (i) { i.focus(); i.select(); } }, 30);
  };
  $("#nmSetupCopy").onclick = () => {
    if (!now) return toast("Pick some spots first, then copy them", "bad");
    send("copyText", { text: nmSetupCode(now, cur >= 0 ? list[cur].name : "") });
    toast("Setup code copied. Paste it to a friend", "good");
  };
  $("#nmSetupPaste").onclick = () => send("pasteSpots");
  $("#nmSetupDel").onclick = () => {
    const i = +sel.value, all = nmSetups();
    if (i < 0 || !all[i]) return toast("Pick a saved setup in the list first", "bad");
    modal("Delete a saved setup", `<p class="sub">Delete "${esc(all[i].name)}"? The spots on the picture stay.</p>`, "Delete", () => {
      const name = all[i].name; all.splice(i, 1); nmOverlays.delete(name); nmSetupsSave(all); renderNmSpotsEd(); toast(`"${name}" deleted`, "good");
    });
  };
}

function renderNmSpotsEd() {
  const ed = $("#nmSpotsEd");
  if (!ed || !S) return;
  const all = nmSpotsGet();
  seg($("#segNmSpotItem"), NM_SPOT_ITEMS.map((n) => n + (all[n].length ? ` (${all[n].length})` : "")), nmSpotItem, (i) => { nmSpotItem = i; nmSel = -1; renderNmSpotsEd(); });
  const pc = (v, of) => (v / of * 100).toFixed(3) + "%";
  const cur = NM_SPOT_ITEMS[nmSpotItem], k0 = nmSpotItem;
  if (nmSel >= all[cur].length) nmSel = -1;
  let h = S.gridBg ? `<img src="${esc(S.gridBg)}" alt="" draggable="false">` : '<div class="ge-empty">Press Game picture in Heaven\'s Stadium to see the map here</div>';
  nmSetups().forEach((s, si) => {
    if (!nmOverlays.has(s.name)) return;
    const a = nmSpotsParse(s.txt), c = NM_SETUP_COL[si % NM_SETUP_COL.length];
    NM_SPOT_ITEMS.forEach((n) => a[n].forEach(([x, y, r], j) => {
      if (!nmTurns(n)) r = 0;
      h += `<i class="nmov" style="left:${pc(x, 800)};top:${pc(y, 600)};--c:${c};--r:${r}"${r ? ` data-r="${r}"` : ""} title="${esc(s.name)}: ${esc(n)} ${j + 1}${nmTurnTxt(r)}">${n[0]}</i>`;
    }));
  });
  NM_SPOT_ITEMS.forEach((n, k) => all[n].forEach(([x, y, r], j) => {
    const me = n === cur;
    if (!nmTurns(n)) r = 0;
    h += `<i class="nmsp${me ? " cur" : ""}${me && j === nmSel ? " sel" : ""}" data-n="${k}" data-j="${j}" style="left:${pc(x, 800)};top:${pc(y, 600)};--c:${NM_SPOT_COL[k]};--r:${r}"${r ? ` data-r="${r}"` : ""} title="${esc(n)} ${j + 1}${nmTurnTxt(r)}${me ? " · drag to move, " + (nmTurns(n) ? "R to turn, " : "") + "right-click to remove" : ""}">${j + 1}</i>`;
  }));
  const hand = nmTurns(cur) ? nmHandRot : 0;
  h += `<i class="nmsp ghost" id="nmGhost" style="display:${nmPtr ? "" : "none"};left:${nmPtr ? pc(nmPtr[0], 800) : 0};top:${nmPtr ? pc(nmPtr[1], 600) : 0};--c:${NM_SPOT_COL[k0]};--r:${hand}"${hand ? ` data-r="${hand}"` : ""}>+</i>`;
  ed.innerHTML = h;
  const n = all[cur].length, used = NM_SPOT_ITEMS.filter((x) => all[x].length);
  $("#nmSpotsTxt").textContent = `${cur}: ${n ? n + " spot" + (n === 1 ? "" : "s") : "no spots, it finds its own on screen"}`
    + (!nmTurns(cur) ? " · Not turned (only Cannon and Gummy are)" : ` · In hand: ${nmHandRot ? "turned " + nmHandRot * 90 + "° counter-clockwise (R " + nmHandRot + "x)" : "not turned"}`)
    + (used.length ? ` · Items with spots: ${used.join(", ")}` : "") + (+S.cfg.nmMySpots ? "" : " · Use my spots is off");
  renderNmSetups();
  const toGame = (e) => {
    const r = ed.getBoundingClientRect();
    return [Math.max(0, Math.min(800, Math.round((e.clientX - r.left) / r.width * 800))), Math.max(0, Math.min(600, Math.round((e.clientY - r.top) / r.height * 600)))];
  };
  const ghost = $("#nmGhost", ed);
  ed.onpointerleave = () => { nmOver = null; nmPtr = null; ghost.style.display = "none"; };
  ed.onmouseover = ed.onpointerenter = (e) => {
    const d = e.target.closest && e.target.closest("i.nmsp.cur");
    nmOver = { j: d ? +d.dataset.j : -1 };
  };
  const track = (e) => {
    if (ed.onpointermove && ed.onpointermove !== track) return;
    const d = e.target.closest && e.target.closest("i.nmsp.cur");
    nmOver = { j: d ? +d.dataset.j : -1 };
    nmPtr = toGame(e);
    ghost.style.display = d ? "none" : "";
    ghost.style.left = pc(nmPtr[0], 800); ghost.style.top = pc(nmPtr[1], 600);
  };
  ed.onpointermove = track;
  ed.oncontextmenu = (e) => {
    e.preventDefault();
    const d = e.target.closest("i.nmsp.cur"); if (!d) return;
    all[cur].splice(+d.dataset.j, 1); nmSel = -1; nmSpotsSave(all); renderNmSpotsEd();
  };
  ed.onpointerdown = (e) => {
    if (e.button !== 0) return;
    const d = e.target.closest("i.nmsp.cur");
    if (!d) {
      if (all[cur].length >= NM_SPOT_MAX) return toast(NM_SPOT_MAX + " spots per item at most", "bad");
      const [x, y] = toGame(e);
      all[cur].push([x, y, nmTurns(cur) ? nmHandRot : 0]); nmSel = all[cur].length - 1; nmSpotsSave(all); renderNmSpotsEd();
      return;
    }
    e.preventDefault();
    const j = +d.dataset.j, start = all[cur][j].slice();
    nmSel = j; $$("i.nmsp.sel", ed).forEach((x) => x.classList.remove("sel")); d.classList.add("sel");
    ed.setPointerCapture(e.pointerId);
    ed.onpointermove = (ev) => {
      const p = toGame(ev); all[cur][j][0] = p[0]; all[cur][j][1] = p[1];
      d.style.left = pc(p[0], 800); d.style.top = pc(p[1], 600);
    };
    ed.onpointerup = ed.onpointercancel = () => {
      ed.onpointermove = track; ed.onpointerup = ed.onpointercancel = null;
      if (all[cur][j].some((v, i) => v !== start[i])) nmSpotsSave(all);
    };
  };
  $("#nmSpotsUndo").onclick = () => {
    if (!all[cur].length) return toast("No " + cur + " spots to undo", "bad");
    all[cur].pop(); nmSel = -1; nmSpotsSave(all); renderNmSpotsEd();
  };
  $("#nmSpotsClear").onclick = () => {
    if (!all[cur].length) return toast("No " + cur + " spots to clear", "bad");
    all[cur] = []; nmSel = -1; nmSpotsSave(all); renderNmSpotsEd(); toast(cur + " spots cleared", "good");
  };
  $("#nmSpotsClearAll").onclick = () => {
    if (!used.length) return toast("No spots to clear", "bad");
    setVal("nmSpots", ""); nmSel = -1; renderNmSpotsEd(); toast("All defense spots cleared", "good");
  };
  $("#nmSpotsShot").onclick = () => send("gridShot");
}

function boxSaves() {
  return String(S.cfg.placeBoxSaves || "").split("|").map((e) => {
    const i = e.indexOf("="); if (i < 1) return null;
    const f = e.slice(i + 1).split(",").map(Number);
    return f.length === 4 && f.every(Number.isFinite) ? { name: e.slice(0, i), box: f } : null;
  }).filter(Boolean);
}
const saveBoxes = (list) => setVal("placeBoxSaves", list.map((s) => s.name + "=" + s.box.join(",")).join("|"));
function renderBoxSaves() {
  const sel = $("#gridSaved");
  if (!sel || !S) return;
  const list = boxSaves(), b = placeBox();
  const cur = list.findIndex((s) => s.box.every((v, i) => v === b[i]));
  sel.innerHTML = `<option value="-1" ${cur < 0 ? "selected" : ""}>${list.length ? "Saved areas…" : "No saved areas yet"}</option>`
    + list.map((s, i) => `<option value="${i}" ${i === cur ? "selected" : ""}>${esc(s.name)} (x ${s.box[0]}–${s.box[2]}, y ${s.box[1]}–${s.box[3]})</option>`).join("");
  sel.onchange = () => {
    const s = boxSaves()[+sel.value]; if (!s) return;
    setVal("placeBox", s.box.every((v, i) => v === BOX_DEF[i]) ? "" : s.box.join(","));
    const cc = fitCut(placeCut(), s.box); if (cc) setVal("placeCut", cc.join(","));
    renderGridEd(); toast(`Placing area "${s.name}" in use`, "good");
  };
  $("#gridSave").onclick = () => {
    modal("Save this placing area", `<p class="sub">Give it a name. A name you already have is replaced.</p>
      <input type="text" id="boxName" maxlength="24" style="width:100%" placeholder="e.g. Space Center" value="${cur >= 0 ? esc(list[cur].name) : ""}">`, "Save", (m) => {
      const name = $("#boxName", m).value.replace(/[|=,]/g, " ").trim().slice(0, 24);
      if (!name) { toast("Type a name for it", "bad"); return false; }
      const all = boxSaves(), box = placeBox(), at = all.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
      if (at >= 0) all[at] = { name, box }; else if (all.length >= 30) { toast("You have 30 saved areas: delete one first", "bad"); return false; } else all.push({ name, box });
      saveBoxes(all); renderBoxSaves(); toast(`Placing area "${name}" saved`, "good");
    });
    setTimeout(() => { const i = $("#boxName"); if (i) { i.focus(); i.select(); } }, 30);
  };
  $("#gridDel").onclick = () => {
    const i = +sel.value, all = boxSaves();
    if (i < 0 || !all[i]) return toast("Pick a saved area in the list first", "bad");
    modal("Delete a saved area", `<p class="sub">Delete "${esc(all[i].name)}"? The box stays where it is.</p>`, "Delete", () => {
      const name = all[i].name; all.splice(i, 1); saveBoxes(all); renderBoxSaves(); toast(`"${name}" deleted`, "good");
    });
  };
}

let hookMore = null;
function renderHookMore() {
  const box = $("#hookMore");
  if (!box) return;
  if (hookMore === null) hookMore = String(S.cfg.webhookMore || "").split("|").map((u) => u.trim()).filter(Boolean);
  const save = () => setVal("webhookMore", hookMore.map((u) => u.trim()).filter(Boolean).join("|"));
  box.innerHTML = hookMore.map((u, i) => `<div class="row"><input type="text" data-i="${i}" placeholder="https://discord.com/api/webhooks/… (link ${i + 2})" style="flex:1">` +
    `<button class="btn sq" data-del="${i}" title="Remove this link" aria-label="Remove this link">${icon("x")}</button></div>`).join("");
  $$("input[data-i]", box).forEach((inp) => {
    inp.value = hookMore[+inp.dataset.i];
    inp.onchange = () => { hookMore[+inp.dataset.i] = inp.value.trim(); save(); };
  });
  $$("button[data-del]", box).forEach((b) => b.onclick = () => { hookMore.splice(+b.dataset.del, 1); save(); renderHookMore(); });
  $("#hookAdd").onclick = () => {
    hookMore.push("");
    renderHookMore();
    const all = $$("input[data-i]", box);
    if (all.length) all[all.length - 1].focus();
  };
}

function accentOf(name) {
  name = OLD_ACCENTS[name] || name;
  return ACCENTS.find((a) => a[0] === name) || ACCENTS[0];
}
function renderLook() {
  const cur = accentOf(S.cfg.accent)[0];
  $("#swatches").innerHTML = ACCENTS.map(([n, c, d]) =>
    `<button class="swatch ${n === cur ? "on" : ""}" data-n="${n}" style="--sw:${c};background:linear-gradient(135deg,${c},${d})">${n}</button>`).join("");
  $("#swatches").onclick = (e) => {
    const b = e.target.closest(".swatch"); if (!b) return;
    $$(".swatch").forEach((x) => x.classList.toggle("on", x === b));
    setVal("accent", b.dataset.n); applyLook();
  };
  for (const id of ["bgOpacity", "bgBlur", "glass"]) {
    const r = $("#" + id);
    r.value = S.cfg[id];
    r.oninput = () => { S.cfg[id] = +r.value; applyLook(); };
    r.onchange = () => setVal(id, +r.value);
  }
}
function applyLook() {
  const [, c, d] = accentOf(S.cfg.accent), st = document.documentElement.style;
  st.setProperty("--acc", c); st.setProperty("--acc-deep", d);
  st.setProperty("--glass", (S.cfg.glass / 100).toFixed(2));
  const want = S.bgUrl || "../Images/ui/nightmare.webm";
  const isVideo = /\.(webm|mp4)(\?|$)/i.test(want);
  const img = $("#bg"), vid = $("#bgv"), fr = $("#bgFreeze");
  const el = isVideo ? vid : img;
  if (el.dataset.src !== want) { el.dataset.src = want; el.src = want; }
  (isVideo ? img : vid).style.display = "none";
  if (isVideo) { img.removeAttribute("src"); delete img.dataset.src; }
  if (!isVideo) { vid.pause(); vid.removeAttribute("src"); delete vid.dataset.src; vid.load(); }
  el.style.display = "";
  for (const x of [img, vid, fr]) {
    x.style.opacity = (S.cfg.bgOpacity / 100).toFixed(2);
    x.style.filter = `blur(${S.cfg.bgBlur}px)`;
  }
  const still = !+S.cfg.bgAnimate;
  if (isVideo) {
    fr.style.display = "none"; img.onload = null;
    still ? vid.pause() : vid.play().catch(() => {});
  } else if (still) {
    const draw = () => {
      fr.width = innerWidth; fr.height = innerHeight;
      const g = fr.getContext("2d"), r = Math.max(fr.width / img.naturalWidth, fr.height / img.naturalHeight);
      const w = img.naturalWidth * r, h = img.naturalHeight * r;
      g.drawImage(img, (fr.width - w) / 2, (fr.height - h) / 2, w, h);
      fr.style.display = "block"; img.style.visibility = "hidden";
    };
    img.complete && img.naturalWidth ? draw() : (img.onload = draw);
  } else { fr.style.display = "none"; img.style.visibility = ""; img.onload = null; }
  $("#bgName").textContent = S.bgName || "Blood Moon";
}

function buildTrail() {
  const bar = $("#trail");
  bar.style.setProperty("--rooms", total);
}
function setDepth(depth) {
  const d = Math.max(0, Math.min(total, +depth || 0));
  $("#trailFill").style.width = (d / total * 100).toFixed(2) + "%";
  $(".progress .boss").classList.toggle("on", d >= total);
  $("#depthText").innerHTML = d ? `Room <em>${d}</em> of ${total}` : "";
}

const RUN_TEXT = { idle: ["Idle", "Ready to farm"], running: ["Farming", "Farming dungeons"], paused: ["Paused", "Paused"], stopping: ["Stopping", "Finishing up"], stopped: ["Stopped", "Stopped"] };
function setRun(state) {
  run = state;
  document.body.dataset.run = state;
  $("#pillText").textContent = RUN_TEXT[state][0];
  $("#heroTitle").textContent = state === "running" && isIC() ? "Climbing Infinity Castle" : state === "running" && isFool() ? "Hunting in Summer Hunt" : state === "running" && isPortal() ? "Portals: " + portalWhat() : state === "running" && isMisty() ? "Playing Misty Village" : state === "running" && isNightmare() ? (+S.cfg.nightmareKind ? "Nightmare: Survival Mode" : "Climbing Heaven's Stadium") : state === "running" && isLegend() ? "Legend: " + (S.cfg.legendWorld || "Magic Hills (Elf Invasion)") + " stage " + (+S.cfg.legendStage || 1) : state === "running" && isRaid() ? "Raid: " + (S.cfg.raidWorld || "Sacred Planet") + " raid " + (+S.cfg.raidAct || 1) : RUN_TEXT[state][1];
  $(".controls .btn.go").lastChild.textContent = state === "running" ? "Farming…" : state === "paused" ? "Paused" : "Start farming";
  $(".controls [data-cmd=pause]").lastChild.textContent = state === "paused" ? "Resume" : "Pause";
}

function logLine(time, msg) {
  const el = $("#log"), atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
  const d = document.createElement("div");
  const t = msg.toLowerCase();
  d.className = /defeat|couldn't|wouldn't|can't|didn't|doesn't|won't|failed|lost|error|disconnect|stuck|only works|send logs|not seen|no .+ seen|not found/.test(t) ? "bad"
    : /curse|shrine|skipping|denied|no preferred|paused|screenshot/.test(t) ? "warn"
    : /victory|cleared|opened|saved|works|snapped/.test(t) ? "good" : "";
  d.innerHTML = `<span>${esc(time)}</span><span title="${esc(msg)}">${esc(msg)}</span>`;
  el.appendChild(d);
  while (el.children.length > 300) el.firstChild.remove();
  if (atEnd) el.scrollTop = el.scrollHeight;
}

function toast(msg, kind = "") {
  const t = document.createElement("div");
  t.className = "toast " + kind; t.textContent = msg;
  $("#toasts").appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 350); }, 2600);
}

function renderAll() {
  if (S.cfg.cfgAuto === undefined) S.cfg.cfgAuto = 1;
  spotMap = S.maps.includes(S.cfg.lastSpotMap) ? S.cfg.lastSpotMap : S.maps[0];
  for (const f of [bindToggles, renderOrder, renderTeams, renderUnits, renderBuild, initBuilder, renderSpotsPage, renderDungeon, renderSettings, renderLook, applyLook]) {
    try { f(); } catch (e) { console.error(e); send("jsError", { msg: (f.name || "?") + ": " + (e && e.message || e) }); }
  }
}

function buildCode(list) {
  const up = (n) => (n == -2 ? "auto" : n < 0 ? "max" : n);
  return "AA build: " + list.map((st) => st.kind === "prio" ? `T${st.slot}p${+st.prio || 1}` + (+st.units ? "n" + st.units : "") : st.kind === "auto" ? `Z${st.slot}` + (+st.units ? "n" + st.units : "") + (+st.manual ? "m" + (+st.count || 1) : "") : st.kind === "wait" ? `S${st.count}` : st.kind === "hordes" ? `H${+st.count === 3 ? "y" : "a"}` : st.kind === "charm" ? `C${st.slot}` + (+st.rep ? "e" + st.count : "") : st.kind === "walls" ? "L" + (+st.rep ? "e" + st.count : "") : st.kind === "yen" ? `Y${st.amount}` : st.kind === "buff" ? `B${st.slot}s${st.secs}` + (+st.pairs ? "p" : "") : isPair(st) ? `${st.kind === "wenda" ? "W" : "E"}${st.slot}` + (st.up ? "u" + up(st.up) : "") + (pairSecs(st) !== 30 ? "s" + pairSecs(st) : "") + (pairGap(st) !== 4 ? "g" + pairGap(st) : "") : st.kind === "ability"
    ? `A${st.slot}w${st.wave}` + (+st.units ? "n" + st.units : "") + (+st.every < 0 ? "a" : +st.every ? "e" + st.every : "")
    : st.kind === "place"
    ? `P${st.slot}x${st.count}` + (st.up ? "u" + up(st.up) : "") + (+st.hill ? "h" : "") + (+st.farm ? "f" : "") + (+st.near ? "r" + st.near + (+st.nearUnit > 1 ? "o" + st.nearUnit : "") : "")
    : `U${st.slot}` + (+st.units ? "n" + st.units : "") + `u${up(st.up)}`).join(" ");
}
function parseBuildCode(text) {
  const out = [];
  const mv = /^([PU])([1-6])(?:x(\d{1,2}))?(?:n(\d{1,2}))?(?:u(max|auto|\d{1,2}))?(h?)(f?)(?:r([1-6])(?:o(\d{1,2}))?)?$/i, ab = /^A([1-6])w(\d{1,3})(?:n(\d{1,2}))?(?:e(\d{1,2})|(a))?$/i;
  for (const tok of String(text).split(/[\s,]+/)) {
    let m;
    if ((m = /^([EW])([1-6])(?:u(max|auto|\d{1,2}))?(?:s(\d{2,3}))?(?:g(\d{1,2}))?$/i.exec(tok))) { out.push({ kind: m[1].toUpperCase() === "W" ? "wenda" : "erwin", slot: +m[2], count: 4, up: m[3] ? (m[3].toLowerCase() === "max" ? -1 : m[3].toLowerCase() === "auto" ? -2 : Math.min(10, +m[3])) : 0, secs: m[4] ? Math.max(10, Math.min(120, +m[4])) : 30, gap: m[5] ? Math.max(1, Math.min(30, +m[5])) : 4 }); continue; }
    if ((m = /^T([1-6])p([1-9]|1[01])(?:n(\d{1,2}))?$/i.exec(tok))) { out.push({ kind: "prio", slot: +m[1], count: +m[2], prio: +m[2], up: 0, units: Math.min(20, +m[3] || 0) }); continue; }
    if ((m = /^Z([1-6])(?:n(\d{1,2}))?(?:m(\d{1,3}))?$/i.exec(tok))) { out.push(m[3] ? { kind: "auto", slot: +m[1], count: Math.max(1, Math.min(999, +m[3])), up: 0, units: Math.min(20, +m[2] || 0), manual: 1 } : { kind: "auto", slot: +m[1], count: 1, up: 0, units: Math.min(20, +m[2] || 0) }); continue; }
    if ((m = /^H([ay])$/i.exec(tok))) { out.push({ kind: "hordes", slot: 1, count: m[1].toLowerCase() === "y" ? 3 : 2, up: 0, units: 0 }); continue; }
    if ((m = /^L(?:e(\d{1,4}))?$/i.exec(tok))) { out.push({ kind: "walls", slot: 1, count: m[1] ? Math.max(1, Math.min(3600, +m[1])) : 30, up: 0, units: 0, rep: m[1] ? 1 : 0 }); continue; }
    if ((m = /^C([1-3])(?:e(\d{1,4}))?$/i.exec(tok))) { out.push({ kind: "charm", slot: +m[1], count: m[2] ? Math.max(1, Math.min(3600, +m[2])) : 30, up: 0, units: 0, rep: m[2] ? 1 : 0 }); continue; }
    if ((m = /^S(\d{1,4})$/i.exec(tok))) { if (+m[1] > 0) out.push({ kind: "wait", slot: 1, count: Math.min(3600, +m[1]), up: 0, units: 0 }); continue; }
    if ((m = /^Y(\d{1,6})$/i.exec(tok))) { if (+m[1] > 0) out.push({ kind: "yen", slot: 1, count: 1, up: 0, amount: +m[1] }); continue; }
    if ((m = /^B([1-6])s(\d{2,3})(p?)$/i.exec(tok))) { out.push({ kind: "buff", slot: +m[1], count: 1, up: 0, secs: Math.max(10, Math.min(120, +m[2])), pairs: m[3] ? 1 : 0 }); continue; }
    if ((m = ab.exec(tok))) { out.push({ kind: "ability", slot: +m[1], count: 1, up: 0, wave: Math.max(1, +m[2]), units: Math.min(20, +m[3] || 0), every: m[5] ? -1 : Math.min(50, +m[4] || 0) }); continue; }
    if (!(m = mv.exec(tok))) continue;
    const kind = m[1].toUpperCase() === "P" ? "place" : "upgrade";
    const up = m[5] ? (m[5].toLowerCase() === "max" ? -1 : m[5].toLowerCase() === "auto" ? -2 : Math.min(10, +m[5])) : 0;
    if (kind === "upgrade" && !up) continue;
    out.push({ kind, slot: +m[2], count: kind === "place" ? Math.min(S.maxCount || 6, +m[3] || 1) : 1, up, units: kind === "upgrade" ? Math.min(20, +m[4] || 0) : 0, hill: kind === "place" && m[6] ? 1 : 0, farm: kind === "place" && m[7] ? 1 : 0, near: kind === "place" && m[8] ? +m[8] : 0, nearUnit: Math.max(1, Math.min(20, +m[9] || 1)) });
  }
  return out.slice(0, 100);
}

function modal(title, bodyHtml, okText, onOk, cancelText = "Cancel", onCancel = null) {
  $("#modal")?.remove();
  const m = document.createElement("div");
  m.id = "modal";
  m.innerHTML = `<div class="pane dialog" role="dialog" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${bodyHtml}
    <div class="row end"><button class="btn" data-x="cancel">${esc(cancelText)}</button><button class="btn acc" data-x="ok">${esc(okText)}</button></div></div>`;
  document.body.appendChild(m);
  const close = () => { m.remove(); document.removeEventListener("keydown", key); };
  const key = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", key);
  m.addEventListener("click", (e) => {
    const t = e.target.closest(".toggle");
    if (t) { e.preventDefault(); $(".switch", t).classList.toggle("on"); return; }
    const b = e.target.closest("[data-x]");
    if (b && b.dataset.x === "cancel") { close(); if (onCancel) onCancel(); }
    else if (e.target === m) close();
    else if (b && b.dataset.x === "ok" && onOk(m) !== false) close();
  });
  $('[data-x="ok"]', m).focus();
}

$("#bCopy").onclick = () => {
  if (!S || !S.cfg.build.length) return toast("Add some steps first", "bad");
  send("copyText", { text: buildCode(S.cfg.build) });
  toast("Build code copied. Paste it to a friend", "good");
};
$("#bPaste").onclick = () => send("pasteBuild");

const HOVER_TIP = document.createElement("div");
HOVER_TIP.id = "hoverTip";
document.body.appendChild(HOVER_TIP);
document.addEventListener("mouseover", (e) => {
  const t = e.target.closest("[data-tip]");
  if (!t || !t.dataset.tip || document.body.classList.contains("dragging")) { HOVER_TIP.classList.remove("show"); return; }
  HOVER_TIP.textContent = t.dataset.tip;
  HOVER_TIP.classList.add("show");
  const r = t.getBoundingClientRect(), w = HOVER_TIP.offsetWidth, h = HOVER_TIP.offsetHeight;
  let y = r.top - h - 8;
  if (y < 6) y = r.bottom + 8;
  const x = Math.max(6, Math.min(document.documentElement.clientWidth - w - 6, r.left + r.width / 2 - w / 2));
  HOVER_TIP.style.left = x + "px"; HOVER_TIP.style.top = y + "px";
});
document.addEventListener("mousedown", () => HOVER_TIP.classList.remove("show"));

function showCtab(id) {
  $$("#customTabs .tteam").forEach((b) => b.classList.toggle("on", b.dataset.ctab === id));
  $$("#p-custom .ctab").forEach((c) => c.classList.toggle("on", c.dataset.ctab === id));
  try { localStorage.setItem("ctab", id); } catch (e) {}
}
$("#customTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-ctab]"); if (b) showCtab(b.dataset.ctab); });
try { const t = localStorage.getItem("ctab"); if (t === "debug") showCtab(t); } catch (e) {}

const DBG_STEPS = [
  ["Focus Roblox", "Brings Roblox to the front and puts the pointer in the middle of the game (400, 300)"],
  ["Zoom all the way in", "25 mouse-wheel notches up: first person"],
  ["Click the middle", "Then closes a player's profile if the click opened one"],
  ["Read the minimap arrow", "Which way the camera faces, and how many degrees off up"],
  ["Turn to face up", "Holds an arrow key (or moves the mouse when the keys don't turn it) until the arrow points up"],
  ["Straighten exactly", "Taps the arrow keys until the arrow is within Close enough. Runs here even with Straighten the camera off"],
  ["Tilt down (drag down)", "Moves the pointer down to 400, 400: zoomed in, that tilts the camera down"],
  ["Zoom back out", "20 mouse-wheel notches down, pointer back to 400, 300"],
  ["Clean up", "Closes a unit's menu or a player's profile the click opened"],
];
const DBG_WHOLE = [
  ["lineup", "Camera line-up", "Steps 1-9 as the macro runs them (Straighten only if it's on), up to 3 tries"],
  ["tp", "Teleport to spawn", "Opens the game's Settings, finds Teleport to Spawn and clicks it"],
  ["tplineup", "Teleport, then line up", "Exactly what happens before each round's walk"],
];
const DBG_NIGHTMARE = [
  ["nmcam", "Camera start", "What each floor does first: holds W 2 s to walk off the heart, turns the camera up and straightens it (Straighten only if it's on), teleports to spawn, then zooms in and drags down"],
  ["nmdef", "Place defenses", "Places the defense items switched on in ModeConfig > Nightmare on the enemy path, the way the macro does before the start vote"],
  ["nmwallsee", "Show Wall spots", "Finds the white floor lines the way the Walls do and marks them over Roblox for 10 s: green dots are the lines it sees, yellow numbers are the Wall spots in the order they're used. It picks a Wall up (7) to read the lines and lets go after the marks; nothing is clicked. Saves the picture in Logs\\nm_walls_….bmp"],
  ["nmwall", "Place Walls only", "Marks the Wall spots for 3 s, then puts your Walls down on them the way the macro does (even with Wall off in ModeConfig). The result says which spots worked: \"ok\" went down, \"x\" stayed in hand"],
  ["nmfunnelsee", "Show funnel plan", "Reads the floor grid at spawn and walked left (then teleports back), works out the funnel and marks it over Roblox for 15 s. Nothing is placed. Small squares: white = a Wall can go, red, green = the map's walls, pink = the path, grey = not read, dark blue = under a panel. Yellow numbers: the planned Walls (1 first), blue O: the way left open, orange ?: a gap it can't close. Pictures in Logs\\nm_funnel_….bmp"],
  ["nmfunnel", "Place Funnel Walls", "Builds the funnel the way the macro does before the start vote (even with Funnel Walls off): walks left, places what it can there, teleports back and places the rest. Each Wall is checked on the Wall card's count"],
  ["nmrot", "Rotation test", "Picks up the Rotation tests item (Decoy unless you pick another above), over its first spot (the middle with none), presses R 4 times (a full turn) 1 s apart and lets go with Q: nothing is placed. Says whether the item in hand looked different after each press, and saves a picture before and after each one in Logs\\nm_rot_….bmp"],
  ["nmrotplace", "Place on my spots (turned)", "Puts the Rotation tests item (above) on all its spots from My defense spots, in order, pressing R for each spot's turn first, the way the build order's Walls step and Use my spots do. The log has each spot"],
  ["nmnext", "Click Next Floor", "Clicks it once and moves the pointer off it, then reads the \"Waiting for Players\" count to show whether the vote went in"],
];
let dbgNext = 1, dbgSlow = false;
try { dbgSlow = localStorage.getItem("dbgSlow") === "1"; } catch (e) {}

function renderDbg() {
  const row = (key, n, name, sub) => `<div class="item" data-dbg="${key}"><span class="num">${n}</span>
    <span class="txt">${esc(name)}<small>${esc(sub)}</small><span class="res"></span></span>
    <button class="dbg-go" title="Run this" aria-label="Run ${esc(name)}">${icon("play")}</button></div>`;
  $("#dbgSteps").innerHTML = DBG_STEPS.map((s, i) => row(i + 1, i + 1, s[0], s[1])).join("");
  $("#dbgWhole").innerHTML = DBG_WHOLE.map((w) => row(w[0], icon("camera"), w[1], w[2])).join("");
  $("#dbgNightmare").innerHTML = DBG_NIGHTMARE.map((w) => row(w[0], icon("crosshair"), w[1], w[2])).join("");
  $$("#dbgWhole .num .i, #dbgNightmare .num .i").forEach((i) => { i.style.width = i.style.height = "13px"; });
  $(".switch", $("#dbgSlow")).classList.toggle("on", dbgSlow);
  dbgMarkNext();
}
function dbgMarkNext() {
  $("#dbgNextN").textContent = dbgNext;
  $$("#dbgSteps .item").forEach((it) => it.classList.toggle("next", +it.dataset.dbg === dbgNext));
}
function dbgRun(steps) { send("dbg", { what: "steps", steps, gap: steps.length > 1 && dbgSlow ? 1500 : 0 }); }
$("#dbgSteps").addEventListener("click", (e) => { const b = e.target.closest(".dbg-go"); if (b) dbgRun([+b.closest(".item").dataset.dbg]); });
$("#dbgWhole").addEventListener("click", (e) => { const b = e.target.closest(".dbg-go"); if (b) send("dbg", { what: b.closest(".item").dataset.dbg }); });
let dbgRotItem = "Decoy";
try { const v = localStorage.getItem("dbgRotItem"); if (NM_SPOT_ITEMS.includes(v)) dbgRotItem = v; } catch (e) {}
$("#dbgRotItem").innerHTML = NM_SPOT_ITEMS.map((n) => `<option ${n === dbgRotItem ? "selected" : ""}>${esc(n)}</option>`).join("");
$("#dbgRotItem").onchange = (e) => { dbgRotItem = e.target.value; try { localStorage.setItem("dbgRotItem", dbgRotItem); } catch (er) {} };
$("#dbgNightmare").addEventListener("click", (e) => { const b = e.target.closest(".dbg-go"); if (b) send("dbg", { what: b.closest(".item").dataset.dbg, item: dbgRotItem }); });
$("#dbgAll").addEventListener("click", () => dbgRun(DBG_STEPS.map((_, i) => i + 1)));
$("#dbgNext").addEventListener("click", () => dbgRun([dbgNext]));
$("#dbgClear").addEventListener("click", () => { dbgNext = 1; renderDbg(); });
$("#dbgSlow").addEventListener("click", (e) => {
  e.preventDefault();
  dbgSlow = !dbgSlow;
  $(".switch", $("#dbgSlow")).classList.toggle("on", dbgSlow);
  try { localStorage.setItem("dbgSlow", dbgSlow ? "1" : "0"); } catch (er) {}
});
function dbgShow(list, key, state, text) {
  const it = $(`${list} .item[data-dbg="${key}"]`);
  if (!it) return;
  it.classList.remove("run", "ok", "bad");
  it.classList.add(state);
  $(".res", it).textContent = state === "run" ? "Running…" : text || "";
}
renderDbg();

window.ui = {
  gridBg(url) { S.gridBg = url; renderGridEd(); renderNmPathEd(); renderNmSpotsEd(); toast("Game picture taken", "good"); },
  init(state) {
    S = state;
    $("#ver").textContent = "Custom";
    renderAll();
    buildTrail(); setDepth(0);
    (S.logs || []).forEach((l) => logLine(l[0], l[1]));
    let page = "dash"; try { page = localStorage.getItem("page") || "dash"; } catch (e) {}
    showPage(PAGES.some((p) => p[0] === page) || page === "look" ? page : "dash");
    ui.roblox(S.hasRoblox);
    document.body.classList.toggle("fool-units", (S.maxCount || 6) > 6);
    if (S.stats) ui.stats(S.stats);
    ui.loot(S.loot);
    ui.remnants(S.remnantsAll);
    ui.pearls(S.pearls);
    ui.nmLoot(S.nmLoot);
    setRun(S.run || "idle");
  },
  log(time, msg) { logLine(time, msg); },
  timers(list) { heroTimers = (list || []).map(([name, left, gap, n]) => ({ name, due: Date.now() + Math.max(0, +left || 0), gap: +gap || 0, n: +n || 0 })); renderHeroTimers(); },
  step(text) { $("#heroStep").innerHTML = text ? "<b>" + esc(text.charAt(0).toUpperCase() + text.slice(1)) + "</b>" : ""; },
  status(state) { setRun(state); },
  stats(o) {
    $("#sRuns").textContent = o.runs;
    $("#sRate").textContent = o.wins + o.losses ? Math.round(o.wins / (o.wins + o.losses) * 100) + "%" : "–";
    $("#sRooms").textContent = o.rooms;
    $("#sChests").textContent = o.chests;
    $("#sClears").textContent = o.inf ? (+o.infBest || "–") : o.ic ? o.floors : o.dungeons;
    $("#sClears").nextElementSibling.textContent = o.inf ? "Best wave" : o.ic ? "Floors" : "Dungeons";
    $("#sHour").textContent = o.perHour;
    $("#heroTime").textContent = o.elapsed ? `${o.wins} won, ${o.losses} lost. Running for ${o.elapsed}` : "";
  },
  loot(list) {
    const el = $("#loot");
    if (!el) return;
    if (!el.onwheel) el.onwheel = (e) => { if (!e.deltaX) { el.scrollLeft += e.deltaY; e.preventDefault(); } };
    el.innerHTML = list && list.length
      ? list.map(([n, c]) => `<span class="chip-l">${esc(n)}<b>×${Number(c).toLocaleString()}</b></span>`).join("")
      : '<span class="loot-none">Nothing yet. What your chests give shows up here</span>';
  },
  remnants(n) {
    const b = $("#lootAll b");
    if (b) b.textContent = Number(n || 0).toLocaleString();
  },
  pearls(o) {
    if (!o) return;
    const fmt = (n) => Number(n || 0).toLocaleString();
    $("#sPearls").textContent = fmt(o.session);
    $("#sPearlLast").textContent = +o.last > 0 ? "+" + fmt(o.last) : (+o.rounds || +o.missed) ? "not read" : "–";
    const b = $("#pearlAll b");
    if (b) b.textContent = fmt(o.all);
  },
  nmLoot(o) {
    if (!o) return;
    const fmt = (n) => Number(n || 0).toLocaleString();
    const c = $("#candyAll b"), t = $("#ticketAll b");
    if (c) c.textContent = fmt(o.candy);
    if (t) t.textContent = fmt(o.ticket);
    $("#nmCandy").textContent = fmt(o.sCandy);
    $("#nmTicket").textContent = fmt(o.sTicket);
  },
  map(name, depth, tot, floor, cleared, label, diff) {
    if (+tot && +tot !== total) { total = +tot; buildTrail(); }
    const known = name && name !== "Unknown";
    $("#mapName").textContent = known ? name : "Unknown map";
    $("#mapNote").textContent = known ? "" : "Reading the map name…";
    const ic = (floor !== undefined && floor !== null && floor !== "") || !!label;
    $(".progress").style.display = ic ? "none" : "";
    $(".trail-head").style.marginBottom = ic ? "0" : "";
    if (label) $("#depthText").innerHTML = label;
    else if (ic) $("#depthText").innerHTML = (diff ? `<span class="diff ${diff === "Hard" ? "hard" : ""}">${esc(diff)}</span>` : "")
      + `Floor <em>${+floor > 0 ? +floor : "–"}</em>${+cleared ? ` · ${+cleared} cleared` : ""}`;
    else setDepth(depth);
  },
  toast(msg, kind) { toast(msg, kind); },
  roblox(on) { document.body.classList.toggle("has-roblox", !!on); },
  units(slots, build, max) {
    S.cfg.slots = slots; S.cfg.build = build; S.maxCount = +max || 6;
    document.body.classList.toggle("fool-units", S.maxCount > 6);
    builderState();
    renderUnits(); renderBuild();
  },
  teams(info) { S.teams = info; renderTeams(); renderBuild(); },
  spots(map, list, walkKind, walkText) {
    if (map !== spotMap) return;
    const el = $("#spotList");
    el.innerHTML = list.length ? list.map((p, i) => `
      <div class="item drag" data-i="${i}"><span class="grip">${icon("grip-vertical")}</span><span class="num">${i + 1}</span><span class="txt">x ${p[0]}, y ${p[1]}</span>
        <span class="acts"><button class="del" data-a="del" aria-label="Remove">${icon("x")}</button></span>
      </div>`).join("")
      : `<div class="empty">No spots for ${esc(map)}. The placement pattern does the work.</div>`;
    el.onclick = (e) => {
      const b = e.target.closest("button[data-a]"); if (!b) return;
      send("spotEdit", { map: spotMap, i: +b.closest(".item").dataset.i + 1, a: b.dataset.a });
    };
    sortable(el, (from, to) => send("spotMove", { map: spotMap, from: from + 1, to: to + 1 }));
    const w = $("#walkInfo");
    w.className = "walk " + walkKind;
    $("span", w).textContent = walkText;
  },
  refresh(state) {
    S = state;
    renderAll();
    if ($(".page.on")?.id === "p-spots") send("spots", { map: spotMap });
  },
  importAsk(from, parts) {
    const rows = parts.map((p) => `<label class="toggle" data-id="${p.id}"><span>${esc(p.label)}<small>${esc(p.detail)}</small></span><i class="switch ${p.on ? "on" : ""}"></i></label>`).join("");
    modal("Import settings", `<p class="sub">From ${esc(from)}. Your current settings are replaced for what you pick.</p><div class="list scroll" style="max-height:400px">${rows}</div>`, "Import", (m) => {
      const picked = $$(".toggle", m).filter((t) => $(".switch", t).classList.contains("on")).map((t) => t.dataset.id);
      if (!picked.length) { toast("Pick at least one thing to import", "bad"); return false; }
      send("importDo", { parts: picked });
    });
  },
  pasteSpots(text) {
    const got = nmSetupFromCode(text);
    if (!got) return modal("Paste a setup code", `<p class="sub">Paste the code here with Ctrl+V. It starts with "AA spots"</p>
      <textarea id="spotCodeIn" spellcheck="false" placeholder="AA spots (Floor 40): Wall=400,300,1;420,300|Decoy=380,250"></textarea>`, "Next", (m) => {
        const t = $("#spotCodeIn", m).value;
        if (!nmSetupFromCode(t)) { toast('That isn\'t a setup code. It starts with "AA spots"', "bad"); return false; }
        setTimeout(() => ui.pasteSpots(t), 0);
      }), setTimeout(() => $("#spotCodeIn")?.focus(), 30);
    const list = NM_SPOT_ITEMS.filter((n) => got.all[n].length).map((n, i) => {
      const turned = got.all[n].filter((p) => p[2]).length;
      return `<div class="item sm"><span class="num">${i + 1}</span><span class="txt">${esc(n)}: ${got.all[n].length} spot${got.all[n].length === 1 ? "" : "s"}${turned ? ` (${turned} turned)` : ""}</span></div>`;
    }).join("");
    const mine = NM_SPOT_ITEMS.reduce((t, k) => t + nmSpotsGet()[k].length, 0);
    modal("Use this setup?", `<p class="sub">${mine ? `Its spots replace your ${mine} spot${mine === 1 ? "" : "s"}.` : "You have no spots yet."} Type a name to keep it in Saved setups too (leave it empty to just use it).</p>
      <div class="list scroll" style="max-height:200px">${list}</div>
      <input type="text" id="spotCodeName" maxlength="24" style="width:100%;margin-top:8px" placeholder="Name (optional)" value="${esc(got.name)}">`, "Use it", (m) => {
      const name = $("#spotCodeName", m).value.replace(/[~:|=,;]/g, " ").trim().slice(0, 24);
      if (name) {
        const all = nmSetups(), at = all.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
        if (at >= 0) all[at] = { name, txt: got.txt };
        else if (all.length >= NM_SETUP_MAX) { toast(`You have ${NM_SETUP_MAX} saved setups: delete one first, or leave the name empty`, "bad"); return false; }
        else all.push({ name, txt: got.txt });
        nmSetupsSave(all);
      }
      setVal("nmSpots", got.txt); nmSel = -1; renderNmSpotsEd();
      toast(name ? `Setup "${name}" pasted and saved` : "Setup pasted", "good");
    });
  },
  pasteBuild(text) {
    const steps = /aa build/i.test(text || "") ? parseBuildCode(text) : [];
    if (!steps.length) return modal("Paste a build code", `<p class="sub">Paste the code here with Ctrl+V. It starts with "AA build:"</p>
      <textarea id="codeIn" spellcheck="false" placeholder="AA build: P1x2u2 P6x1umax"></textarea>`, "Next", (m) => {
        const t = $("#codeIn", m).value;
        if (!parseBuildCode(t).length) { toast('That isn\'t a build code. It starts with "AA build:"', "bad"); return false; }
        setTimeout(() => ui.pasteBuild(/aa build/i.test(t) ? t : "AA build: " + t), 0);
      }), setTimeout(() => $("#codeIn")?.focus(), 30);
    const list = steps.map((st, i) => `<div class="item sm"><span class="num">${i + 1}</span><span class="txt">${esc(stepText(st))}</span></div>`).join("");
    const mine = S.cfg.build.length;
    modal("Use this build order?", `<p class="sub">${mine ? `It replaces your ${mine} step${mine === 1 ? "" : "s"}.` : "Your build order is empty."}</p><div class="list scroll" style="max-height:250px">${list}</div>`, "Use it", () => {
      S.cfg.build.length = 0; S.cfg.build.push(...steps);
      send("build", { steps: S.cfg.build }); renderBuild(); buildOn();
      toast(`Build order set: ${steps.length} step${steps.length === 1 ? "" : "s"}`, "good");
    });
  },
  bg(url, name) { S.bgUrl = url; S.bgName = name; applyLook(); },
  set(key, value) { S.cfg[key] = value; },
  dbgBusy(on) { document.body.classList.toggle("dbg-busy", !!+on); },
  dbgStep(n, state, text) {
    dbgShow("#dbgSteps", n, state, text);
    if (state !== "run") { dbgNext = +n % DBG_STEPS.length + 1; dbgMarkNext(); }
  },
  dbgWhole(what, state, text) { dbgShow(DBG_NIGHTMARE.some((w) => w[0] === what) ? "#dbgNightmare" : "#dbgWhole", what, state, text); },
};

fillIcons();
buildRail();
send("ready");

if (!host) setTimeout(() => window.ui.init(window.DEMO || {
  version: "3.0", maps: ["Ant Kingdom", "Snowy Town", "Unknown"], patterns: ["Spiral", "Circle", "Grid", "Random", "Line"],
  roomKeys: ["Rare_Chest", "Chest", "Hoard", "Shop", "Shrine", "Boss", "None"], roomNames: ["Rare chest", "Chest", "Hoard", "Shop", "Shrine", "Boss", "(nothing)"],
  curses: ["Flying", "Wind", "Money", "Health", "Exploding", "Shielding", "Regen"], speeds: ["Super fast (1s)", "Fast (1.5s)"],
  upNames: ["no upgrades", "upgrade each 1 time", "upgrade each to max"], upValues: [0, 1, -1], hasRoblox: false,
  cfg: { slots: Array.from({ length: 6 }, (_, i) => ({ on: i < 5 ? 1 : 0, count: 2, prio: i + 1, up: 1, limit: 0, hill: 0, farm: 0 })), pattern: "Spiral", retries: 3,
    build: [], route: ["Rare_Chest", "Chest", "Shop", "Hoard", "Shrine", "Boss"], curseRank: ["Flying", "Money", "Health", "Shielding", "Regen", "Wind", "Exploding"],
    foolMatch: 0, foolImg: 0, foolFreeze: 80, foolCards: [], skipWorst: 5, denyShrine: { Burst: 0, Armor: 0, Chaos: 1, Vamparism: 0, Frenzy: 0, Eruption: 0, Vitality: 0 }, placeSpeed: 1, accent: "Nightmare", bgOpacity: 70, bgBlur: 0, glass: 60, bgAnimate: 1, orderOn: 1, orderRepeat: 1, order: [{ mode: "Dungeon", mins: 120 }, { mode: "Fool's Hunt", mins: 120 }] },
}), 50);
