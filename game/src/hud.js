// HUD: lit instruments over a bright steppe. Compass tape, altitude and
// speed blocks, fuel and chemical gauges, the per-part damage panel, the
// objective banner, a strip map with the front on it, and the decision
// card the swarm forces on you. Dark teal glass, cream numerals, amber
// warnings — readable at a glance, shrunk or full size.

import { AIRFIELDS } from "./data.js";
import { damageSummary } from "./damage-model.js";
import { airfieldClosure, CLOSURE } from "./weather-front.js";

export const HUD = {
  panel: "rgba(10,44,48,0.82)",
  panelEdge: "rgba(140,220,205,0.5)",
  cream: "#fdf6e0",
  dim: "#b9d8d2",
  amber: "#ffb428",
  red: "#ff6a55",
  green: "#52d273",
};

export function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = HUD.panel;
  ctx.fill();
  ctx.strokeStyle = HUD.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function label(ctx, text, x, y, size = 12, colour = HUD.dim, align = "left", weight = "bold") {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function compassTape(ctx, width, headingDeg) {
  const w = 420, x = width / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 44, 10);
  const points = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  for (let d = -60; d <= 60; d += 5) {
    const heading = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const px = width / 2 + (d - (headingDeg % 5)) * 3.4;
    if (px < x + 8 || px > x + w - 8) continue;
    if (heading % 45 === 0) {
      label(ctx, points[heading], px, y + 30, 17, HUD.cream, "center");
    } else if (heading % 30 === 0) {
      ctx.fillStyle = HUD.dim;
      ctx.fillRect(px - 1, y + 10, 2, 12);
      label(ctx, String(heading / 10).padStart(2, "0"), px, y + 38, 10, HUD.dim, "center");
    } else {
      ctx.fillStyle = "rgba(185,216,210,0.55)";
      ctx.fillRect(px - 0.7, y + 12, 1.4, 8);
    }
  }
  // Heading bug.
  ctx.fillStyle = HUD.amber;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, y + 2);
  ctx.lineTo(width / 2 + 8, y + 2);
  ctx.lineTo(width / 2, y + 13);
  ctx.closePath();
  ctx.fill();
  label(ctx, `HDG ${String(((Math.round(headingDeg) % 360) + 360) % 360).padStart(3, "0")}°`, width / 2, y + 62, 13, HUD.cream, "center");
}

export function altitudeSpeedBlocks(ctx, state, stallKts) {
  const x = 18, y = 96;
  panel(ctx, x, y, 168, 118);
  label(ctx, "ALTITUDE", x + 16, y + 28, 12);
  label(ctx, `${Math.round(state.altM * 3.281)}`, x + 16, y + 62, 34, HUD.cream);
  label(ctx, "ft", x + 118, y + 62, 15, HUD.dim);
  const vs = Math.round(state.verticalMps * 196.85);
  label(ctx, `${vs >= 0 ? "+" : ""}${vs} ft/min`, x + 16, y + 86, 14, vs < -700 ? HUD.red : HUD.dim);
  label(ctx, `${Math.round(state.altM)} m AGL`, x + 16, y + 106, 12, HUD.dim);

  panel(ctx, x, y + 130, 168, 104);
  const kts = Math.round(state.speedMps / 0.514444);
  label(ctx, "AIRSPEED", x + 16, y + 158, 12);
  label(ctx, `${kts}`, x + 16, y + 192, 34, kts < stallKts + 6 && !state.onGround ? HUD.red : HUD.cream);
  label(ctx, "kt", x + 96, y + 192, 15, HUD.dim);
  label(ctx, `stall ${Math.round(stallKts)} kt · flaps ${state.flaps}`, x + 16, y + 218, 12, HUD.dim);
}

export function gauge(ctx, x, y, w, fraction, colour, warnBelow = 0.15) {
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  const f = Math.max(0, Math.min(1, fraction));
  ctx.fillStyle = f <= warnBelow ? HUD.red : colour;
  if (f > 0.01) {
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(13, w * f), 13, 6); ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillRect(x + w * warnBelow - 1, y - 2, 2, 17);
}

export function fuelChemicalPanel(ctx, width, fuel, chemical) {
  const w = 216, x = width - w - 18, y = 96;
  panel(ctx, x, y, w, 118);
  label(ctx, "FUEL", x + 16, y + 28, 12);
  label(ctx, `${Math.round(fuel.litres)} L`, x + w - 16, y + 28, 15, HUD.cream, "right");
  gauge(ctx, x + 16, y + 38, w - 32, fuel.litres / fuel.capacityL, "#ffb428");
  label(ctx, "SPRAY CHEMICAL", x + 16, y + 78, 12);
  label(ctx, `${Math.round(chemical.litres)} L`, x + w - 16, y + 78, 15, HUD.cream, "right");
  gauge(ctx, x + 16, y + 88, w - 32, chemical.litres / chemical.capacityL, "#52d273", 0.08);
}

export function damagePanel(ctx, width, damageModel) {
  const w = 216, x = width - w - 18, y = 226;
  const rows = damageSummary(damageModel);
  panel(ctx, x, y, w, 36 + rows.length * 21);
  label(ctx, "AIRFRAME DAMAGE", x + 16, y + 26, 12);
  rows.forEach((row, i) => {
    const ry = y + 48 + i * 21;
    label(ctx, row.label, x + 16, ry, 12.5, HUD.cream);
    const bx = x + 100, bw = 56;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.roundRect(bx, ry - 10, bw, 10, 5); ctx.fill();
    const colour = row.health > 65 ? HUD.green : row.health > 35 ? HUD.amber : HUD.red;
    ctx.fillStyle = colour;
    if (row.health > 1) {
      ctx.beginPath(); ctx.roundRect(bx, ry - 10, Math.max(10, bw * row.health / 100), 10, 5); ctx.fill();
    }
    label(ctx, `${row.health}%`, x + w - 14, ry, 12, colour, "right");
  });
}

export function objectiveBanner(ctx, height, sortie, stageIndex, stageDetail) {
  const x = 18, y = height - 132;
  panel(ctx, x, y, 448, 114);
  label(ctx, `SORTIE ${sortie.number} · ${sortie.title.toUpperCase()}`, x + 16, y + 28, 12, HUD.amber);
  sortie.stages.forEach((stage, i) => {
    const done = i < stageIndex;
    const active = i === stageIndex;
    const colour = done ? HUD.green : active ? HUD.cream : HUD.dim;
    const mark = done ? "✓" : active ? "▸" : "·";
    label(ctx, `${mark} ${stage.label}`, x + 16, y + 54 + i * 24, 15, colour);
  });
  if (stageDetail) label(ctx, stageDetail, x + 16, y + 54 + sortie.stages.length * 24, 13, HUD.amber);
}

// Coverage bar while spraying: how much of the block is treated.
export function coverageBar(ctx, width, coveragePct, neededPct) {
  const w = 380, x = width / 2 - w / 2, y = 92;
  panel(ctx, x, y, w, 52, 10);
  label(ctx, "SPRAY COVERAGE", x + 16, y + 24, 11);
  label(ctx, `${Math.round(coveragePct)}% / ${neededPct}%`, x + w - 16, y + 24, 15, HUD.cream, "right");
  gauge(ctx, x + 16, y + 32, w - 32, coveragePct / 100, "#52d273", 0);
  ctx.fillStyle = HUD.amber;
  ctx.fillRect(x + 16 + (w - 32) * neededPct / 100 - 1.5, y + 29, 3, 19);
}

// Strip map, bottom right: every strip coloured by closure, the front as an
// amber band, you as a white arrow. The whole decision on one glance.
export function stripMap(ctx, width, height, state, front, destinationId) {
  const w = 232, h = 196, x = width - w - 18, y = height - h - 18;
  panel(ctx, x, y, w, h);
  label(ctx, "STEPPE STRIPS · FRONT", x + 14, y + 24, 11, HUD.amber);
  const mapX = x + 14, mapY = y + 34, mapW = w - 28, mapH = h - 48;
  ctx.fillStyle = "rgba(233,184,79,0.16)";
  ctx.beginPath(); ctx.roundRect(mapX, mapY, mapW, mapH, 8); ctx.fill();
  const toMap = (wx, wz) => ({
    x: mapX + ((wx + 13000) / 26000) * mapW,
    y: mapY + (1 - (wz + 13000) / 26000) * mapH,
  });
  // River.
  ctx.strokeStyle = "rgba(63,167,196,0.8)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let z = -13000; z <= 13000; z += 1000) {
    const p = toMap(Math.sin(z / 3400) * 2100 + Math.sin(z / 1250) * 480, z);
    if (z === -13000) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // Front band.
  if (front) {
    const top = toMap(0, front.z + front.widthM / 2);
    const bottom = toMap(0, front.z - front.widthM / 2);
    ctx.fillStyle = "rgba(255,140,30,0.4)";
    ctx.fillRect(mapX, Math.max(mapY, top.y), mapW, Math.min(mapY + mapH, bottom.y) - Math.max(mapY, top.y));
    ctx.fillStyle = HUD.amber;
    ctx.fillRect(mapX, Math.max(mapY, top.y) - 1.5, mapW, 3);
    label(ctx, front.name.toUpperCase(), mapX + 6, Math.max(mapY + 13, top.y - 6), 10, HUD.amber);
  }
  for (const a of AIRFIELDS) {
    const p = toMap(a.x, a.z);
    const stateName = front ? airfieldClosure(front, a) : CLOSURE.OPEN;
    const colour = stateName === CLOSURE.CLOSED ? HUD.red : stateName === CLOSURE.AT_RISK ? HUD.amber : HUD.green;
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, a.id === destinationId ? 6 : 4.4, 0, Math.PI * 2); ctx.fill();
    if (a.id === destinationId) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 9.5, 0, Math.PI * 2); ctx.stroke();
    }
    if (stateName === CLOSURE.CLOSED) {
      ctx.strokeStyle = HUD.red; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y - 6); ctx.lineTo(p.x + 6, p.y + 6);
      ctx.moveTo(p.x + 6, p.y - 6); ctx.lineTo(p.x - 6, p.y + 6);
      ctx.stroke();
    }
    label(ctx, a.town, p.x + 8, p.y + 4, 10.5, HUD.cream);
  }
  // You.
  const me = toMap(state.x, state.z);
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(state.headingDeg * Math.PI / 180);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// The decision the front forces, priced both ways, keys to commit.
export function decisionCard(ctx, width, height, options) {
  const w = 560, h = 252, x = width / 2 - w / 2, y = height * 0.19;
  ctx.fillStyle = "rgba(20,16,4,0.16)";
  ctx.fillRect(0, 0, width, height);
  panel(ctx, x, y, w, h, 16);
  ctx.strokeStyle = HUD.amber;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.stroke();
  label(ctx, "⚠ THE FRONT HAS CLOSED YOUR STRIP", x + w / 2, y + 40, 19, HUD.amber, "center");
  label(ctx, `${options.destination.name} is inside the swarm. Choose, pilot.`,
        x + w / 2, y + 66, 14.5, HUD.cream, "center");

  const colW = (w - 48) / 2;
  // Push through.
  panel(ctx, x + 16, y + 84, colW, 112, 12);
  label(ctx, "[1] PUSH THROUGH", x + 16 + colW / 2, y + 114, 16, HUD.red, "center");
  label(ctx, `${(options.pushThrough.distM / 1000).toFixed(1)} km · straight line`, x + 16 + colW / 2, y + 140, 13, HUD.cream, "center");
  label(ctx, `≈${options.pushThrough.expectedDamage} airframe damage`, x + 16 + colW / 2, y + 162, 13, HUD.amber, "center");
  label(ctx, `${Math.round(options.pushThrough.fuelL)} L fuel`, x + 16 + colW / 2, y + 184, 13, HUD.dim, "center");
  // Divert.
  panel(ctx, x + 32 + colW, y + 84, colW, 112, 12);
  if (options.divert) {
    label(ctx, "[2] DIVERT", x + 32 + colW * 1.5, y + 114, 16, HUD.green, "center");
    label(ctx, `${options.divert.airfield.name} · ${(options.divert.distM / 1000).toFixed(1)} km`, x + 32 + colW * 1.5, y + 140, 13, HUD.cream, "center");
    label(ctx, "clean air, longer leg", x + 32 + colW * 1.5, y + 162, 13, HUD.dim, "center");
    label(ctx, `${Math.round(options.divert.fuelL)} L fuel`, x + 32 + colW * 1.5, y + 184, 13, HUD.dim, "center");
  }
  label(ctx, "The front keeps moving while you decide.", x + w / 2, y + h - 18, 12.5, HUD.dim, "center");
}

export function warningBanner(ctx, width, text, colour = HUD.red) {
  const w = Math.max(300, text.length * 11 + 48);
  const x = width / 2 - w / 2, y = 152;
  panel(ctx, x, y, w, 40, 10);
  label(ctx, text, width / 2, y + 27, 16, colour, "center");
}

export function controlsHint(ctx, width, height) {
  label(ctx, "←→ roll · ↑↓ pitch · W/S throttle · F flaps · SPACE spray · B brake · drag mouse to steer",
        width / 2 + 96, height - 14, 12, "rgba(20,50,50,0.8)", "center");
}
