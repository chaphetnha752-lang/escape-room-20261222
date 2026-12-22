// render-kit.js — small canvas drawing primitives shared by every renderer.
// Palette: bottle-green glass, brass, amber lamplight, dusk violet sky.

export const PAL = {
  ink: "#101a13", brass: "#c9973f", brassLight: "#f0c66d", brassDark: "#7a551f",
  green: "#1d3a28", greenLight: "#35684a", cream: "#f4e8c8", paper: "#efe0b8",
  amber: "#ffb84d", red: "#b8452e", violet: "#4a3a6b",
};

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function fillRR(ctx, x, y, w, h, r, colour) { rr(ctx, x, y, w, h, r); ctx.fillStyle = colour; ctx.fill(); }
export function strokeRR(ctx, x, y, w, h, r, colour, width = 2) {
  rr(ctx, x, y, w, h, r); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke();
}
export function circle(ctx, x, y, r, colour) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = colour; ctx.fill();
}
export function ring(ctx, x, y, r, colour, width = 3) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke();
}
export function line(ctx, x1, y1, x2, y2, colour, width = 2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke();
}
export function text(ctx, str, x, y, size = 16, colour = PAL.cream, align = "center", weight = "bold", font = "Georgia, serif") {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillStyle = colour; ctx.fillText(str, x, y);
}
export function shadowText(ctx, str, x, y, size, colour, align = "center") {
  text(ctx, str, x + 2, y + 2, size, "rgba(0,0,0,.55)", align);
  text(ctx, str, x, y, size, colour, align);
}
export function glow(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
export function leaf(ctx, x, y, len, angle, colour) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.28, 0, 0);
  ctx.fillStyle = colour; ctx.fill();
  line(ctx, 0, 0, len * 0.92, 0, "rgba(0,0,0,.25)", 1);
  ctx.restore();
}
export function plant(ctx, x, y, scale, t, hue = 0) {
  const greens = ["#2c5f3e", "#3a7a4c", "#4c945e", "#255134"];
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.34 + Math.sin(t * 0.001 + i) * 0.03;
    leaf(ctx, x, y, (34 + (i % 3) * 14) * scale, a, greens[(i + hue) % greens.length]);
  }
}
export function padlock(ctx, x, y, s, open, bodyColour = "#8a6a35") {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath();
  if (open) ctx.arc(6, -16, 13, Math.PI, Math.PI * 2.15);
  else ctx.arc(0, -14, 13, Math.PI, Math.PI * 2);
  ctx.strokeStyle = "#d8d8dc"; ctx.lineWidth = 6; ctx.stroke();
  fillRR(ctx, -19, -14, 38, 34, 6, bodyColour);
  strokeRR(ctx, -19, -14, 38, 34, 6, "#4c3812", 2);
  circle(ctx, 0, 0, 5, "#241806");
  fillRR(ctx, -2.5, 0, 5, 11, 2, "#241806");
  if (open) text(ctx, "✓", 0, -34, 20, "#8dffb0");
  ctx.restore();
}
export function itemIcon(ctx, icon, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (icon === "key") {
    ring(ctx, -10, 0, 8, PAL.brassLight, 4);
    line(ctx, -3, 0, 18, 0, PAL.brassLight, 5);
    line(ctx, 12, 0, 12, 8, PAL.brassLight, 4);
    line(ctx, 18, 0, 18, 10, PAL.brassLight, 4);
  } else if (icon === "driver") {
    line(ctx, -14, 12, 6, -8, "#c8ccd2", 5);
    ctx.save(); ctx.rotate(-Math.PI / 4); fillRR(ctx, 4, -6, 16, 12, 5, PAL.red); ctx.restore();
  } else if (icon === "note") {
    fillRR(ctx, -12, -15, 24, 30, 2, PAL.paper);
    for (let i = 0; i < 4; i++) line(ctx, -8, -8 + i * 6, 8, -8 + i * 6, "#8a7a55", 1.6);
  } else if (icon === "fuse") {
    fillRR(ctx, -16, -6, 32, 12, 6, "rgba(170,220,255,.75)");
    fillRR(ctx, -19, -7, 7, 14, 2, "#9aa0a8"); fillRR(ctx, 12, -7, 7, 14, 2, "#9aa0a8");
    line(ctx, -12, 0, 12, 0, PAL.amber, 2.4);
  } else if (icon === "oil") {
    fillRR(ctx, -10, -4, 20, 18, 4, "#7a4a21");
    ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(12, -18); ctx.lineTo(15, -14); ctx.lineTo(3, -4); ctx.closePath();
    ctx.fillStyle = "#a86a2e"; ctx.fill();
    circle(ctx, 15, -10, 3, PAL.amber);
  } else if (icon === "crank") {
    ring(ctx, -8, 8, 7, "#c8ccd2", 4);
    line(ctx, -8, 8, 6, -6, "#c8ccd2", 5);
    line(ctx, 6, -6, 16, -6, "#8a4a2e", 7);
  } else if (icon === "gear") {
    ctx.fillStyle = PAL.brass;
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 4); fillRR(ctx, -4, -19, 8, 10, 2, PAL.brass); ctx.restore();
    }
    circle(ctx, 0, 0, 13, PAL.brass); circle(ctx, 0, 0, 6, "#241806");
  } else if (icon === "prism") {
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(15, 13); ctx.lineTo(-15, 13); ctx.closePath();
    const g = ctx.createLinearGradient(-15, 0, 15, 0);
    g.addColorStop(0, "#ff9db0"); g.addColorStop(0.5, "#b8f2ff"); g.addColorStop(1, "#c9b8ff");
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.restore();
}
