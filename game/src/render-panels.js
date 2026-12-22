// render-panels.js — title screen, close-up panels (keypad, clock, symbol dial,
// examine cards) and the dawn escape ending. Panels dim the room behind them so
// the room, locks and inventory stay readable in every screenshot.

import { PAL, fillRR, strokeRR, circle, ring, line, text, shadowText, glow, plant } from "./render-kit.js";
import { DIAL_SYMBOLS } from "./puzzles.js";
import { fmtTime } from "./render-hud.js";

export const PANEL = { x: 390, y: 120, w: 500, h: 440 };
export const CLOSE_BTN = { x: 826, y: 134, w: 44, h: 40 };
export const START_BTN = { x: 490, y: 520, w: 300, h: 62 };
export const AGAIN_BTN = { x: 490, y: 560, w: 300, h: 56 };
export function keypadButton(i) {  // i in 0..11, layout 123/456/789/C0E
  return { x: 520 + (i % 3) * 84, y: 292 + Math.floor(i / 3) * 58, w: 72, h: 50 };
}
export const CLOCK_MINUS = { x: 470, y: 430, w: 120, h: 54 };
export const CLOCK_PLUS = { x: 690, y: 430, w: 120, h: 54 };
export function dialRingButton(i) { return { x: 452 + i * 132, y: 300, w: 112, h: 150 }; }

function dim(ctx) { ctx.fillStyle = "rgba(6,12,8,.62)"; ctx.fillRect(0, 46, 1280, 586); }
function panelShell(ctx, title, subtitle) {
  dim(ctx);
  fillRR(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18, "#1a2b20");
  strokeRR(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18, PAL.brass, 3);
  strokeRR(ctx, PANEL.x + 10, PANEL.y + 10, PANEL.w - 20, PANEL.h - 20, 13, "rgba(201,151,63,.45)", 1.4);
  shadowText(ctx, title, 640, PANEL.y + 42, 27, PAL.brassLight);
  if (subtitle) text(ctx, subtitle, 640, PANEL.y + 76, 15, "#c9d8c9");
  fillRR(ctx, CLOSE_BTN.x, CLOSE_BTN.y, CLOSE_BTN.w, CLOSE_BTN.h, 10, "#3a2a1a");
  strokeRR(ctx, CLOSE_BTN.x, CLOSE_BTN.y, CLOSE_BTN.w, CLOSE_BTN.h, 10, PAL.brassDark, 1.6);
  text(ctx, "✕", CLOSE_BTN.x + 22, CLOSE_BTN.y + 21, 19, PAL.cream);
}
function bigButton(ctx, r, label, fill = "#35684a") {
  fillRR(ctx, r.x, r.y, r.w, r.h, 12, fill);
  strokeRR(ctx, r.x, r.y, r.w, r.h, 12, PAL.brassLight, 2);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 19, "#ffffff");
}

export function drawTitle(ctx, state, t) {
  dim(ctx);
  glow(ctx, 640, 250, 320, "rgba(255,200,110,.20)");
  text(ctx, "🔔", 640, 150, 54, "#fff");
  shadowText(ctx, "THE GLASSHOUSE", 640, 222, 56, PAL.cream);
  shadowText(ctx, "of the Ninth Bell", 640, 278, 40, PAL.brassLight);
  text(ctx, "An escape room in one lamplit room — three locks, one chain of clues.", 640, 330, 18, "#d8e6d8");
  const cards = [
    ["🔗", "CHAIN LOCK", "an iron key, wet\nfrom the fountain"],
    ["⌨", "KEYPAD LOCK", "a code written\nby split lamplight"],
    ["☀☾★", "SYMBOL DIAL", "the keeper's order,\npainted in plain sight"],
  ];
  cards.forEach(([icon, name, desc], i) => {
    const x = 330 + i * 220;
    fillRR(ctx, x, 362, 200, 132, 14, "rgba(26,43,32,.92)");
    strokeRR(ctx, x, 362, 200, 132, 14, PAL.brassDark, 2);
    text(ctx, icon, x + 100, 396, 30, "#fff");
    text(ctx, name, x + 100, 430, 16, PAL.brassLight);
    desc.split("\n").forEach((ln, j) => text(ctx, ln, x + 100, 456 + j * 20, 14, "#c9d8c9"));
  });
  bigButton(ctx, START_BTN, "▶  ENTER THE GLASSHOUSE");
  text(ctx, "Mouse: search & use items · Keys 1-9 inventory · H hint · M mute · R restart", 640, 612, 15, "#9db8a4");
}

export function drawKeypadPanel(ctx, state) {
  panelShell(ctx, "⌨  KEYPAD LOCK", "Four numbers. The room itself wrote them in light — if you split it.");
  fillRR(ctx, 520, 222, 240, 56, 10, "#0e2a1e");
  strokeRR(ctx, 520, 222, 240, 56, 10, "#7dffc4", 2);
  shadowText(ctx, state.keypadEntry.padEnd(4, "·").split("").join(" "), 640, 251, 34, "#7dffc4");
  "123456789C0E".split("").forEach((d, i) => {
    const r = keypadButton(i);
    bigButton(ctx, r, d === "E" ? "⏎" : d, d === "E" ? "#2e7a4a" : d === "C" ? "#7a3a2e" : "#2b4534");
  });
  text(ctx, state.flags.codeSeen ? "The tiles still remember: 4 · 7 · 2 · 9" : "No code yet — find where light can be split.",
    640, 536, 15, "#c9d8c9");
}

export function drawClockPanel(ctx, state) {
  panelShell(ctx, "🕰  GRANDFATHER CLOCK", "“When the hands kiss nine, the painting keeps no secret.”");
  circle(ctx, 640, 318, 86, PAL.paper); ring(ctx, 640, 318, 86, PAL.brass, 7);
  for (let h = 1; h <= 12; h++) {
    const a = h * Math.PI / 6 - Math.PI / 2;
    text(ctx, String(h), 640 + Math.cos(a) * 66, 318 + Math.sin(a) * 66, h === 9 ? 24 : 17,
      h === 9 ? "#b8452e" : "#4a3418");
  }
  const hourA = (state.clockHour % 12) * Math.PI / 6 - Math.PI / 2;
  line(ctx, 640, 318, 640 + Math.cos(hourA) * 50, 318 + Math.sin(hourA) * 50, "#241806", 8);
  line(ctx, 640, 318, 640, 318 - 72, "#241806", 5);
  circle(ctx, 640, 318, 8, PAL.brass);
  bigButton(ctx, CLOCK_MINUS, "− 1 hour");
  bigButton(ctx, CLOCK_PLUS, "+ 1 hour");
  text(ctx, `The clock shows ${state.clockHour}:00`, 640, 516, 17, PAL.cream);
  text(ctx, "Arrow keys ← → also turn the hands.", 640, 542, 14, "#9db8a4");
}

export function drawDialPanel(ctx, state) {
  panelShell(ctx, "☀☾★  SYMBOL DIAL", "Three rings. The painting above the desk remembers the order.");
  const symbols = ["☀", "☾", "★", "❧"];
  state.dialRings.forEach((sym, i) => {
    const r = dialRingButton(i);
    fillRR(ctx, r.x, r.y, r.w, r.h, 14, "#24382a");
    strokeRR(ctx, r.x, r.y, r.w, r.h, 14, PAL.brassDark, 2);
    text(ctx, "▲ click", r.x + r.w / 2, r.y + 24, 14, "#9db8a4");
    circle(ctx, r.x + r.w / 2, r.y + 78, 38, PAL.paper);
    ring(ctx, r.x + r.w / 2, r.y + 78, 38, PAL.brass, 4);
    text(ctx, symbols[sym], r.x + r.w / 2, r.y + 80, 42, "#4a3418");
    text(ctx, DIAL_SYMBOLS[sym], r.x + r.w / 2, r.y + 132, 16, PAL.brassLight);
  });
  text(ctx, `Dial reads ${state.dialRings.map(i => DIAL_SYMBOLS[i]).join(" · ")}`, 640, 492, 18, PAL.cream);
  text(ctx, "Keys 1 · 2 · 3 turn the rings too.", 640, 522, 14, "#9db8a4");
}

export function drawExaminePanel(ctx, state) {
  if (!state.examine) return;
  panelShell(ctx, state.examine.title, "");
  state.examine.lines.forEach((ln, i) =>
    text(ctx, ln, 640, 268 + i * 38, 18, i === 0 ? PAL.cream : "#c9d8c9"));
  text(ctx, "Click ✕ or press Esc to step back.", 640, 516, 14, "#9db8a4");
}

export function drawEscaped(ctx, state, t) {
  // dawn garden through the open door
  const sky = ctx.createLinearGradient(0, 40, 0, 632);
  sky.addColorStop(0, "#7ab8d8"); sky.addColorStop(0.55, "#f2d492"); sky.addColorStop(1, "#f7b267");
  ctx.fillStyle = sky; ctx.fillRect(0, 40, 1280, 592);
  glow(ctx, 640, 330, 300, "rgba(255,240,190,.75)");
  circle(ctx, 640, 330, 62, "#fff3cf");
  ctx.fillStyle = "#3a6b45";
  ctx.beginPath(); ctx.moveTo(0, 520);
  for (let x = 0; x <= 1280; x += 90) ctx.quadraticCurveTo(x + 45, 455 - ((x * 11) % 70), x + 90, 520);
  ctx.lineTo(1280, 632); ctx.lineTo(0, 632); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = (i * 149) % 1280, y = 545 + ((i * 53) % 70);
    text(ctx, i % 3 ? "✿" : "❀", x, y, 20, ["#ffb3d9", "#ffffff", "#ffd977"][i % 3]);
  }
  plant(ctx, 120, 600, 1.6, t); plant(ctx, 1160, 600, 1.6, t, 2);
  // open door frame silhouettes at the edges
  ctx.fillStyle = "#16241b";
  ctx.fillRect(0, 40, 118, 592); ctx.fillRect(1162, 40, 118, 592);
  for (const side of [0, 1]) {
    ctx.save();
    ctx.translate(side ? 1162 : 118, 40);
    ctx.transform(1, 0, side ? -0.10 : 0.10, 1, 0, 0);
    fillRR(ctx, side ? -76 : 0, 70, 76, 490, 8, "#1d3a28");
    strokeRR(ctx, side ? -76 : 0, 70, 76, 490, 8, PAL.brassDark, 3);
    for (let i = 0; i < 3; i++)
      strokeRR(ctx, (side ? -76 : 0) + 12, 96 + i * 150, 52, 118, 20, "rgba(240,198,109,.55)", 2);
    ctx.restore();
  }
  shadowText(ctx, "🌅  YOU ESCAPED AT DAWN", 640, 168, 46, "#ffffff");
  text(ctx, "Chain, keypad and symbol dial — all three surrendered to a chain of clues.", 640, 214, 18, "#3a3418");
  fillRR(ctx, 440, 252, 400, 250, 16, "rgba(20,32,24,.88)");
  strokeRR(ctx, 440, 252, 400, 250, 16, PAL.brass, 2.4);
  const rows = [
    ["⏱  Escape time", fmtTime(state.elapsed)],
    ["👆  Moves", String(state.moves)],
    ["💡  Hints used", String(state.hintsUsed)],
    ["★  Final score", String(state.score)],
    ["🏅  Rank", state.hintsUsed === 0 ? "Keeper of the Ninth Bell" : state.elapsed < 420 ? "Glasshouse Ghost" : "Dawn Walker"],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 478, 292 + i * 42, 18, "#c9d8c9", "left");
    text(ctx, v, 802, 292 + i * 42, 19, PAL.brassLight, "right");
  });
  bigButton(ctx, AGAIN_BTN, "↻  PLAY AGAIN");
}
