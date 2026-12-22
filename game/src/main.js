// The Clockmaker's Last Hour — a one-room point-and-click escape room.
// Everything is drawn in code on a single 1280x720 canvas; every sound is
// synthesised with WebAudio. No external assets, no network requests.
//
// The chain of the room (8 steps):
//   1. a brass key hides under the rug
//   2. it opens the desk drawer: a screwdriver and a note about the clock
//   3. matches wait in the coat pocket; the oil lamp wants lighting
//   4. lamplight lets you search the dark cabinet under the bench: an iron key
//   5. the screwdriver opens the grandfather clock's panel: a missing gear
//   6. the gear wakes the orrery; the planets align and name three symbols
//   7. the stopped clock (11:47) is the keypad code, hidden in plain sight
//   8. iron key + code + symbol dial open the door's three locks

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280, H = 720;

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  cv.style.width = Math.floor(W * s) + 'px';
  cv.style.height = Math.floor(H * s) + 'px';
}
addEventListener('resize', fit); fit();

// ---------------------------------------------------------------- state
const S = {
  started: false, won: false, panel: null, // null | 'door' | 'orrery' | 'note' | 'clock'
  t0: 0, elapsed: 0, hints: 0, sound: true,
  inv: [], sel: null,
  rug: false, drawer: false, coat: false, lamp: false, cabinet: false,
  clockPanel: false, gearIn: false, orreryDone: false,
  lockKey: false, lockCode: false, lockDial: false,
  code: '', dial: [0, 0, 0], shake: 0, doorAnim: 0, msg: '', msgT: 0,
  hover: null, mx: 0, my: 0,
};
const SYMBOLS = ['moon', 'star', 'sun', 'comet', 'ring', 'key'];
const DIAL_ANSWER = [0, 1, 2]; // moon, star, sun — as the orrery aligns them
const CODE_ANSWER = '1147';    // the minute the clock stopped

const ITEMS = {
  brassKey: { name: 'Brass key' },
  screwdriver: { name: 'Screwdriver' },
  matches: { name: 'Matches' },
  ironKey: { name: 'Iron key' },
  gear: { name: 'Brass gear' },
  note: { name: 'Folded note' },
};
function has(id) { return S.inv.includes(id); }
function give(id) { if (!has(id)) S.inv.push(id); }
function take(id) { S.inv = S.inv.filter(i => i !== id); if (S.sel === id) S.sel = null; }
function say(text) {
  S.msg = text; S.msgT = performance.now();
  if (statusEl) statusEl.textContent = text;
}

// ---------------------------------------------------------------- audio
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, dur, type = 'sine', vol = 0.12, when = 0, slide = 0) {
  if (!S.sound) return; const ac = audio(); if (!ac) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.08, when = 0, freq = 900) {
  if (!S.sound) return; const ac = audio(); if (!ac) return;
  const t = ac.currentTime + when;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(ac.destination); src.start(t);
}
const sfx = {
  click: () => tone(620, 0.06, 'triangle', 0.06),
  pickup: () => { tone(880, 0.1, 'sine', 0.1); tone(1318, 0.14, 'sine', 0.09, 0.07); },
  unlock: () => { noise(0.08, 0.12, 0, 2400); tone(196, 0.22, 'square', 0.05, 0.05); tone(392, 0.3, 'triangle', 0.1, 0.1); },
  denied: () => { tone(160, 0.16, 'square', 0.06); tone(140, 0.2, 'square', 0.06, 0.1); },
  beep: () => tone(1046, 0.07, 'sine', 0.07),
  tick: () => noise(0.03, 0.1, 0, 3200),
  creak: () => tone(90, 0.9, 'sawtooth', 0.035, 0, 60),
  match: () => { noise(0.25, 0.14, 0, 1800); noise(0.5, 0.05, 0.15, 500); },
  chime: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.7, 'sine', 0.09, i * 0.13)),
  win: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 1.1, 'triangle', 0.11, i * 0.16)),
  page: () => noise(0.18, 0.06, 0, 1200),
};

// ---------------------------------------------------------------- drawing helpers
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fill(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function circ(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function ell(x, y, rx, ry, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
function line(x1, y1, x2, y2, c, w = 2) {
  ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function grad(x, y, w, h, stops, vertical = true) {
  const g = vertical ? ctx.createLinearGradient(x, y, x, y + h) : ctx.createLinearGradient(x, y, x + w, y);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function glow(x, y, r, c, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
function text(str, x, y, size, c, align = 'left', font = 'Georgia, serif', weight = '') {
  ctx.fillStyle = c; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.fillText(str, x, y);
}
// deterministic speckle so wood grain / stars do not swim between frames
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- the room
// Scene band: y 54..632. HUD above, inventory below.
function drawRoom(now) {
  const t = now / 1000;
  // back wall: deep teal plaster with panel moulding
  grad(0, 54, W, 420, [[0, '#2c3a3a'], [0.6, '#243231'], [1, '#1c2827']]);
  const r = rng(7);
  ctx.fillStyle = 'rgba(255,240,210,0.025)';
  for (let i = 0; i < 260; i++) ctx.fillRect(r() * W, 54 + r() * 400, 2, 2);
  for (let x = 40; x < W; x += 160) { // wall panels
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2; ctx.strokeRect(x, 92, 128, 300);
    ctx.strokeStyle = 'rgba(255,235,200,0.05)'; ctx.strokeRect(x + 3, 95, 122, 294);
  }
  // wainscoting + skirting
  grad(0, 452, W, 30, [[0, '#3a2a1c'], [1, '#2b1f14']]);
  fill(0, 452, W, 4, '#543d26');
  for (let x = 24; x < W; x += 92) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.strokeRect(x, 458, 72, 18); }
  // floor: perspective planks
  grad(0, 482, W, 150, [[0, '#4a3420'], [1, '#2e1f12']]);
  for (let i = 0; i <= 14; i++) {
    const xTop = i * 92, xBot = 640 + (xTop - 640) * 1.55;
    line(xTop, 482, xBot, 632, 'rgba(0,0,0,0.4)', 2);
  }
  for (let i = 0; i < 6; i++) { const y = 482 + i * i * 6.4; line(0, y, W, y, 'rgba(0,0,0,0.3)', 2); }
  const r2 = rng(21);
  ctx.fillStyle = 'rgba(255,210,150,0.05)';
  for (let i = 0; i < 120; i++) ctx.fillRect(r2() * W, 486 + r2() * 140, 26, 2);

  drawWindow(t);
  drawPainting();
  drawClock(t);
  drawShelf();
  drawCoat();
  drawBench(t);
  drawDoor(t);
  drawRug();
  drawPlant(t);
  drawCat(t);
  // hanging Edison bulbs
  for (const [bx, by, ph] of [[300, 128, 0], [640, 112, 2], [980, 128, 4]]) {
    line(bx, 54, bx + Math.sin(t * 0.7 + ph) * 3, by - 16, '#191410', 2);
    const fx = bx + Math.sin(t * 0.7 + ph) * 3;
    circ(fx, by, 9, '#ffd98c'); circ(fx, by, 4.5, '#fff3d0');
    glow(fx, by, 120, 'rgba(255,190,90,0.55)', 0.34 + Math.sin(t * 7 + ph) * 0.02);
    fill(fx - 5, by - 17, 10, 7, '#3a2c1a');
  }
  // dust motes in the lamplight
  const r3 = rng(99);
  ctx.fillStyle = 'rgba(255,230,180,0.35)';
  for (let i = 0; i < 46; i++) {
    const x = (r3() * W + Math.sin(t * 0.24 + i) * 14 + W) % W;
    const y = 90 + ((r3() * 500 + t * (4 + (i % 5))) % 520);
    ctx.fillRect(x, y, 2, 2);
  }
  // vignette
  const v = ctx.createRadialGradient(640, 340, 380, 640, 340, 880);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,5,2,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 54, W, 578);
}

function drawWindow(t) {
  const x = 118, y = 104, w = 238, h = 348;
  // arch frame
  ctx.fillStyle = '#241809';
  ctx.beginPath();
  ctx.moveTo(x - 12, y + h); ctx.lineTo(x - 12, y + 90);
  ctx.arc(x + w / 2, y + 90, w / 2 + 12, Math.PI, 0);
  ctx.lineTo(x + w + 12, y + h); ctx.closePath(); ctx.fill();
  // dusk sky
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + 90);
  ctx.arc(x + w / 2, y + 90, w / 2, Math.PI, 0);
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.clip();
  grad(x, y - 30, w, h + 30, [[0, '#1d2a4a'], [0.45, '#4a3a5e'], [0.78, '#b45a3c'], [1, '#e08a4a']]);
  const rs = rng(5);
  for (let i = 0; i < 60; i++) {
    const sx = x + rs() * w, sy = y + rs() * 170;
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i * 1.7));
    circ(sx, sy, 1.4, '#ffeec9');
  }
  ctx.globalAlpha = 1;
  circ(x + 176, y + 74, 24, '#f4e8c8'); circ(x + 164, y + 66, 21, '#2c3358'); // crescent moon
  // rooftops + chimneys silhouette
  ctx.fillStyle = '#1a1426';
  ctx.beginPath(); ctx.moveTo(x, y + h);
  const roofs = [[0, 268], [46, 238], [84, 262], [120, 226], [158, 256], [196, 234], [238, 262]];
  for (const [rx, ry] of roofs) { ctx.lineTo(x + rx, y + ry); ctx.lineTo(x + rx + 20, y + ry); }
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  fill(x + 58, y + 214, 12, 30, '#1a1426'); fill(x + 168, y + 210, 12, 34, '#1a1426');
  const rw = rng(11);
  for (let i = 0; i < 26; i++) { // lit windows across the street
    ctx.fillStyle = rw() > 0.4 ? 'rgba(255,196,96,0.95)' : 'rgba(120,130,170,0.5)';
    ctx.fillRect(x + 8 + rw() * (w - 22), y + 262 + rw() * 72, 6, 8);
  }
  // clock tower far away
  fill(x + 196, y + 150, 26, 120, '#221a30');
  ctx.fillStyle = '#221a30';
  ctx.beginPath(); ctx.moveTo(x + 192, y + 152); ctx.lineTo(x + 209, y + 118); ctx.lineTo(x + 226, y + 152); ctx.fill();
  circ(x + 209, y + 172, 9, '#e8d9ae');
  line(x + 209, y + 172, x + 209, y + 165, '#33270f', 2); line(x + 209, y + 172, x + 214, y + 175, '#33270f', 2);
  ctx.restore();
  // muntins
  ctx.strokeStyle = '#241809'; ctx.lineWidth = 7;
  line(x + w / 2, y - 26, x + w / 2, y + h, '#241809', 7);
  line(x, y + 200, x + w, y + 200, '#241809', 7);
  line(x, y + 300, x + w, y + 300, '#241809', 7);
  ctx.beginPath(); ctx.arc(x + w / 2, y + 90, w / 2, Math.PI, 0); ctx.stroke();
  fill(x - 20, y + h, w + 40, 12, '#33240f'); // sill
  glow(x + w / 2, y + 210, 260, 'rgba(255,150,80,0.35)', 0.20);
}

function drawPainting() {
  const x = 712, y = 104, w = 216, h = 132;
  grad(x - 10, y - 10, w + 20, h + 20, [[0, '#8a6a2f'], [0.5, '#c9a24d'], [1, '#7a5c28']], false);
  grad(x, y, w, h, [[0, '#2a3a5c'], [0.62, '#7a5a6a'], [1, '#c97e4a']]);
  circ(x + 160, y + 40, 15, '#f0dfae');
  ctx.fillStyle = '#1c2438';
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 60, y + 66); ctx.lineTo(x + 120, y + h); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 80, y + h); ctx.lineTo(x + 150, y + 80); ctx.lineTo(x + w, y + h); ctx.fill();
  fill(x + 30, y + 52, 7, 34, '#141c2c'); circ(x + 33, y + 48, 5, '#ffd98c'); // lighthouse
  glow(x + 33, y + 48, 42, 'rgba(255,205,110,0.8)', 0.5);
  text('the harbour, before', x + w / 2, y + h + 24, 13, 'rgba(240,220,180,0.55)', 'center', 'Georgia, serif', 'italic');
}

function drawClock(t) {
  const x = 402, y = 108, w = 96;
  grad(x, y, w, 452, [[0, '#4c3319'], [0.5, '#5d3f20'], [1, '#3c2812']], false);
  ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, 452);
  // hood + face
  ctx.fillStyle = '#54391b';
  ctx.beginPath(); ctx.moveTo(x - 6, y + 34); ctx.arc(x + w / 2, y + 34, w / 2 + 6, Math.PI, 0); ctx.lineTo(x + w + 6, y + 34); ctx.fill();
  circ(x + w / 2, y + 2, 7, '#c9a24d');
  circ(x + w / 2, y + 72, 40, '#2a1a08'); circ(x + w / 2, y + 72, 36, '#efe3c2');
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    line(x + w / 2 + Math.sin(a) * 29, y + 72 - Math.cos(a) * 29,
         x + w / 2 + Math.sin(a) * 33, y + 72 - Math.cos(a) * 33, '#4a3517', i % 3 ? 2 : 3.5);
  }
  // hands stopped at 11:47 — the clue in plain sight
  const ha = (11 + 47 / 60) / 12 * Math.PI * 2, ma = 47 / 60 * Math.PI * 2;
  line(x + w / 2, y + 72, x + w / 2 + Math.sin(ha) * 19, y + 72 - Math.cos(ha) * 19, '#2c1e0c', 5);
  line(x + w / 2, y + 72, x + w / 2 + Math.sin(ma) * 28, y + 72 - Math.cos(ma) * 28, '#2c1e0c', 3.5);
  circ(x + w / 2, y + 72, 4, '#8a6a2f');
  text('TEMPUS FUGIT', x + w / 2, y + 128, 10, '#c9a24d', 'center');
  // glass trunk, pendulum (still: the clock has stopped), weights
  grad(x + 14, y + 146, w - 28, 236, [[0, '#1d1409'], [1, '#2c1e0e']]);
  ctx.strokeStyle = '#6a4a22'; ctx.lineWidth = 3; ctx.strokeRect(x + 14, y + 146, w - 28, 236);
  line(x + w / 2, y + 150, x + w / 2, y + 330, '#a8842f', 3);
  circ(x + w / 2, y + 344, 17, '#c9a24d'); circ(x + w / 2 - 5, y + 338, 6, '#e8cc7e');
  for (const wx of [x + 26, x + w - 26]) { line(wx, y + 150, wx, y + 268, '#7a6238', 2); rr(wx - 6, y + 268, 12, 44, 5); ctx.fillStyle = '#8a6a2f'; ctx.fill(); }
  ctx.fillStyle = 'rgba(200,225,255,0.07)';
  ctx.beginPath(); ctx.moveTo(x + 18, y + 380); ctx.lineTo(x + 44, y + 148); ctx.lineTo(x + 60, y + 148); ctx.lineTo(x + 34, y + 380); ctx.fill();
  // base panel (screwdriver opens it)
  grad(x + 10, y + 396, w - 20, 48, [[0, '#54391b'], [1, '#402a12']]);
  ctx.strokeStyle = '#2a1a08'; ctx.strokeRect(x + 10, y + 396, w - 20, 48);
  if (S.clockPanel) { fill(x + 16, y + 402, w - 32, 36, '#170f06'); }
  for (const [sx, sy] of [[x + 17, y + 403], [x + w - 17, y + 403], [x + 17, y + 437], [x + w - 17, y + 437]])
    { circ(sx, sy, 3, '#c9c2b2'); line(sx - 2, sy, sx + 2, sy, '#55504a', 1.4); }
  ell(x + w / 2, y + 462, 64, 10, 'rgba(0,0,0,0.35)');
}

function drawShelf() {
  const x = 528, y = 150, w = 150;
  grad(x, y, w, 322, [[0, '#3d2a16'], [1, '#2c1d0e']], false);
  const cols = ['#7a3b2e', '#2e5a4c', '#33506e', '#8a6a2f', '#5e3350', '#94422c', '#3c5a2e', '#6e4a2a'];
  const rb = rng(31);
  for (let s = 0; s < 3; s++) {
    const sy = y + 16 + s * 104;
    let bx = x + 10;
    while (bx < x + w - 22) {
      const bw = 11 + rb() * 9, bh = 62 + rb() * 24;
      if (rb() > 0.88) { bx += 16; continue; }
      fill(bx, sy + 84 - bh, bw, bh, cols[Math.floor(rb() * cols.length)]);
      fill(bx, sy + 84 - bh + 6, bw, 3, 'rgba(240,215,160,0.55)');
      fill(bx, sy + 84 - 12, bw, 3, 'rgba(240,215,160,0.4)');
      bx += bw + 2.5;
    }
    fill(x + 4, sy + 84, w - 8, 8, '#54391b');
  }
  // jars + hourglass on top shelf area
  circ(x + 118, y + 62, 13, 'rgba(190,220,230,0.35)');
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 30, y + 40); ctx.lineTo(x + 46, y + 40); ctx.lineTo(x + 38, y + 58); ctx.lineTo(x + 46, y + 76); ctx.lineTo(x + 30, y + 76); ctx.lineTo(x + 38, y + 58); ctx.closePath(); ctx.stroke();
  fill(x + 34, y + 66, 8, 8, '#e0b45c');
  ell(x + w / 2, y + 330, 86, 10, 'rgba(0,0,0,0.35)');
}

function drawCoat() {
  const x = 56;
  line(x, 560, x, 196, '#2c1d0e', 7);
  for (const [dx, dy] of [[-26, 560], [26, 560], [0, 566]]) line(x, 520, x + dx, dy, '#2c1d0e', 6);
  for (const a of [-0.9, -0.35, 0.35, 0.9]) line(x, 210, x + Math.sin(a) * 34, 210 - Math.cos(a) * 22, '#3d2a16', 5);
  // the coat
  ctx.fillStyle = '#4a3b52';
  ctx.beginPath();
  ctx.moveTo(x - 30, 226); ctx.quadraticCurveTo(x, 204, x + 30, 226);
  ctx.lineTo(x + 36, 430); ctx.quadraticCurveTo(x, 446, x - 36, 430); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d3045';
  ctx.beginPath(); ctx.moveTo(x - 30, 226); ctx.lineTo(x - 44, 380); ctx.lineTo(x - 28, 388); ctx.lineTo(x - 16, 250); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 30, 226); ctx.lineTo(x + 44, 380); ctx.lineTo(x + 28, 388); ctx.lineTo(x + 16, 250); ctx.fill();
  line(x, 232, x, 438, 'rgba(0,0,0,0.35)', 3);
  for (let i = 0; i < 4; i++) circ(x + 9, 272 + i * 42, 3.4, '#c9a24d');
  rr(x - 30, 368, 24, 26, 3); ctx.fillStyle = '#43354d'; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
  // scarf + hat
  ctx.strokeStyle = '#94422c'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x - 16, 222); ctx.quadraticCurveTo(x - 30, 300, x - 22, 356); ctx.stroke();
  ctx.strokeStyle = '#b45a3c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 16, 222); ctx.quadraticCurveTo(x - 30, 300, x - 22, 356); ctx.stroke();
  ell(x + 30, 196, 30, 7, '#241a10'); rr(x + 12, 164, 36, 32, 4); ctx.fillStyle = '#2e2114'; ctx.fill();
  fill(x + 12, 186, 36, 8, '#94422c');
}

function drawBench(t) {
  const x = 700, top = 404;
  ell(x + 150, 576, 190, 14, 'rgba(0,0,0,0.4)');
  // legs + cabinet under bench (dark until lamp lit)
  fill(x + 8, top + 16, 16, 150, '#33240f'); fill(x + 276, top + 16, 16, 150, '#33240f');
  grad(x + 150, top + 22, 132, 138, [[0, '#3d2a16'], [1, '#2a1c0d']]);
  ctx.strokeStyle = '#1d1206'; ctx.lineWidth = 3; ctx.strokeRect(x + 150, top + 22, 132, 138);
  if (S.cabinet) {
    fill(x + 158, top + 30, 116, 122, '#120b04');
    ctx.fillStyle = '#5d3f20';
    ctx.beginPath(); ctx.moveTo(x + 150, top + 22); ctx.lineTo(x + 116, top + 44); ctx.lineTo(x + 116, top + 178); ctx.lineTo(x + 150, top + 160); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(201,162,77,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(x + 162, top + 34, 108, 114);
    circ(x + 168, top + 92, 5, '#c9a24d');
  }
  // desk drawer unit left
  grad(x + 26, top + 22, 112, 96, [[0, '#463014'], [1, '#33240f']]);
  ctx.strokeStyle = '#1d1206'; ctx.strokeRect(x + 26, top + 22, 112, 96);
  const dy = S.drawer ? 26 : 0;
  grad(x + 34, top + 32 + dy, 96, 36, [[0, '#5d3f20'], [1, '#463014']]);
  ctx.strokeStyle = '#241809'; ctx.strokeRect(x + 34, top + 32 + dy, 96, 36);
  if (S.drawer) fill(x + 40, top + 26, 84, 12, '#170f06');
  circ(x + 82, top + 50 + dy, 5, '#c9a24d');
  ctx.strokeStyle = 'rgba(201,162,77,0.3)'; ctx.strokeRect(x + 34, top + 78, 96, 32);
  circ(x + 82, top + 94, 5, '#8a6a2f');
  // bench top
  grad(x - 8, top, 316, 18, [[0, '#6a4a26'], [1, '#4c3319']]);
  fill(x - 8, top, 316, 4, '#8a6535');
  // scattered papers + blueprint
  ctx.save(); ctx.translate(x + 128, top - 6); ctx.rotate(-0.06);
  fill(-46, -4, 92, 10, '#e8dcc0'); fill(-40, -2, 60, 2, '#b8a888'); fill(-40, 2, 44, 2, '#b8a888');
  ctx.restore();
  ctx.save(); ctx.translate(x + 196, top - 4); ctx.rotate(0.1);
  fill(-34, -3, 68, 8, '#33506e');
  ctx.strokeStyle = 'rgba(220,235,255,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(-8, 1, 6, 0, 7); ctx.stroke();
  line(4, -1, 26, -1, 'rgba(220,235,255,0.8)', 1.4); line(4, 3, 20, 3, 'rgba(220,235,255,0.8)', 1.4);
  ctx.restore();
  // tools: gears, magnifier, pocket watch
  drawGear(x + 96, top - 12, 15, t * 0.0, '#a8842f');
  drawGear(x + 118, top - 8, 10, 0.4, '#8a6a2f');
  ctx.strokeStyle = '#c9c2b2'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + 150, top - 16, 13, 0, 7); ctx.stroke();
  line(x + 159, top - 6, x + 172, top + 4, '#5d3f20', 5);
  circ(x + 52, top - 10, 12, '#c9a24d'); circ(x + 52, top - 10, 9, '#efe3c2');
  line(x + 52, top - 10, x + 52, top - 16, '#2c1e0c', 2); line(x + 52, top - 10, x + 57, top - 8, '#2c1e0c', 2);
  drawLamp(x + 30, top, t);
  drawOrrery(x + 252, top, t, 1);
  // stool
  ell(x + 96, 548, 44, 10, '#54391b'); fill(x + 60, 548, 8, 34, '#33240f'); fill(x + 124, 548, 8, 34, '#33240f');
}

function drawLamp(x, baseY, t) {
  ell(x, baseY - 2, 26, 6, '#2a1c0d');
  grad(x - 20, baseY - 22, 40, 20, [[0, '#a8842f'], [1, '#6a521f']], false);
  rr(x - 20, baseY - 22, 40, 20, 8); ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fill();
  fill(x - 3, baseY - 52, 6, 32, '#8a6a2f');
  if (S.lamp) {
    const fl = Math.sin(t * 11) * 1.6 + Math.sin(t * 23) * 1.1;
    ctx.fillStyle = 'rgba(255,190,90,0.9)';
    ctx.beginPath(); ctx.ellipse(x + fl * 0.4, baseY - 66, 7, 15 + fl, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath(); ctx.ellipse(x + fl * 0.4, baseY - 62, 3.4, 8, 0, 0, 7); ctx.fill();
    glow(x, baseY - 66, 230, 'rgba(255,180,80,0.6)', 0.5);
    glow(x + 120, baseY + 60, 260, 'rgba(255,170,70,0.45)', 0.30); // spills to cabinet
  }
  // glass chimney
  ctx.fillStyle = 'rgba(210,230,240,0.16)';
  ctx.beginPath();
  ctx.moveTo(x - 11, baseY - 50); ctx.quadraticCurveTo(x - 15, baseY - 78, x - 7, baseY - 96);
  ctx.lineTo(x + 7, baseY - 96); ctx.quadraticCurveTo(x + 15, baseY - 78, x + 11, baseY - 50);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(220,240,250,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawGear(x, y, r, rot, c) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = c;
  for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillRect(-r * 0.16, -r * 1.18, r * 0.32, r * 0.42); ctx.restore(); }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, 7); ctx.stroke();
  ctx.restore();
}

function drawOrrery(x, baseY, t, scale) {
  ctx.save(); ctx.translate(x, baseY); ctx.scale(scale, scale);
  ell(0, 0, 52, 9, '#2a1c0d');
  grad(-40, -16, 80, 16, [[0, '#54391b'], [1, '#33240f']]);
  rr(-40, -16, 80, 16, 5); ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fill();
  fill(-3, -74, 6, 60, '#8a6a2f');
  const spin = S.gearIn ? t * 0.55 : 0.7;
  // orbit rings
  ctx.strokeStyle = 'rgba(201,162,77,0.55)'; ctx.lineWidth = 1.6;
  for (const r of [26, 44, 62]) { ctx.beginPath(); ctx.ellipse(0, -78, r, r * 0.34, 0, 0, 7); ctx.stroke(); }
  // sun
  circ(0, -78, 13, '#e8a83c'); circ(-4, -82, 5, '#ffd98c');
  glow(0, -78, 56, 'rgba(255,190,90,0.7)', 0.5);
  const planets = [[26, '#7ab8c9', 5, 1.9], [44, '#c96a4a', 6.5, 1.15], [62, '#d9c98a', 8, 0.7]];
  for (const [r, c, pr, sp] of planets) {
    const a = spin * sp;
    const px = Math.cos(a) * r, py = -78 + Math.sin(a) * r * 0.34;
    line(0, -78, px, py, 'rgba(168,132,47,0.7)', 2);
    circ(px, py, pr, c); circ(px - pr * 0.35, py - pr * 0.35, pr * 0.4, 'rgba(255,255,255,0.5)');
    if (r === 62) { ctx.strokeStyle = 'rgba(233,217,174,0.8)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.9, pr * 0.55, -0.25, 0, 7); ctx.stroke(); }
  }
  if (!S.gearIn) { // empty socket where the gear belongs
    ctx.strokeStyle = 'rgba(255,220,160,0.65)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -30, 12, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  } else drawGear(0, -30, 11, t * 1.6, '#c9a24d');
  ctx.restore();
}

function drawDoor(t) {
  const x = 1052, y = 118, w = 176, h = 452;
  const open = S.doorAnim;
  // frame + light beyond
  fill(x - 14, y - 14, w + 28, h + 14, '#241809');
  if (open > 0) {
    grad(x, y, w, h, [[0, '#ffe9b8'], [0.55, '#ffc978'], [1, '#e08a4a']]);
    circ(x + w * 0.62, y + 120, 34, '#fff6da');
    glow(x + w / 2, y + h / 2, 320, 'rgba(255,200,110,0.8)', 0.55 * open);
    ctx.fillStyle = 'rgba(90,50,30,0.85)';
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + 60, y + h - 90); ctx.lineTo(x + 120, y + h); ctx.fill();
  } else fill(x, y, w, h, '#170f06');
  // the door itself (swings: foreshorten)
  const dw = w * (1 - open * 0.86);
  ctx.save();
  grad(x, y, dw, h, [[0, '#4c3319'], [0.5, '#5d3f20'], [1, '#402a12']], false);
  ctx.strokeStyle = '#241809'; ctx.lineWidth = 3; ctx.strokeRect(x, y, dw, h);
  for (const py of [y + 26, y + 196, y + 330]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3;
    ctx.strokeRect(x + 18, py, Math.max(8, dw - 36), py === y + 330 ? 96 : 140);
    ctx.strokeStyle = 'rgba(255,225,170,0.10)'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 22, py + 4, Math.max(4, dw - 44), (py === y + 330 ? 96 : 140) - 8);
  }
  if (open < 0.4) {
    // three locks, stacked down the opening edge
    const lx = x + dw - 34;
    drawPadlock(lx, y + 150, S.lockKey);
    // keypad plate
    rr(lx - 20, y + 196, 40, 56, 6); ctx.fillStyle = '#22262c'; ctx.fill();
    ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 2; ctx.stroke();
    rr(lx - 14, y + 203, 28, 13, 3); ctx.fillStyle = S.lockCode ? '#9fe8a8' : '#7ab8a0'; ctx.fill();
    for (let rI = 0; rI < 3; rI++) for (let cI = 0; cI < 3; cI++)
      circ(lx - 11 + cI * 11, y + 226 + rI * 9, 3.2, '#c9c2b2');
    // symbol dial plate
    rr(lx - 22, y + 268, 44, 40, 6); ctx.fillStyle = '#2c2416'; ctx.fill();
    ctx.strokeStyle = '#8a6a2f'; ctx.stroke();
    for (let i = 0; i < 3; i++) drawSymbol(SYMBOLS[S.dial[i]], lx - 13 + i * 13, y + 288, 5.2, S.lockDial ? '#9fe8a8' : '#e8cc7e');
    // handle
    circ(lx, y + 356, 9, '#c9a24d'); circ(lx - 3, y + 353, 3.5, '#e8cc7e');
    fill(lx - 4, y + 356, 8, 30, '#a8842f');
  }
  ctx.restore();
  ell(x + w / 2, y + h + 8, 110, 12, 'rgba(0,0,0,0.4)');
  // wreath above door
  ctx.strokeStyle = '#2e5a3c'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(x + w / 2, y - 22, 21, 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; circ(x + w / 2 + Math.cos(a) * 21, y - 22 + Math.sin(a) * 21, 3.2, i % 2 ? '#c0392b' : '#e8cc7e'); }
}

function drawPadlock(x, y, open) {
  ctx.strokeStyle = '#b9b2a2'; ctx.lineWidth = 5;
  ctx.beginPath();
  if (open) ctx.arc(x + 6, y - 8, 11, Math.PI * 1.05, Math.PI * 2.15);
  else ctx.arc(x, y - 6, 11, Math.PI, 0);
  ctx.stroke();
  grad(x - 15, y - 6, 30, 30, [[0, '#8a6a2f'], [1, '#5d4718']], false);
  rr(x - 15, y - 6, 30, 30, 5); ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fill();
  circ(x, y + 6, 4.4, '#241809'); fill(x - 2, y + 6, 4, 8, '#241809');
  if (open) circ(x + 10, y - 14, 3, '#9fe8a8');
}

function drawSymbol(name, x, y, r, c) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = c; ctx.strokeStyle = c;
  if (name === 'moon') {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(r * 0.55, -r * 0.3, r * 0.82, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  } else if (name === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  } else if (name === 'sun') {
    circ(0, 0, r * 0.55, c);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4;
      line(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, Math.cos(a) * r, Math.sin(a) * r, c, r * 0.22); }
  } else if (name === 'comet') {
    circ(r * 0.35, -r * 0.35, r * 0.42, c);
    for (let i = -1; i <= 1; i++) line(r * 0.2, -r * 0.2 + i * r * 0.3, -r, r * 0.75 + i * r * 0.34, c, r * 0.18);
  } else if (name === 'ring') {
    ctx.lineWidth = r * 0.34; ctx.beginPath(); ctx.arc(0, r * 0.18, r * 0.66, 0, 7); ctx.stroke();
    drawSymbol('star', 0, -r * 0.72, r * 0.4, c);
  } else { // key
    ctx.lineWidth = r * 0.3; ctx.beginPath(); ctx.arc(-r * 0.4, 0, r * 0.48, 0, 7); ctx.stroke();
    line(r * 0.05, 0, r, 0, c, r * 0.3);
    line(r * 0.72, 0, r * 0.72, r * 0.5, c, r * 0.26);
    line(r, 0, r, r * 0.62, c, r * 0.26);
  }
  ctx.restore();
}

function drawRug() {
  const x = 452, y = 552, w = 430, h = 66;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + 30, y); ctx.lineTo(x + w - 30, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.clip();
  grad(x, y, w, h, [[0, '#6e2f2a'], [1, '#4c1f1c']]);
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 3; ctx.strokeRect(x + 18, y + 8, w - 36, h - 16);
  ctx.strokeStyle = 'rgba(233,201,138,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(x + 34, y + 16, w - 68, h - 32);
  for (let i = 0; i < 7; i++) drawSymbol(i % 2 ? 'star' : 'moon', x + 70 + i * 50, y + h / 2, 11, 'rgba(233,201,138,0.55)');
  ctx.restore();
  if (S.rug) { // corner folded back where the key was
    ctx.fillStyle = '#7a3830';
    ctx.beginPath(); ctx.moveTo(x + 6, y + h); ctx.lineTo(x + 82, y + h - 5); ctx.lineTo(x + 36, y + h - 40); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawPlant(t) {
  const x = 386, y = 560;
  grad(x - 24, y - 44, 48, 46, [[0, '#94422c'], [1, '#6e2f1e']], false);
  ctx.beginPath(); ctx.moveTo(x - 24, y - 44); ctx.lineTo(x + 24, y - 44); ctx.lineTo(x + 17, y + 2); ctx.lineTo(x - 17, y + 2); ctx.closePath();
  ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fill();
  fill(x - 27, y - 52, 54, 10, '#7a3624');
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.34 + Math.sin(t * 0.9 + i) * 0.02;
    const len = 66 + (i % 3) * 22;
    const ex = x + Math.cos(a) * len, ey = y - 50 + Math.sin(a) * len;
    ctx.strokeStyle = i % 2 ? '#2e6a44' : '#3c7d52'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y - 50);
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5, y - 50 + Math.sin(a) * len * 0.7, ex, ey); ctx.stroke();
    ell(ex, ey, 13, 6, i % 2 ? '#35734a' : '#44895c');
  }
}

function drawCat(t) {
  const x = 968, y = 596; // asleep by the door, tail flicking
  ell(x, y, 52, 17, '#3a2d40');
  circ(x - 44, y - 8, 17, '#3a2d40');
  ctx.fillStyle = '#3a2d40';
  ctx.beginPath(); ctx.moveTo(x - 56, y - 18); ctx.lineTo(x - 52, y - 34); ctx.lineTo(x - 42, y - 22); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 40, y - 22); ctx.lineTo(x - 32, y - 34); ctx.lineTo(x - 28, y - 18); ctx.fill();
  const flick = Math.sin(t * 1.8) * 7;
  ctx.strokeStyle = '#3a2d40'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 46, y + 2);
  ctx.quadraticCurveTo(x + 84, y - 4, x + 88, y - 30 + flick); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,220,190,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x - 50, y - 8, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  if (Math.sin(t * 0.5) > 0.86) text('z', x - 66, y - 44 - (t % 2) * 6, 17, 'rgba(240,230,210,0.8)', 'center', 'Georgia, serif', 'italic');
}

// ---------------------------------------------------------------- HUD + inventory
function fmtTime(s) {
  s = Math.floor(s);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function score() { return Math.max(0, 10000 - Math.floor(S.elapsed) * 5 - S.hints * 250); }

function drawHUD(now) {
  grad(0, 0, W, 54, [[0, '#20160d'], [1, '#17100a']]);
  fill(0, 53, W, 2, '#8a6a2f');
  drawSymbol('moon', 34, 27, 13, '#e8cc7e');
  text("The Clockmaker's Last Hour", 58, 27, 23, '#f0dfae', 'left', 'Georgia, serif', 'bold');
  // locks status
  const locks = [['Iron key', S.lockKey], ['Keypad', S.lockCode], ['Symbol dial', S.lockDial]];
  locks.forEach(([label, open], i) => {
    const x = 468 + i * 148;
    ctx.save(); ctx.translate(x, 27); ctx.scale(0.72, 0.72); ctx.translate(-x, -27);
    drawPadlock(x, 27, open); ctx.restore();
    text(label, x + 24, 27, 15, open ? '#9fe8a8' : '#cbb98f', 'left');
  });
  text('⏱ ' + fmtTime(S.elapsed), 940, 27, 19, '#f0dfae', 'left', 'Georgia, serif', 'bold');
  button(1032, 10, 104, 34, '💡 Hint (H)', 'hint');
  button(1148, 10, 104, 34, S.sound ? '🔊 Sound' : '🔇 Muted', 'sound');
  // message line
  grad(0, 632, W, 30, [[0, 'rgba(23,16,10,0.92)'], [1, 'rgba(23,16,10,0.92)']]);
  if (S.msg) text(S.msg, W / 2, 647, 17.5, '#f4e8c8', 'center', 'Georgia, serif', 'italic');
  // inventory
  grad(0, 662, W, 58, [[0, '#241a10'], [1, '#17100a']]);
  fill(0, 662, W, 2, '#8a6a2f');
  text('INVENTORY', 26, 691, 13, '#a8842f', 'left', 'Georgia, serif', 'bold');
  const slots = 6, sw = 76, x0 = 150;
  for (let i = 0; i < slots; i++) {
    const x = x0 + i * (sw + 12);
    rr(x, 668, sw, 46, 8);
    ctx.fillStyle = S.sel && S.inv[i] === S.sel ? '#4c3a16' : '#2c2013'; ctx.fill();
    ctx.strokeStyle = S.sel && S.inv[i] === S.sel ? '#e8cc7e' : '#5d4718'; ctx.lineWidth = 2; ctx.stroke();
    if (S.inv[i]) {
      drawItem(S.inv[i], x + sw / 2, 686, 1);
      text(ITEMS[S.inv[i]].name, x + sw / 2, 706, 11, '#e8dcc0', 'center');
      text(String(i + 1), x + 9, 676, 10, '#a8842f', 'center');
    }
  }
  text(S.sel ? 'Using: ' + ITEMS[S.sel].name + ' — click where it belongs'
             : 'Click to search · click an item, then where it belongs',
       1248, 691, 14.5, '#cbb98f', 'right', 'Georgia, serif', 'italic');
}

const buttons = [];
function button(x, y, w, h, label, id) {
  buttons.push({ x, y, w, h, id });
  const hov = S.mx >= x && S.mx <= x + w && S.my >= y && S.my <= y + h;
  rr(x, y, w, h, 8);
  ctx.fillStyle = hov ? '#4c3a16' : '#33240f'; ctx.fill();
  ctx.strokeStyle = '#a8842f'; ctx.lineWidth = 1.6; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, 15.5, '#f0dfae', 'center', 'Georgia, serif', 'bold');
}

function drawItem(id, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (id === 'brassKey' || id === 'ironKey') {
    const c = id === 'brassKey' ? '#e0b45c' : '#b9b2a2';
    ctx.strokeStyle = c; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(-11, 0, 8, 0, 7); ctx.stroke();
    line(-3, 0, 20, 0, c, 4.5);
    line(13, 0, 13, 8, c, 4); line(20, 0, 20, 10, c, 4);
  } else if (id === 'screwdriver') {
    ctx.save(); ctx.rotate(-0.6);
    rr(-20, -5, 22, 10, 5); ctx.fillStyle = '#94422c'; ctx.fill();
    fill(2, -2.4, 18, 4.8, '#c9c2b2'); fill(20, -3.4, 5, 6.8, '#9a948a');
    ctx.restore();
  } else if (id === 'matches') {
    rr(-16, -11, 32, 22, 3); ctx.fillStyle = '#7a3b2e'; ctx.fill();
    ctx.strokeStyle = '#e8cc7e'; ctx.lineWidth = 1.6; ctx.strokeRect(-16, -11, 32, 22);
    drawSymbol('sun', 0, 0, 7, '#e8cc7e');
    line(10, -16, 18, -26, '#e8dcc0', 3); circ(19, -27, 3.4, '#c0392b');
  } else if (id === 'gear') {
    drawGear(0, 0, 14, 0.3, '#e0b45c');
  } else if (id === 'note') {
    ctx.save(); ctx.rotate(-0.08);
    fill(-14, -11, 28, 22, '#efe3c2');
    ctx.strokeStyle = '#b8a888'; ctx.strokeRect(-14, -11, 28, 22);
    for (let i = 0; i < 3; i++) line(-9, -5 + i * 6, 9 - i * 4, -5 + i * 6, '#8a7a5c', 1.8);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- panels
function panelFrame(title) {
  fill(0, 54, W, 578, 'rgba(10,7,4,0.62)');
  const x = 240, y = 92, w = 800, h = 492;
  rr(x, y, w, h, 16);
  grad(x, y, w, h, [[0, '#2e2114'], [1, '#20160d']]);
  rr(x, y, w, h, 16); ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fill();
  ctx.strokeStyle = '#a8842f'; ctx.lineWidth = 2.4; rr(x, y, w, h, 16); ctx.stroke();
  text(title, x + w / 2, y + 36, 27, '#f0dfae', 'center', 'Georgia, serif', 'bold');
  button(x + w - 128, y + h - 56, 104, 38, 'Close (Esc)', 'close');
  return { x, y, w, h };
}

function drawDoorPanel(now) {
  const p = panelFrame('The Door — Three Locks');
  const sh = S.shake > now ? Math.sin(now * 0.09) * 5 : 0;
  ctx.save(); ctx.translate(sh, 0);
  // lock 1: iron key
  const c1 = p.x + 150, cy = p.y + 210;
  circ(c1, cy, 74, '#241809'); circ(c1, cy, 66, '#33240f');
  drawPadlock(c1, cy - 14, S.lockKey);
  circ(c1, cy + 34, 9, '#170f06'); fill(c1 - 3.4, cy + 34, 6.8, 18, '#170f06');
  text('I. The iron lock', c1, cy + 104, 19, '#e8dcc0', 'center', 'Georgia, serif', 'bold');
  text(S.lockKey ? 'open ✓' : has('ironKey') ? 'click with the iron key' : 'needs a heavy key',
       c1, cy + 130, 15, S.lockKey ? '#9fe8a8' : '#cbb98f', 'center', 'Georgia, serif', 'italic');
  // lock 2: keypad
  const c2 = p.x + 400;
  rr(c2 - 86, cy - 104, 172, 238, 14); ctx.fillStyle = '#22262c'; ctx.fill();
  ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 2.4; ctx.stroke();
  rr(c2 - 66, cy - 86, 132, 40, 7); ctx.fillStyle = S.lockCode ? '#b8f0c0' : '#8fc9ae'; ctx.fill();
  text(S.lockCode ? 'OPEN' : (S.code.padEnd(4, '·')), c2, cy - 65, 30, '#17301f', 'center', 'Courier New, monospace', 'bold');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⏎'];
  keys.forEach((k, i) => {
    const kx = c2 - 62 + (i % 3) * 46, ky = cy - 32 + Math.floor(i / 3) * 42;
    const hov = S.mx >= kx && S.mx <= kx + 40 && S.my >= ky && S.my <= ky + 36;
    rr(kx, ky, 40, 36, 8); ctx.fillStyle = hov ? '#4a5058' : '#33383f'; ctx.fill();
    ctx.strokeStyle = '#5a616a'; ctx.lineWidth = 1.4; ctx.stroke();
    text(k, kx + 20, ky + 19, 19, '#f0ead8', 'center', 'Georgia, serif', 'bold');
    buttons.push({ x: kx, y: ky, w: 40, h: 36, id: 'key:' + k });
  });
  text('II. The keypad', c2, cy + 158, 19, '#e8dcc0', 'center', 'Georgia, serif', 'bold');
  text(S.lockCode ? 'open ✓' : 'four digits, hidden in plain sight', c2, cy + 184, 15,
       S.lockCode ? '#9fe8a8' : '#cbb98f', 'center', 'Georgia, serif', 'italic');
  // lock 3: symbol dial
  const c3 = p.x + 650;
  circ(c3, cy - 6, 92, '#241809'); circ(c3, cy - 6, 84, '#33240f');
  ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(c3, cy - 6, 84, 0, 7); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const dx = c3 - 52 + i * 52;
    rr(dx - 23, cy - 34, 46, 56, 9); ctx.fillStyle = '#1d1409'; ctx.fill();
    ctx.strokeStyle = S.lockDial ? '#9fe8a8' : '#a8842f'; ctx.lineWidth = 2; ctx.stroke();
    drawSymbol(SYMBOLS[S.dial[i]], dx, cy - 6, 15, S.lockDial ? '#9fe8a8' : '#e8cc7e');
    text('▲', dx, cy - 48, 15, '#cbb98f', 'center');
    text('▼', dx, cy + 38, 15, '#cbb98f', 'center');
    buttons.push({ x: dx - 23, y: cy - 62, w: 46, h: 40, id: 'dialUp:' + i });
    buttons.push({ x: dx - 23, y: cy + 22, w: 46, h: 40, id: 'dialDn:' + i });
    buttons.push({ x: dx - 23, y: cy - 34, w: 46, h: 56, id: 'dialUp:' + i });
  }
  text('III. The symbol dial', c3, cy + 104, 19, '#e8dcc0', 'center', 'Georgia, serif', 'bold');
  text(S.lockDial ? 'open ✓' : 'three signs the planets know', c3, cy + 130, 15,
       S.lockDial ? '#9fe8a8' : '#cbb98f', 'center', 'Georgia, serif', 'italic');
  ctx.restore();
  const n = [S.lockKey, S.lockCode, S.lockDial].filter(Boolean).length;
  text(n === 3 ? 'All three locks are open…' : n + ' of 3 locks open', p.x + p.w / 2, p.y + p.h - 34, 18,
       n === 3 ? '#9fe8a8' : '#cbb98f', 'center', 'Georgia, serif', 'italic');
}

function drawOrreryPanel(now) {
  const p = panelFrame('The Orrery');
  const cx = p.x + p.w / 2, cy = p.y + 268;
  glow(cx, cy - 60, 320, 'rgba(255,190,90,0.5)', 0.4);
  drawOrrery(cx, cy + 148, now / 1000, 2.3);
  if (!S.gearIn) {
    text('One gear is missing from the drive. The planets hang still, mid-sentence.',
         cx, p.y + p.h - 96, 18, '#e8dcc0', 'center', 'Georgia, serif', 'italic');
    text(has('gear') ? 'Click the empty socket with the brass gear.' : 'Find the gear, and it will speak.',
         cx, p.y + p.h - 66, 16, '#cbb98f', 'center', 'Georgia, serif', 'italic');
    buttons.push({ x: cx - 60, y: cy + 40, w: 120, h: 110, id: 'orrerySocket' });
  } else {
    // aligned planets name the dial sequence
    const seq = ['moon', 'star', 'sun'];
    seq.forEach((s, i) => {
      const sx = cx - 120 + i * 120, sy = p.y + 128;
      circ(sx, sy, 34, '#241809');
      ctx.strokeStyle = '#a8842f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.stroke();
      drawSymbol(s, sx, sy, 19, '#e8cc7e');
      if (i < 2) text('→', sx + 60, sy, 26, '#cbb98f', 'center');
    });
    text('The planets settle into line, and the base chimes three signs:',
         cx, p.y + p.h - 96, 18, '#e8dcc0', 'center', 'Georgia, serif', 'italic');
    text('MOON — STAR — SUN', cx, p.y + p.h - 64, 21, '#e8cc7e', 'center', 'Georgia, serif', 'bold');
  }
}

function drawNotePanel() {
  const p = panelFrame('A Folded Note');
  const x = p.x + 190, y = p.y + 84, w = 420, h = 316;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-0.02); ctx.translate(-w / 2, -h / 2);
  grad(0, 0, w, h, [[0, '#f2e7c9'], [1, '#e2d2ab']]);
  ctx.strokeStyle = '#b8a888'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, w, h);
  const lines = [
    ['My dearest —', 24, 'italic'],
    ['', 12, ''],
    ['I stopped the great clock the minute', 21, ''],
    ['I walked out, so the house would', 21, ''],
    ['remember when. The door remembers', 21, ''],
    ['too: it asks for that minute,', 21, ''],
    ['hour and all, before it opens.', 21, ''],
    ['', 12, ''],
    ['The planets keep the other secret.', 21, 'italic'],
    ['Wake them, and watch them agree.', 21, 'italic'],
    ['', 12, ''],
    ['— E.', 24, 'italic'],
  ];
  let ly = 44;
  for (const [s, size, st] of lines) { text(s, 40, ly, size, '#4a3a22', 'left', 'Georgia, serif', st); ly += size + 13; }
  ctx.restore();
}

function drawClockPanel() {
  const p = panelFrame('The Grandfather Clock');
  const cx = p.x + 250, cy = p.y + 240;
  circ(cx, cy, 128, '#2a1a08'); circ(cx, cy, 118, '#efe3c2');
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    line(cx + Math.sin(a) * 96, cy - Math.cos(a) * 96, cx + Math.sin(a) * 108, cy - Math.cos(a) * 108,
         '#4a3517', i % 3 ? 3 : 5);
    text(String(i === 0 ? 12 : i), cx + Math.sin(a) * 78, cy - Math.cos(a) * 78, 21, '#4a3517', 'center', 'Georgia, serif', 'bold');
  }
  const ha = (11 + 47 / 60) / 12 * Math.PI * 2, ma = 47 / 60 * Math.PI * 2;
  line(cx, cy, cx + Math.sin(ha) * 58, cy - Math.cos(ha) * 58, '#2c1e0c', 8);
  line(cx, cy, cx + Math.sin(ma) * 88, cy - Math.cos(ma) * 88, '#2c1e0c', 5);
  circ(cx, cy, 8, '#8a6a2f');
  text('TEMPUS FUGIT', cx, cy + 44, 15, '#8a6a2f', 'center', 'Georgia, serif', 'bold');
  const tx = p.x + 470;
  text('The hands have not moved', tx, cy - 84, 20, '#e8dcc0', 'left', 'Georgia, serif', 'italic');
  text('in years. Eleven forty-seven,', tx, cy - 52, 20, '#e8dcc0', 'left', 'Georgia, serif', 'italic');
  text('frozen mid-goodbye.', tx, cy - 20, 20, '#e8dcc0', 'left', 'Georgia, serif', 'italic');
  if (!S.clockPanel)
    text(has('screwdriver') ? 'The base panel is screwed shut…' : 'Something rattles in the base panel.',
         tx, cy + 34, 17, '#cbb98f', 'left', 'Georgia, serif', 'italic');
  else text('The panel hangs open, its secret taken.', tx, cy + 34, 17, '#9fe8a8', 'left', 'Georgia, serif', 'italic');
  if (!S.clockPanel && has('screwdriver'))
    button(tx, cy + 64, 300, 44, 'Unscrew the base panel', 'unscrew');
}

// ---------------------------------------------------------------- interaction
const HOTSPOTS = [
  { id: 'rug', x: 452, y: 536, w: 430, h: 90, label: 'Persian rug' },
  { id: 'drawer', x: 720, y: 422, w: 124, h: 104, label: 'Desk drawers' },
  { id: 'coat', x: 12, y: 196, w: 92, h: 260, label: 'Coat stand' },
  { id: 'lamp', x: 692, y: 300, w: 80, h: 108, label: 'Oil lamp' },
  { id: 'cabinet', x: 846, y: 422, w: 140, h: 146, label: 'Cabinet under the bench' },
  { id: 'orrery', x: 886, y: 268, w: 140, h: 140, label: 'The orrery' },
  { id: 'clock', x: 396, y: 100, w: 108, h: 464, label: 'Grandfather clock' },
  { id: 'shelf', x: 524, y: 144, w: 160, h: 334, label: 'Bookshelf' },
  { id: 'painting', x: 700, y: 92, w: 240, h: 168, label: 'Painting' },
  { id: 'window', x: 112, y: 76, w: 252, h: 382, label: 'Window' },
  { id: 'door', x: 1036, y: 100, w: 210, h: 478, label: 'The door — three locks' },
  { id: 'cat', x: 906, y: 556, w: 130, h: 66, label: 'The cat' },
  { id: 'plant', x: 340, y: 420, w: 100, h: 150, label: 'Fern' },
];
function hotspotAt(x, y) {
  // smallest matching hotspot wins, so bench items beat the rug behind them
  let best = null;
  for (const h of HOTSPOTS)
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)
      if (!best || h.w * h.h < best.w * best.h) best = h;
  return best;
}

function interact(id) {
  const sel = S.sel;
  switch (id) {
    case 'rug':
      if (!S.rug) { S.rug = true; give('brassKey'); sfx.pickup();
        say('Under the rug’s corner: a small brass key, still warm from the floorboards.'); }
      else say('Only dust and a pale rectangle where the sun never reaches.');
      break;
    case 'drawer':
      if (!S.drawer) {
        if (sel === 'brassKey' || has('brassKey')) {
          S.drawer = true; give('screwdriver'); give('note'); sfx.unlock();
          say('The brass key turns. Inside: a screwdriver, and a folded note.');
        } else { sfx.denied(); say('Locked. The keyhole is small and brass-rimmed.'); }
      } else { S.panel = 'note'; sfx.page(); }
      break;
    case 'coat':
      if (!S.coat) { S.coat = true; give('matches'); sfx.pickup();
        say('In the coat pocket: a box of matches, and lint shaped like a tiny gear.'); }
      else say('The coat still smells of rain and machine oil.');
      break;
    case 'lamp':
      if (!S.lamp) {
        if (sel === 'matches' || has('matches')) { S.lamp = true; sfx.match();
          say('The lamp catches. Warm light pools across the bench — and into dark corners.'); }
        else say('An oil lamp, full and ready. It only wants a flame.');
      } else say('The flame leans toward the door, as if it wants out too.');
      break;
    case 'cabinet':
      if (!S.cabinet) {
        if (!S.lamp) { sfx.denied();
          say('Pitch dark under the bench. You would rather see what you are reaching into.'); }
        else { S.cabinet = true; give('ironKey'); sfx.unlock();
          say('In the lamplight: a heavy iron key on a hook, labelled only with a scratch.'); }
      } else say('Empty now, except for a smell of cedar.');
      break;
    case 'clock':
      S.panel = 'clock'; sfx.click();
      break;
    case 'orrery':
      S.panel = 'orrery'; sfx.click();
      if (S.gearIn && !S.orreryDone) { /* sequence shown in panel */ }
      break;
    case 'shelf':
      sfx.page();
      say('Treatises on escapements. One spine is blank; behind it, nothing but wall.');
      break;
    case 'painting':
      say('“The harbour, before.” The lighthouse lamp is painted brighter than the moon.');
      break;
    case 'window':
      say('Dusk over the rooftops. The tower clock says the evening is young. Yours disagrees.');
      break;
    case 'plant':
      say('A fern, thriving on neglect and lamplight.');
      break;
    case 'cat':
      tone(392, 0.35, 'sine', 0.05, 0, -60);
      say('The cat opens one eye, judges your progress, and goes back to sleep.');
      break;
    case 'door':
      S.panel = 'door'; sfx.click();
      break;
  }
  S.sel = null;
}

function doorAction(id) {
  if (id === 'close') { S.panel = null; sfx.click(); return; }
  if (id.startsWith('key:')) {
    const k = id.slice(4);
    if (S.lockCode) return;
    if (k === 'C') { S.code = ''; sfx.beep(); }
    else if (k === '⏎') submitCode();
    else if (S.code.length < 4) { S.code += k; sfx.beep(); if (S.code.length === 4) submitCode(); }
    return;
  }
  if (id.startsWith('dialUp:') || id.startsWith('dialDn:')) {
    if (S.lockDial) return;
    const i = Number(id.slice(7)), d = id.startsWith('dialUp') ? 1 : -1;
    S.dial[i] = (S.dial[i] + d + SYMBOLS.length) % SYMBOLS.length;
    sfx.tick();
    if (S.dial.every((v, j) => v === DIAL_ANSWER[j])) {
      S.lockDial = true; sfx.unlock(); say('The dial settles: moon, star, sun. A bolt slides home — open.');
      checkWin();
    }
    return;
  }
  if (id === 'orrerySocket') {
    if (!S.gearIn && has('gear')) {
      S.gearIn = true; take('gear'); S.orreryDone = true; sfx.chime();
      say('The gear seats with a sigh. The planets stir, align, and chime three signs.');
    } else if (!S.gearIn) say('The empty socket is gear-shaped. Patience.');
    return;
  }
  if (id === 'unscrew') {
    if (!S.clockPanel && has('screwdriver')) {
      S.clockPanel = true; give('gear'); sfx.unlock();
      say('Behind the panel, wrapped in cloth: the orrery’s missing brass gear.');
    }
    return;
  }
}
function submitCode() {
  if (S.code === CODE_ANSWER) {
    S.lockCode = true; sfx.unlock();
    say('Eleven forty-seven. The keypad sighs green — the minute she left, remembered.');
    checkWin();
  } else {
    S.shake = performance.now() + 420; S.code = ''; sfx.denied();
    say('The keypad blinks red. Not that minute.');
  }
}
function checkWin() {
  if (S.lockKey && S.lockCode && S.lockDial && !S.won) {
    S.won = true; S.panel = null; sfx.creak(); setTimeout(() => sfx.win(), 500);
    say('Three locks, three memories. The door swings open on the morning.');
  }
}

const HINTS = [
  [() => !S.rug, 'Something flat and heavy hides things well. Try the rug.'],
  [() => !S.drawer, 'The brass key fits something in the workbench.'],
  [() => !S.coat, 'Pockets are the first place a clockmaker hides a flame. Check the coat.'],
  [() => !S.lamp, 'Matches plus an oil lamp: light the bench.'],
  [() => !S.cabinet, 'Now that there is light, look under the bench.'],
  [() => !S.clockPanel, 'The screwdriver fits the grandfather clock’s base panel.'],
  [() => !S.gearIn, 'The gear belongs in the orrery on the bench.'],
  [() => !S.lockKey, 'The iron key belongs in the door’s first lock — click it, then the door.'],
  [() => !S.lockCode, 'The note and the stopped clock agree: hour and minute, four digits.'],
  [() => !S.lockDial, 'The orrery named three signs. Turn the dial to moon, star, sun.'],
];
function hint() {
  const h = HINTS.find(([cond]) => cond());
  S.hints++; sfx.click();
  say(h ? '💡 ' + h[1] : '💡 The door is open. Walk into the morning.');
}

// pointer
function toGame(e) {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
}
cv.addEventListener('pointermove', e => { [S.mx, S.my] = toGame(e); });
cv.addEventListener('pointerdown', e => {
  cv.focus(); audio();
  const [x, y] = toGame(e); S.mx = x; S.my = y;
  if (!S.started) { S.started = true; S.t0 = performance.now(); sfx.chime();
    say('Locked in the clockmaker’s atelier. Three locks on the door. Begin anywhere.'); return; }
  if (S.won && S.doorAnim >= 1) { restart(); return; }
  // buttons first (panels register theirs during draw)
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.id === 'hint') hint();
      else if (b.id === 'sound') { S.sound = !S.sound; if (S.sound) sfx.click(); }
      else doorAction(b.id);
      return;
    }
  }
  if (S.panel === 'door') {
    // clicking the iron lock circle
    const c1x = 390, c1y = 302;
    if (Math.hypot(x - c1x, y - c1y) < 80 && !S.lockKey) {
      if (has('ironKey')) { S.lockKey = true; take('ironKey'); sfx.unlock();
        say('The iron key turns like it never forgot. First lock: open.'); checkWin(); }
      else { sfx.denied(); say('A heavy iron lock. It wants a heavy iron key.'); }
    }
    return;
  }
  if (S.panel) return;
  // inventory slots
  if (y >= 662) {
    const i = Math.floor((x - 150) / 88);
    if (i >= 0 && i < S.inv.length && x - 150 - i * 88 <= 76) {
      const id = S.inv[i];
      if (id === 'note') { S.panel = 'note'; sfx.page(); return; }
      S.sel = S.sel === id ? null : id; sfx.click();
      if (S.sel) say(ITEMS[id].name + ' selected. Click where it belongs.');
    }
    return;
  }
  const h = hotspotAt(x, y);
  if (h) interact(h.id);
});
addEventListener('keydown', e => {
  if (!S.started) { if (e.key === 'Enter' || e.key === ' ') { S.started = true; S.t0 = performance.now(); } return; }
  if (e.key === 'Escape') { S.panel = null; S.sel = null; }
  else if (e.key === 'h' || e.key === 'H') hint();
  else if (e.key >= '1' && e.key <= '6') {
    const id = S.inv[Number(e.key) - 1];
    if (id === 'note') S.panel = 'note';
    else if (id) S.sel = S.sel === id ? null : id;
  } else if (S.panel === 'door' && /^[0-9]$/.test(e.key)) doorAction('key:' + e.key);
  else if (S.panel === 'door' && e.key === 'Backspace') { S.code = S.code.slice(0, -1); }
  else if (S.panel === 'door' && e.key === 'Enter') submitCode();
});
function restart() {
  Object.assign(S, { started: true, won: false, panel: null, t0: performance.now(), elapsed: 0,
    hints: 0, inv: [], sel: null, rug: false, drawer: false, coat: false, lamp: false,
    cabinet: false, clockPanel: false, gearIn: false, orreryDone: false,
    lockKey: false, lockCode: false, lockDial: false, code: '', dial: [0, 0, 0], doorAnim: 0 });
  say('The door clicks shut behind you. Once more, from the top.');
}

// ---------------------------------------------------------------- title + win
function drawTitle(now) {
  drawRoom(now);
  fill(0, 54, W, 578, 'rgba(12,8,4,0.45)');
  const cx = W / 2;
  drawSymbol('moon', cx - 190, 196, 17, '#e8cc7e');
  drawSymbol('star', cx, 182, 15, '#e8cc7e');
  drawSymbol('sun', cx + 190, 196, 17, '#e8cc7e');
  text("The Clockmaker's", cx, 252, 62, '#f4e8c8', 'center', 'Georgia, serif', 'bold');
  text('LAST HOUR', cx, 318, 62, '#e8cc7e', 'center', 'Georgia, serif', 'bold');
  line(cx - 220, 356, cx + 220, 356, '#a8842f', 2);
  text('An escape room in one lamplit atelier.', cx, 390, 21, '#e8dcc0', 'center', 'Georgia, serif', 'italic');
  text('Three locks. One stopped clock. Everything you need is in the room.',
       cx, 422, 18, '#cbb98f', 'center', 'Georgia, serif', 'italic');
  const pulse = 0.75 + Math.sin(now / 380) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse;
  text('— click anywhere to begin —', cx, 486, 22, '#f0dfae', 'center', 'Georgia, serif', 'bold');
  ctx.restore();
  text('mouse + keyboard · H for a hint · Esc closes a close-up', cx, 528, 15, '#a89878', 'center');
}
function drawWin(now) {
  if (S.doorAnim < 1) S.doorAnim = Math.min(1, S.doorAnim + 0.008);
  drawRoom(now);
  if (S.doorAnim >= 1) {
    fill(0, 54, W, 578, 'rgba(30,18,6,0.35)');
    const cx = W / 2;
    rr(cx - 330, 196, 660, 300, 18);
    grad(cx - 330, 196, 660, 300, [[0, 'rgba(46,33,20,0.96)'], [1, 'rgba(32,22,13,0.96)']]);
    rr(cx - 330, 196, 660, 300, 18); ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fill();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.6; rr(cx - 330, 196, 660, 300, 18); ctx.stroke();
    drawSymbol('sun', cx, 252, 24, '#e8cc7e');
    text('You escaped.', cx, 306, 46, '#f4e8c8', 'center', 'Georgia, serif', 'bold');
    text('The cat follows you out, unimpressed, into the morning.', cx, 350, 18, '#e8dcc0', 'center', 'Georgia, serif', 'italic');
    text('Time  ' + fmtTime(S.elapsed) + '    ·    Hints  ' + S.hints + '    ·    Score  ' + score().toLocaleString('en-US'),
         cx, 400, 21, '#e8cc7e', 'center', 'Georgia, serif', 'bold');
    text('— click anywhere to play again —', cx, 452, 17, '#cbb98f', 'center', 'Georgia, serif', 'italic');
  }
}

// ---------------------------------------------------------------- main loop
function frame(now) {
  buttons.length = 0;
  if (S.started && !S.won) S.elapsed = (now - S.t0) / 1000;
  if (!S.started) { drawTitle(now); drawHUD(now); }
  else if (S.won) { drawWin(now); drawHUD(now); }
  else {
    drawRoom(now);
    // hover highlight + label
    if (!S.panel) {
      const h = hotspotAt(S.mx, S.my);
      S.hover = h;
      cv.style.cursor = h ? 'pointer' : 'default';
      if (h) {
        ctx.strokeStyle = 'rgba(255,220,150,0.55)'; ctx.lineWidth = 2;
        rr(h.x + 3, h.y + 3, h.w - 6, h.h - 6, 10); ctx.stroke();
        glow(S.mx, S.my, 90, 'rgba(255,210,130,0.5)', 0.18);
        const label = h.label;
        ctx.font = 'bold 15px Georgia, serif';
        const tw = ctx.measureText(label).width + 22;
        const lx = Math.min(W - tw - 8, Math.max(8, S.mx - tw / 2));
        const ly = Math.max(62, S.my - 44);
        rr(lx, ly, tw, 28, 8); ctx.fillStyle = 'rgba(23,16,10,0.88)'; ctx.fill();
        ctx.strokeStyle = '#a8842f'; ctx.lineWidth = 1.4; ctx.stroke();
        text(label, lx + tw / 2, ly + 15, 15, '#f0dfae', 'center', 'Georgia, serif', 'bold');
      }
    } else cv.style.cursor = 'pointer';
    drawHUD(now);
    if (S.panel === 'door') drawDoorPanel(now);
    else if (S.panel === 'orrery') drawOrreryPanel(now);
    else if (S.panel === 'note') drawNotePanel();
    else if (S.panel === 'clock') drawClockPanel();
  }
  requestAnimationFrame(frame);
}

// screenshot states: ?shot=cover|lock|puzzle|win  (deterministic, mid-story)
(function shotMode() {
  const q = new URLSearchParams(location.search).get('shot');
  if (!q) return;
  S.started = true; S.t0 = performance.now() - 214000; S.elapsed = 214;
  if (q === 'cover') {
    Object.assign(S, { rug: true, drawer: true, coat: true, lamp: true, cabinet: true });
    S.inv = ['screwdriver', 'matches', 'ironKey', 'note'];
    say('Lamplight pools across the bench. The orrery still waits for its gear…');
    S.mx = 952; S.my = 338;
  } else if (q === 'lock') {
    Object.assign(S, { rug: true, drawer: true, coat: true, lamp: true, cabinet: true,
      clockPanel: true, gearIn: true, orreryDone: true, lockKey: true, panel: 'door', code: '114' });
    S.inv = ['screwdriver', 'matches', 'note'];
    S.dial = [0, 1, 3];
    say('One lock open. The keypad wants the minute the clock stopped.');
  } else if (q === 'puzzle') {
    Object.assign(S, { rug: true, drawer: true, coat: true, lamp: true, cabinet: true,
      clockPanel: true, gearIn: true, orreryDone: true, panel: 'orrery' });
    S.inv = ['screwdriver', 'matches', 'ironKey', 'note'];
    say('The planets settle into line, and the base chimes three signs.');
  } else if (q === 'win') {
    Object.assign(S, { rug: true, drawer: true, coat: true, lamp: true, cabinet: true,
      clockPanel: true, gearIn: true, lockKey: true, lockCode: true, lockDial: true,
      won: true, doorAnim: 1, hints: 1 });
    S.inv = ['screwdriver', 'matches', 'note'];
    S.dial = [0, 1, 2];
    say('Three locks, three memories. The door swings open on the morning.');
  }
})();

requestAnimationFrame(frame);
// exposed for scripted playthrough checks
window.__escape = { S, interact, doorAction, submitCode, hint, restart };
