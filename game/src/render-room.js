// render-room.js — the one room, in a single frame: a Victorian glasshouse at dusk.
// Every puzzle object is drawn where it can be clicked, and changes as it is solved:
// the fountain drains, lights bloom with power, the painting opens at nine,
// the prism writes its code on the tiles, and each door lock visibly surrenders.

import { PAL, rr, fillRR, strokeRR, circle, ring, line, text, shadowText, glow, leaf, plant, padlock } from "./render-kit.js";
import { HOTSPOTS } from "./puzzles.js";
import { currentObjective } from "./state.js";

const OBJECTIVE_SPOT = { drawer: "desk", rug: "rug", cabinet: "cabinet", vent: "vent",
  drain: "valve", power: "generator", clock: "clock", prism: "telescope", locks: "door", escape: "door" };

export function drawRoom(ctx, state, t) {
  drawSkyAndGlass(ctx, state, t);
  drawFloorAndRug(ctx, state);
  drawRoseWindow(ctx, state, t);
  drawPainting(ctx, state);
  drawClock(ctx, state, t);
  drawDesk(ctx, state);
  drawCabinetAndVent(ctx, state);
  drawFountain(ctx, state, t);
  drawTelescope(ctx, state, t);
  drawDoorWithThreeLocks(ctx, state, t);
  drawGenerator(ctx, state, t);
  drawPlantsAndLights(ctx, state, t);
  drawHoverAndHint(ctx, state, t);
  drawParticles(ctx, state);
  vignette(ctx);
}

function drawSkyAndGlass(ctx, state, t) {
  const sky = ctx.createLinearGradient(0, 40, 0, 580);
  sky.addColorStop(0, "#2c2a55"); sky.addColorStop(0.45, "#6b4470");
  sky.addColorStop(0.78, "#c96f4a"); sky.addColorStop(1, "#e8a35c");
  ctx.fillStyle = sky; ctx.fillRect(0, 40, 1280, 540);
  // stars + moon
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % 1280, y = 55 + ((i * 97) % 210);
    circle(ctx, x, y, i % 5 === 0 ? 1.8 : 1.1, `rgba(255,244,214,${0.35 + 0.3 * Math.sin(t * 0.002 + i)})`);
  }
  glow(ctx, 1130, 105, 70, "rgba(255,240,200,.35)");
  circle(ctx, 1130, 105, 26, "#f6ead0"); circle(ctx, 1119, 97, 22, "#57456e");
  // distant garden silhouette
  ctx.fillStyle = "#22392a";
  ctx.beginPath(); ctx.moveTo(0, 520);
  for (let x = 0; x <= 1280; x += 80) ctx.quadraticCurveTo(x + 40, 470 - ((x * 7) % 60), x + 80, 520);
  ctx.lineTo(1280, 580); ctx.lineTo(0, 580); ctx.closePath(); ctx.fill();
  // glasshouse arches + mullions
  ctx.strokeStyle = "rgba(20,36,26,.9)"; ctx.lineWidth = 10;
  for (const cx of [180, 480, 780, 1080]) {
    ctx.beginPath(); ctx.arc(cx, 560, 300, Math.PI, Math.PI * 2); ctx.stroke();
  }
  ctx.lineWidth = 5; ctx.strokeStyle = "rgba(20,36,26,.75)";
  for (let x = 40; x < 1280; x += 120) line(ctx, x, 70, x, 565, "rgba(20,36,26,.55)", 4);
  for (const y of [190, 320, 450]) line(ctx, 0, y, 1280, y, "rgba(20,36,26,.45)", 4);
  // warm interior wash
  const wash = ctx.createLinearGradient(0, 40, 0, 630);
  wash.addColorStop(0, "rgba(255,190,100,.05)"); wash.addColorStop(1, "rgba(20,40,26,.28)");
  ctx.fillStyle = wash; ctx.fillRect(0, 40, 1280, 590);
}

function drawFloorAndRug(ctx, state) {
  const floor = ctx.createLinearGradient(0, 555, 0, 632);
  floor.addColorStop(0, "#4c3a26"); floor.addColorStop(1, "#2e2114");
  ctx.fillStyle = floor; ctx.fillRect(0, 555, 1280, 77);
  for (let i = 0; i < 16; i++) {  // perspective tile seams
    line(ctx, i * 86 - 60, 632, i * 80 + 30, 555, "rgba(0,0,0,.35)", 2);
  }
  line(ctx, 0, 582, 1280, 582, "rgba(0,0,0,.3)", 2);
  line(ctx, 0, 608, 1280, 608, "rgba(0,0,0,.3)", 2);
  // rug with curled corner + the brass glint (clue hidden in plain sight)
  fillRR(ctx, 452, 572, 336, 52, 8, "#6e2f2a");
  strokeRR(ctx, 462, 580, 316, 36, 6, "#c9973f", 2);
  for (let i = 0; i < 7; i++) {
    ctx.save(); ctx.translate(492 + i * 44, 598); ctx.rotate(Math.PI / 4);
    fillRR(ctx, -8, -8, 16, 16, 2, i % 2 ? "#8a4632" : "#c9973f"); ctx.restore();
  }
  ctx.beginPath(); ctx.moveTo(742, 572); ctx.quadraticCurveTo(790, 560, 788, 596);
  ctx.quadraticCurveTo(762, 588, 742, 596); ctx.closePath();
  ctx.fillStyle = "#8a4632"; ctx.fill();
  if (!state.flags.rug) {
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.005);
    glow(ctx, 758, 586, 26, `rgba(255,215,110,${0.5 * pulse})`);
    text(ctx, "✦", 758, 586, 20, "#ffe9a3");
  }
  if (state.flags.codeSeen) {  // prism code written on the tiles
    shadowText(ctx, "4 · 7 · 2 · 9", 700, 612, 30, "#ffd9f2");
  }
}

function drawRoseWindow(ctx, state, t) {
  const cx = 680, cy = 204;
  glow(ctx, cx, cy, 130, state.flags.power ? "rgba(255,200,110,.30)" : "rgba(180,160,255,.16)");
  const petalColours = ["#c96f4a", "#7a5aa8", "#3a7a6b", "#c9973f", "#a84a6b", "#4a6ba8"];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, -52, 20, 34, 0, 0, Math.PI * 2);
    ctx.fillStyle = petalColours[i % petalColours.length] + "cc"; ctx.fill();
    ctx.strokeStyle = "#16241b"; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
  }
  circle(ctx, cx, cy, 34, "#e8a35c"); ring(ctx, cx, cy, 34, "#16241b", 4);
  ring(ctx, cx, cy, 88, "#16241b", 7); ring(ctx, cx, cy, 96, PAL.brassDark, 3);
  text(ctx, "☀", cx, cy + 1, 34, "#5a3410");
  if (state.flags.codeSeen) text(ctx, "4 7 2 9", cx, cy + 112, 17, "#ffd9f2");
}

function drawPainting(ctx, state) {
  const f = state.flags;
  fillRR(ctx, 282, 134, 204, 158, 6, "#5a3d16");
  fillRR(ctx, 292, 144, 184, 138, 4, f.clockNine ? "#241a30" : "#2e4055");
  if (f.clockNine) {  // swung open: compartment shelves, prism taken or waiting
    fillRR(ctx, 300, 152, 168, 122, 4, "#241a30");
    for (let i = 0; i < 3; i++) {
      fillRR(ctx, 312, 186 + i * 34, 144, 6, 3, "#5a3d16");
      for (let j = 0; j < 4; j++)
        fillRR(ctx, 320 + j * 36, 164 + i * 34, 24, 22, 3, ["#4a6b4a", "#7a4a3a", "#6e5a35", "#3a5570"][(i + j) % 4]);
    }
    if (!f.prism) { glow(ctx, 384, 213, 55, "rgba(190,170,255,.5)"); text(ctx, "◆", 384, 213, 44, "#d8ccff"); }
    else text(ctx, "prism taken ✓", 384, 166, 14, "#c9b8ff");
    ctx.save(); ctx.translate(292, 144); ctx.transform(1, 0, -0.14, 1, 0, 0);
    fillRR(ctx, -64, 0, 64, 138, 4, "#2e4055");
    strokeRR(ctx, -64, 0, 64, 138, 4, "#5a3d16", 4);
    text(ctx, "☀", -32, 34, 24, "#f0c66d"); text(ctx, "☾", -32, 70, 24, "#e8e2cc");
    text(ctx, "★", -32, 106, 24, "#ffe9a3");
    ctx.restore();
  } else {
    // sun moon star over a tiny glasshouse — the dial order, in plain sight
    glow(ctx, 340, 190, 42, "rgba(255,200,90,.45)"); circle(ctx, 340, 190, 19, "#f0c66d");
    text(ctx, "☀", 340, 191, 26, "#7a4a10");
    circle(ctx, 396, 186, 15, "#e8e2cc"); circle(ctx, 389, 181, 13, "#2e4055");
    text(ctx, "★", 444, 190, 30, "#ffe9a3");
    ctx.strokeStyle = "#9db8a4"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(384, 282, 58, Math.PI, Math.PI * 2); ctx.stroke();
    line(ctx, 326, 282, 442, 282, "#9db8a4", 3);
    text(ctx, "SUN · MOON · STAR", 384, 262, 15, PAL.cream);
  }
  text(ctx, "“The Keeper's Order”", 336, 306, 14, "#d8c9a3");
}

function drawClock(ctx, state, t) {
  const x = 66, y = 118;
  fillRR(ctx, x, y, 118, 446, 10, "#4a2f18");
  strokeRR(ctx, x, y, 118, 446, 10, "#2a1a0a", 3);
  fillRR(ctx, x + 10, y + 10, 98, 120, 8, "#5d3d20");
  circle(ctx, x + 59, y + 70, 46, PAL.paper); ring(ctx, x + 59, y + 70, 46, PAL.brass, 5);
  for (let h = 1; h <= 12; h++) {
    const a = h * Math.PI / 6 - Math.PI / 2;
    text(ctx, String(h), x + 59 + Math.cos(a) * 35, y + 70 + Math.sin(a) * 35, 12, "#4a3418");
  }
  const hourA = (state.clockHour % 12) * Math.PI / 6 - Math.PI / 2;
  line(ctx, x + 59, y + 70, x + 59 + Math.cos(hourA) * 26, y + 70 + Math.sin(hourA) * 26, "#241806", 5);
  line(ctx, x + 59, y + 70, x + 59, y + 70 - 38, "#241806", 3);  // minute hand at twelve
  circle(ctx, x + 59, y + 70, 5, PAL.brass);
  text(ctx, state.flags.clockNine ? "NINE ✓" : "the ninth bell", x + 59, y + 146, 14,
    state.flags.clockNine ? "#8dffb0" : "#d8c9a3");
  // pendulum cabinet
  fillRR(ctx, x + 16, y + 168, 86, 210, 8, "rgba(20,30,24,.85)");
  strokeRR(ctx, x + 16, y + 168, 86, 210, 8, PAL.brassDark, 2);
  const swing = Math.sin(t * 0.0022) * 26;
  line(ctx, x + 59, y + 180, x + 59 + swing, y + 330, PAL.brass, 3);
  circle(ctx, x + 59 + swing, y + 342, 17, PAL.brassLight);
  ring(ctx, x + 59 + swing, y + 342, 17, PAL.brassDark, 2);
  fillRR(ctx, x + 8, y + 392, 102, 42, 6, "#3a2412");
  text(ctx, "EST. 1897", x + 59, y + 413, 13, "#c9a86a");
}

function drawDesk(ctx, state) {
  const f = state.flags;
  fillRR(ctx, 224, 452, 214, 18, 4, "#6b4423");            // top
  fillRR(ctx, 234, 470, 194, 84, 4, "#54341a");            // body
  fillRR(ctx, 248, 482, 166, 34, 4, f.drawer ? "#2e1c0e" : "#6b4423");  // drawer
  strokeRR(ctx, 248, 482, 166, 34, 4, "#33200e", 2);
  if (f.drawer) text(ctx, "drawer open — searched ✓", 331, 499, 13, "#c9a86a");
  else circle(ctx, 331, 499, 6, PAL.brassLight);
  fillRR(ctx, 248, 524, 166, 22, 4, "#4a2f18");
  for (const lx of [240, 408]) fillRR(ctx, lx, 548, 14, 20, 3, "#3a2412");
  // on the desk: lamp, books, seed packets, teacup
  glow(ctx, 262, 414, 58, state.flags.power ? "rgba(255,205,110,.55)" : "rgba(255,205,110,.18)");
  line(ctx, 262, 452, 262, 420, PAL.brassDark, 5);
  ctx.beginPath(); ctx.moveTo(238, 422); ctx.lineTo(286, 422); ctx.lineTo(274, 398); ctx.lineTo(250, 398);
  ctx.closePath(); ctx.fillStyle = state.flags.power ? "#f0c66d" : "#8a7a55"; ctx.fill();
  const bookColours = ["#7a3a2e", "#2e5a4a", "#4a3a6b"];
  bookColours.forEach((c, i) => fillRR(ctx, 352 + i * 4, 434 - i * 13, 62 - i * 6, 12, 2, c));
  fillRR(ctx, 298, 438, 40, 14, 2, PAL.paper);
  text(ctx, "seeds", 318, 445, 10, "#6b5a35");
  circle(ctx, 420, 444, 9, "#e8e2cc"); ring(ctx, 429, 444, 5, "#e8e2cc", 2);
}

function drawCabinetAndVent(ctx, state) {
  const f = state.flags;
  // vent above cabinet
  fillRR(ctx, 452, 238, 112, 92, 6, f.vent ? "#26332b" : "#3d4a42");
  strokeRR(ctx, 452, 238, 112, 92, 6, "#1c2620", 3);
  if (!f.vent) {
    for (let i = 0; i < 5; i++) fillRR(ctx, 464, 252 + i * 15, 88, 7, 3, "#5a6b60");
    for (const [sx, sy] of [[462, 248], [554, 248], [462, 320], [554, 320]]) {
      circle(ctx, sx, sy, 5, "#c8ccd2"); line(ctx, sx - 3, sy, sx + 3, sy, "#555", 2);
    }
  } else {
    for (let i = 0; i < 3; i++) line(ctx, 466, 258 + i * 24, 550, 258 + i * 24, "#141c16", 7);
    ctx.save(); ctx.translate(452, 238); ctx.transform(1, 0, 0.22, 1, 0, 0);
    fillRR(ctx, -34, 6, 34, 80, 4, "#5a6b60");
    for (let i = 0; i < 4; i++) fillRR(ctx, -29, 16 + i * 18, 24, 6, 3, "#33423a");
    ctx.restore();
    text(ctx, "vent open ✓", 514, 284, 14, "#b8d8c0");
  }
  // seed cabinet
  fillRR(ctx, 452, 356, 112, 204, 8, "#274435");
  strokeRR(ctx, 452, 356, 112, 204, 8, "#14231a", 3);
  fillRR(ctx, 462, 366, 92, 120, 6, f.cabinet ? "#101a13" : "rgba(160,200,180,.28)");
  if (f.cabinet) {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
      fillRR(ctx, 470 + c * 28, 376 + r * 36, 22, 28, 3, ["#6e5a35", "#4a6b4a", "#7a4a3a"][(r + c) % 3]);
    text(ctx, "SEEDS · open ✓", 508, 506, 14, "#8dffb0");
  } else {
    for (let r = 0; r < 3; r++) line(ctx, 462, 406 + r * 40, 554, 406 + r * 40, "rgba(20,36,26,.6)", 3);
    padlock(ctx, 508, 512, 0.85, false, "#5a7a5e");
    text(ctx, "SEEDS", 508, 344, 14, "#c9d8c9");
  }
  plant(ctx, 508, 356, 0.8, performance.now(), 2);
  fillRR(ctx, 488, 344, 40, 18, 4, "#8a4a2e");
}

function drawFountain(ctx, state, t) {
  const f = state.flags, cx = 682;
  fillRR(ctx, cx - 98, 516, 196, 54, 10, "#71857a");
  strokeRR(ctx, cx - 98, 516, 196, 54, 10, "#33423a", 3);
  ctx.beginPath(); ctx.ellipse(cx, 520, 92, 20, 0, 0, Math.PI * 2);
  ctx.fillStyle = f.drained ? "#3d4a42" : "#1e4a5a"; ctx.fill();
  if (!f.drained) {
    ctx.beginPath(); ctx.ellipse(cx, 518, 80, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(120,200,230,.35)"; ctx.fill();
    for (const [lx, ly] of [[cx - 52, 516], [cx + 40, 522], [cx - 8, 526]]) {
      ctx.beginPath(); ctx.ellipse(lx, ly, 15, 6, 0.3, 0, Math.PI * 2);
      ctx.fillStyle = "#3a7a4c"; ctx.fill();
    }
    text(ctx, "✿", cx + 40, 516, 16, "#ffb3d9");
  } else if (!f.fountainLoot) {
    glow(ctx, cx, 520, 44, "rgba(160,230,255,.45)");
    text(ctx, "⚿  ⚙", cx, 520, 26, "#ffe9a3");
  } else text(ctx, "drained", cx, 520, 14, "#9db8a4");
  // central column + falling water
  fillRR(ctx, cx - 10, 452, 20, 66, 6, "#6b7d70");
  ctx.beginPath(); ctx.ellipse(cx, 452, 42, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#7d9184"; ctx.fill();
  circle(ctx, cx, 432, 11, PAL.brassLight);
  if (!f.drained) {
    ctx.strokeStyle = "rgba(170,225,255,.75)"; ctx.lineWidth = 2.4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * 7, 440);
      ctx.quadraticCurveTo(cx + i * 26, 478, cx + i * 34, 516); ctx.stroke();
    }
    const drip = (t * 0.06) % 60;
    circle(ctx, cx - 60 + drip, 516, 2.4, "rgba(200,240,255,.8)");
  }
  // valve wheel
  const vx = 789, vy = 503;
  ring(ctx, vx, vy, 27, f.oiled ? PAL.red : "#7a4a3a", 7);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + (f.drained ? 0.8 : 0);
    line(ctx, vx, vy, vx + Math.cos(a) * 25, vy + Math.sin(a) * 25, f.oiled ? PAL.red : "#7a4a3a", 5);
  }
  circle(ctx, vx, vy, 7, PAL.brass);
  text(ctx, f.drained ? "drained ✓" : f.oiled ? "turn me" : "rusted valve", vx, vy + 44, 13,
    f.drained ? "#8dffb0" : "#e8d9b0");
}

function drawTelescope(ctx, state, t) {
  const f = state.flags;
  line(ctx, 852, 470, 826, 566, "#4a3418", 6);
  line(ctx, 852, 470, 880, 566, "#4a3418", 6);
  line(ctx, 852, 470, 852, 566, "#5d4420", 5);
  ctx.save(); ctx.translate(852, 440); ctx.rotate(-0.62);
  fillRR(ctx, -16, -78, 32, 96, 10, "#8a6a35");
  fillRR(ctx, -20, -88, 40, 18, 6, PAL.brassLight);
  fillRR(ctx, -11, 14, 22, 26, 6, "#5d4420");
  ctx.restore();
  circle(ctx, 852, 470, 10, PAL.brass);
  if (f.prismPlaced || f.codeSeen) {
    // rainbow beam from prism mount to the floor code
    const grad = ctx.createLinearGradient(838, 420, 700, 600);
    grad.addColorStop(0, "rgba(255,160,190,.85)"); grad.addColorStop(0.5, "rgba(160,230,255,.8)");
    grad.addColorStop(1, "rgba(200,180,255,.85)");
    ctx.beginPath(); ctx.moveTo(838, 414); ctx.lineTo(650, 606); ctx.lineTo(756, 618); ctx.closePath();
    ctx.fillStyle = grad; ctx.globalAlpha = 0.5 + 0.12 * Math.sin(t * 0.004); ctx.fill(); ctx.globalAlpha = 1;
    text(ctx, "◆", 838, 414, 38, "#e6dcff");
  } else {
    ring(ctx, 838, 414, 13, "rgba(220,210,255,.65)", 2);
    text(ctx, "prism mount", 838, 388, 12, "#cfc4e8");
  }
}

function drawDoorWithThreeLocks(ctx, state, t) {
  const f = state.flags;
  // arched double door
  ctx.beginPath();
  ctx.moveTo(884, 562); ctx.lineTo(884, 230);
  ctx.quadraticCurveTo(884, 140, 964, 140);
  ctx.quadraticCurveTo(1044, 140, 1044, 230);
  ctx.lineTo(1044, 562); ctx.closePath();
  const doorGrad = ctx.createLinearGradient(884, 140, 1044, 562);
  doorGrad.addColorStop(0, "#31543c"); doorGrad.addColorStop(1, "#1d3a28");
  ctx.fillStyle = doorGrad; ctx.fill();
  ctx.strokeStyle = PAL.brassDark; ctx.lineWidth = 6; ctx.stroke();
  line(ctx, 964, 148, 964, 562, "rgba(0,0,0,.45)", 4);
  for (const px of [904, 984]) for (const py of [190, 300, 470]) {
    strokeRR(ctx, px, py, 44, 84, 18, "rgba(240,198,109,.5)", 2);
    ctx.beginPath(); ctx.ellipse(px + 22, py + 42, 13, 30, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(190,220,255,.20)"; ctx.fill();
  }
  text(ctx, "✦  THE WAY OUT  ✦", 964, 168, 15, PAL.brassLight);
  // LOCK 1 — chain + padlock across the left leaf
  ctx.strokeStyle = f.lockChain ? "rgba(160,160,168,.45)" : "#c8ccd2"; ctx.lineWidth = 6;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  if (f.lockChain) { ctx.moveTo(884, 372); ctx.quadraticCurveTo(930, 440, 884, 500); }
  else { ctx.moveTo(884, 356); ctx.lineTo(964, 396); ctx.moveTo(884, 436); ctx.lineTo(964, 396); }
  ctx.stroke(); ctx.setLineDash([]);
  padlock(ctx, 912, 402, 1.45, f.lockChain, f.lockChain ? "#5a7a5e" : "#8a6a35");
  text(ctx, f.lockChain ? "1 · CHAIN ✓" : "1 · CHAIN", 912, 456, 13, f.lockChain ? "#8dffb0" : PAL.cream);
  // LOCK 3 — symbol dial on the right leaf
  glow(ctx, 984, 370, 62, "rgba(255,200,90,.22)");
  circle(ctx, 984, 370, 52, "#2a1f10"); ring(ctx, 984, 370, 52, PAL.brass, 6);
  ring(ctx, 984, 370, 38, PAL.brassDark, 3);
  const symbols = ["☀", "☾", "★", "❧"];
  state.dialRings.forEach((sym, i) => {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
    const sx = 984 + Math.cos(a) * 31, sy = 370 + Math.sin(a) * 31;
    circle(ctx, sx, sy, 15, f.lockDial ? "#35684a" : "#f4e8c8");
    text(ctx, symbols[sym], sx, sy + 1, 19, f.lockDial ? "#eaffea" : "#4a3418");
  });
  circle(ctx, 984, 370, 11, f.gearIn ? PAL.brassLight : "#55504a");
  text(ctx, f.gearIn ? "⚙" : "?", 984, 371, 15, "#241806");
  text(ctx, f.lockDial ? "3 · DIAL ✓" : "3 · DIAL", 1002, 456, 13, f.lockDial ? "#8dffb0" : PAL.cream);
  // LOCK 2 — keypad on the wall beside the door
  fillRR(ctx, 1058, 302, 84, 146, 10, "#1c2620");
  strokeRR(ctx, 1058, 302, 84, 146, 10, f.power ? PAL.brass : "#3d4a42", 3);
  fillRR(ctx, 1068, 312, 64, 30, 5, f.lockKeypad ? "#1e5a34" : f.power ? "#0e2a1e" : "#11161a");
  text(ctx, f.lockKeypad ? "OPEN ✓" : f.power ? (state.keypadEntry.padEnd(4, "·")) : "no power",
    1100, 328, f.power ? 17 : 12, f.lockKeypad ? "#8dffb0" : "#7dffc4");
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const bx = 1070 + c * 22, by = 350 + r * 24;
    fillRR(ctx, bx, by, 18, 19, 4, f.power ? "#33423a" : "#232a26");
    text(ctx, "123456789C0E"[r * 3 + c], bx + 9, by + 10, 11, f.power ? PAL.cream : "#5a6b60");
  }
  text(ctx, f.lockKeypad ? "KEYPAD ✓" : "2 · KEYPAD", 1100, 464, 13, f.lockKeypad ? "#8dffb0" : PAL.cream);
  if (f.lockChain && f.lockKeypad && f.lockDial) {
    glow(ctx, 964, 350, 150, `rgba(255,230,160,${0.35 + 0.15 * Math.sin(t * 0.005)})`);
    shadowText(ctx, "ALL LOCKS OPEN — CLICK THE DOOR", 964, 596, 19, "#ffe9a3");
  }
}

function drawGenerator(ctx, state, t) {
  const f = state.flags;
  fillRR(ctx, 1162, 430, 104, 130, 10, "#3d4a42");
  strokeRR(ctx, 1162, 430, 104, 130, 10, "#1c2620", 3);
  fillRR(ctx, 1174, 444, 80, 52, 6, "#26332b");
  for (let i = 0; i < 4; i++) line(ctx, 1182, 456 + i * 11, 1246, 456 + i * 11, "#141c16", 5);
  circle(ctx, 1192, 522, 13, f.fuseIn ? "#7dffc4" : "#141c16");
  ring(ctx, 1192, 522, 13, PAL.brass, 3);
  text(ctx, f.fuseIn ? "⚡" : "fuse", 1192, 523, f.fuseIn ? 15 : 10, f.fuseIn ? "#0e2a1e" : "#8a9a8e");
  // crank shaft
  circle(ctx, 1236, 522, 10, "#c8ccd2"); ring(ctx, 1236, 522, 10, "#555", 3);
  if (f.power) {
    const a = t * 0.01;
    line(ctx, 1236, 522, 1236 + Math.cos(a) * 22, 522 + Math.sin(a) * 22, "#c8ccd2", 5);
    circle(ctx, 1236 + Math.cos(a) * 22, 522 + Math.sin(a) * 22, 6, "#8a4a2e");
    glow(ctx, 1214, 470, 80, "rgba(255,220,130,.28)");
    text(ctx, "⚡ POWER ✓", 1214, 412, 15, "#8dffb0");
  } else text(ctx, "GENERATOR", 1214, 412, 13, "#c9d8c9");
}

function drawPlantsAndLights(ctx, state, t) {
  // hanging baskets
  for (const [hx, hy] of [[150, 92], [560, 76], [820, 88]]) {
    line(ctx, hx, 44, hx, hy, "rgba(0,0,0,.5)", 2);
    ctx.beginPath(); ctx.arc(hx, hy + 8, 30, 0, Math.PI); ctx.fillStyle = "#6b4423"; ctx.fill();
    for (let i = 0; i < 7; i++)
      leaf(ctx, hx - 24 + i * 8, hy + 16, 34 + (i % 3) * 12, Math.PI / 2 + (i - 3) * 0.32, i % 2 ? "#2c5f3e" : "#3a7a4c");
  }
  // floor plants + moonflowers
  plant(ctx, 204, 552, 1.05, t); fillRR(ctx, 180, 546, 48, 30, 6, "#8a4a2e");
  text(ctx, "✿ ✿", 204, 508, 18, "#f2e8ff");
  plant(ctx, 580, 560, 0.9, t, 1); fillRR(ctx, 558, 554, 44, 26, 5, "#6e3a24");
  // string lights once power is on
  if (state.flags.power) {
    ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, 96);
    ctx.quadraticCurveTo(640, 196, 1250, 92); ctx.stroke();
    for (let i = 0; i <= 22; i++) {
      const u = i / 22;
      const x = 30 + u * 1220, y = 96 + Math.sin(u * Math.PI) * 52 - u * 4;
      const colours = ["#ffd977", "#ffb3d9", "#9fe8ff", "#b8ffb0"];
      glow(ctx, x, y + 8, 20, "rgba(255,215,130,.4)");
      circle(ctx, x, y + 8, 5, colours[i % 4]);
    }
  }
  // fireflies
  for (let i = 0; i < 16; i++) {
    const x = (i * 211 + Math.sin(t * 0.0006 + i * 2) * 40 + 1280) % 1280;
    const y = 300 + ((i * 67) % 240) + Math.cos(t * 0.0009 + i) * 16;
    circle(ctx, x, y, 2.2, `rgba(255,240,170,${0.35 + 0.35 * Math.sin(t * 0.004 + i * 3)})`);
  }
}

function drawHoverAndHint(ctx, state, t) {
  const spot = HOTSPOTS.find(h => h.id === state.hover);
  if (spot && state.screen === "room" && !state.panel) {
    strokeRR(ctx, spot.x, spot.y, spot.w, spot.h, 10, "rgba(255,217,119,.9)", 3);
    const labelW = spot.label.length * 9 + 26;
    const lx = Math.min(1272 - labelW, Math.max(8, spot.x + spot.w / 2 - labelW / 2));
    const ly = Math.max(52, spot.y - 36);
    fillRR(ctx, lx, ly, labelW, 28, 8, "rgba(16,26,19,.92)");
    strokeRR(ctx, lx, ly, labelW, 28, 8, PAL.brass, 1.6);
    text(ctx, spot.label, lx + labelW / 2, ly + 15, 15, PAL.cream);
  }
  if (state.stallHint && state.screen === "room") {
    const id = OBJECTIVE_SPOT[currentObjective(state).id];
    const h = HOTSPOTS.find(s => s.id === id);
    if (h) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.006);
      strokeRR(ctx, h.x - 4, h.y - 4, h.w + 8, h.h + 8, 12, `rgba(159,232,255,${0.45 + pulse * 0.5})`, 3);
      text(ctx, "💡", h.x + h.w / 2, h.y - 16, 22, "#fff");
    }
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    circle(ctx, p.x, p.y, p.size, p.colour);
  }
  ctx.globalAlpha = 1;
}

function vignette(ctx) {
  const g = ctx.createRadialGradient(640, 340, 420, 640, 360, 860);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(4,10,6,.5)");
  ctx.fillStyle = g; ctx.fillRect(40, 40, 1200, 592);
}
