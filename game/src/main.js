// main.js — boot, render loop, mouse + keyboard input, hint/stall logic,
// and the ?shot= presets the maker used to take the entry screenshots
// (real renders of this same code, posed at real mid-game states).

import { freshState, ITEMS, currentObjective, give } from "./state.js";
import { HOTSPOTS, useHotspot, pressKeypad, turnClock, turnDialRing, itemBlurb } from "./puzzles.js";
import { drawRoom } from "./render-room.js";
import { drawHud, HINT_BTN, MUTE_BTN, RESTART_BTN, slotRect } from "./render-hud.js";
import { drawTitle, drawKeypadPanel, drawClockPanel, drawDialPanel, drawExaminePanel,
  drawEscaped, CLOSE_BTN, START_BTN, AGAIN_BTN, keypadButton, CLOCK_MINUS, CLOCK_PLUS,
  dialRingButton } from "./render-panels.js";
import { ensureAudio, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let state = freshState();
state.startedAt = performance.now();
state.lastProgressAt = performance.now();

function startGame() {
  const muted = state.muted;
  state = freshState();
  state.muted = muted;
  state.screen = "room";
  state.startedAt = performance.now();
  state.lastProgressAt = performance.now();
  ensureAudio(); sfx.chime(state);
}
function useHint() {
  if (state.screen !== "room") return;
  state.hintsUsed++;
  state.score = Math.max(0, state.score - 40);
  state.stallHint = true;
  state.message = `💡 ${currentObjective(state).hint}`;
  sfx.beep(state, 5);
}
function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return { x: (ev.clientX - rect.left) * 1280 / rect.width,
           y: (ev.clientY - rect.top) * 720 / rect.height };
}

canvas.addEventListener("mousemove", ev => {
  const { x, y } = canvasPos(ev);
  const spot = HOTSPOTS.find(h => inRect(x, y, h));
  state.hover = spot ? spot.id : null;
});
canvas.addEventListener("click", ev => {
  ensureAudio();
  const { x, y } = canvasPos(ev);
  if (state.screen === "title") { if (inRect(x, y, START_BTN)) startGame(); return; }
  if (state.screen === "escaped") { if (inRect(x, y, AGAIN_BTN)) startGame(); return; }
  if (inRect(x, y, HINT_BTN)) { useHint(); return; }
  if (inRect(x, y, MUTE_BTN)) { state.muted = !state.muted; return; }
  if (inRect(x, y, RESTART_BTN)) { startGame(); return; }
  if (state.panel) { panelClick(x, y); return; }
  for (let i = 0; i < state.inventory.length; i++) {
    if (inRect(x, y, slotRect(i))) {
      const id = state.inventory[i];
      state.selected = state.selected === id ? null : id;
      state.message = itemBlurb(id);
      sfx.click(state);
      return;
    }
  }
  const spot = HOTSPOTS.find(h => inRect(x, y, h));
  if (spot) useHotspot(state, spot.id);
});

function panelClick(x, y) {
  if (inRect(x, y, CLOSE_BTN)) { state.panel = null; sfx.click(state); return; }
  if (state.panel === "keypad") {
    "123456789C0E".split("").forEach((d, i) => {
      if (inRect(x, y, keypadButton(i))) pressKeypad(state, d);
    });
  } else if (state.panel === "clock") {
    if (inRect(x, y, CLOCK_MINUS)) turnClock(state, -1);
    if (inRect(x, y, CLOCK_PLUS)) turnClock(state, 1);
  } else if (state.panel === "dial") {
    for (let i = 0; i < 3; i++) if (inRect(x, y, dialRingButton(i))) turnDialRing(state, i);
  } else if (state.panel === "examine") {
    state.panel = null;
  }
}

window.addEventListener("keydown", ev => {
  ensureAudio();
  const k = ev.key;
  if (state.screen === "title" && (k === "Enter" || k === " ")) { startGame(); return; }
  if (state.screen === "escaped" && (k === "Enter" || k === "r" || k === "R")) { startGame(); return; }
  if (k === "Escape") { state.panel = null; state.selected = null; return; }
  if (k === "h" || k === "H") { useHint(); return; }
  if (k === "m" || k === "M") { state.muted = !state.muted; return; }
  if (k === "r" || k === "R") { startGame(); return; }
  if (state.panel === "keypad") {
    if (/^[0-9]$/.test(k)) pressKeypad(state, k);
    if (k === "Enter") pressKeypad(state, "E");
    if (k === "Backspace") pressKeypad(state, "C");
    return;
  }
  if (state.panel === "clock") {
    if (k === "ArrowLeft") turnClock(state, -1);
    if (k === "ArrowRight") turnClock(state, 1);
    return;
  }
  if (state.panel === "dial" && ["1", "2", "3"].includes(k)) { turnDialRing(state, Number(k) - 1); return; }
  if (/^[1-9]$/.test(k)) {
    const id = state.inventory[Number(k) - 1];
    if (id) { state.selected = state.selected === id ? null : id; state.message = itemBlurb(id); }
  }
});

// ---- screenshot presets: real states a player reaches, posed for the camera ----
function poseMidGame() {
  state.screen = "room";
  Object.assign(state.flags, { drawer: true, rug: true, cabinet: true, vent: true,
    oiled: true, drained: true, fountainLoot: true, fuseIn: true, power: true,
    clockNine: true, prism: true, prismPlaced: true, codeSeen: true, lockChain: true });
  state.clockHour = 9;
  ["screwdriver", "note", "brassKey", "fuse", "oil", "crank", "ironKey", "gear", "prism"]
    .forEach(id => give(state, id));
  state.elapsed = 247; state.score = 1420; state.moves = 31;
  state.message = "Chain lock open. The prism wrote 4 · 7 · 2 · 9 — keypad and dial remain.";
}
const shot = new URLSearchParams(location.search).get("shot");
if (shot === "cover") { poseMidGame(); state.selected = "gear"; }
if (shot === "keypad") { poseMidGame(); state.panel = "keypad"; state.keypadEntry = "47"; }
if (shot === "dial") { poseMidGame(); state.flags.gearIn = true; state.dialRings = [0, 1, 3];
  state.panel = "dial"; state.message = "Gear seated. SUN · MOON · … the painting knows the last symbol."; }
if (shot === "escaped") { poseMidGame();
  Object.assign(state.flags, { lockKeypad: true, gearIn: true, lockDial: true, doorOpen: true });
  state.screen = "escaped"; state.elapsed = 386; state.score = 1834; state.moves = 44; state.hintsUsed = 1; }

// ---- render loop ----
function frame(now) {
  if (state.screen === "room" && !shot) state.elapsed = (now - state.startedAt) / 1000;
  if (state.screen === "room" && now - state.lastProgressAt > 45000) state.stallHint = true;
  state.particles = state.particles.filter(p => p.life > 0);
  for (const p of state.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life -= p.decay; }

  ctx.save();
  if (state.shake > 0) { ctx.translate((Math.random() - 0.5) * state.shake, 0); state.shake *= 0.82; if (state.shake < 0.4) state.shake = 0; }
  ctx.fillStyle = "#14231a"; ctx.fillRect(-10, 0, 1300, 720);
  drawRoom(ctx, state, now);
  if (state.screen === "title") drawTitle(ctx, state, now);
  if (state.screen === "escaped") drawEscaped(ctx, state, now);
  if (state.panel === "keypad") drawKeypadPanel(ctx, state);
  if (state.panel === "clock") drawClockPanel(ctx, state);
  if (state.panel === "dial") drawDialPanel(ctx, state);
  if (state.panel === "examine") drawExaminePanel(ctx, state);
  drawHud(ctx, state);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,240,200,${state.flash * 0.35})`;
    ctx.fillRect(0, 0, 1280, 720);
    state.flash *= 0.9; if (state.flash < 0.02) state.flash = 0;
  }
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
