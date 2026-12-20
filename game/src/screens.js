// Screens: the season map where the front's progress is plain to see, and
// the debrief where the landing grade, the flight recorder trace and the
// refit shop share one page. Cream paper, teal ink, amber warnings — the
// steppe's own paperwork.

import { AIRFIELDS, FEATS, REFITS, SORTIES, STEPPE } from "./data.js";
import { airfieldClosure, CLOSURE, minutesToClosure } from "./weather-front.js";
import { landingReportRows } from "./landing-grade.js";
import { tracePolylines } from "./flight-recorder.js";
import { seasonLogLines } from "./career-log.js";
import { drawAircraft } from "./renderer.js";

export const PAPER = {
  bg: "#f6ecd4",
  panel: "#fffaf0",
  ink: "#173f3a",
  dim: "#5d7268",
  teal: "#14635d",
  amber: "#d98a12",
  red: "#c23b2a",
  green: "#2e8b47",
  line: "#d9c9a3",
};

function card(ctx, x, y, w, h, fill = PAPER.panel) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PAPER.line;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, size = 14, colour = PAPER.ink, align = "left", weight = "bold") {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size = 13, colour = PAPER.ink) {
  ctx.font = `bold ${size}px Verdana, Geneva, sans-serif`;
  const words = str.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, size, colour);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) text(ctx, line, x, cy, size, colour);
  return cy;
}

function paperBackground(ctx, width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#f9f0da");
  grad.addColorStop(1, "#eeddb4");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Faint field patchwork along the bottom edge.
  const colours = ["#e9b84f", "#8fbf5f", "#f2cd72", "#6fa84e", "#dfa63e", "#a9c46a"];
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = colours[i % colours.length] + "55";
    ctx.fillRect(i * (width / 16), height - 26 - (i % 3) * 9, width / 16 - 3, 40);
  }
}

// --- Season map (the cover) -------------------------------------------------

export function drawSeasonMap(ctx, width, height, view) {
  paperBackground(ctx, width, height);
  const { front, sortie, sortieIndex, careerLog, hangar, fuelPlan } = view;

  text(ctx, "SWARMWARD", 36, 62, 46, PAPER.teal);
  text(ctx, "Spraying the Auric Steppe's wheat towns ahead of the locust front",
       38, 90, 16.5, PAPER.dim);
  text(ctx, `${STEPPE.seasonName} · 9 sorties · 18 stages · 3 locust fronts · 16 refits · 20 feats`,
       38, 114, 13, PAPER.amber);

  // Map panel.
  const mx = 36, my = 132, mw = 742, mh = height - my - 36;
  card(ctx, mx, my, mw, mh);
  const plotX = mx + 22, plotY = my + 22, plotW = mw - 44, plotH = mh - 44;
  const toMap = (wx, wz) => ({
    x: plotX + ((wx + 13000) / 26000) * plotW,
    y: plotY + (1 - (wz + 13000) / 26000) * plotH,
  });
  // Field patchwork.
  ctx.save();
  ctx.beginPath(); ctx.roundRect(plotX, plotY, plotW, plotH, 10); ctx.clip();
  const colours = ["#f0c35e", "#e5ac45", "#f6d67e", "#9cc46a", "#7db35c", "#e9b84f", "#b5cc7d"];
  const cellW = plotW / 13, cellH = plotH / 11;
  for (let i = 0; i < 13; i++) {
    for (let j = 0; j < 11; j++) {
      ctx.fillStyle = colours[(i * 7 + j * 13 + ((i + j) % 3)) % colours.length];
      ctx.fillRect(plotX + i * cellW, plotY + j * cellH, cellW - 2, cellH - 2);
    }
  }
  // Pivot circles.
  ctx.fillStyle = "rgba(93,162,78,0.85)";
  for (const [cx, cy, r] of [[0.24, 0.3, 34], [0.62, 0.22, 40], [0.4, 0.66, 36], [0.78, 0.58, 30], [0.16, 0.8, 28]]) {
    ctx.beginPath();
    ctx.ellipse(plotX + cx * plotW, plotY + cy * plotH, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // River Sarn.
  ctx.strokeStyle = "#3fa7c4";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let z = -13000; z <= 13000; z += 650) {
    const p = toMap(Math.sin(z / 3400) * 2100 + Math.sin(z / 1250) * 480, z);
    if (z === -13000) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  text(ctx, "River Sarn", plotX + plotW * 0.47, plotY + plotH * 0.52, 12, "#1d6f8a");

  // The front: hatched amber band with a hard leading edge.
  if (front) {
    const top = toMap(0, front.z + front.widthM / 2);
    const bottom = toMap(0, front.z - front.widthM / 2);
    const bandTop = Math.max(plotY, top.y);
    const bandBottom = Math.min(plotY + plotH, bottom.y);
    if (bandBottom > bandTop) {
      ctx.fillStyle = "rgba(217,122,18,0.34)";
      ctx.fillRect(plotX, bandTop, plotW, bandBottom - bandTop);
      ctx.strokeStyle = "rgba(160,84,8,0.5)";
      ctx.lineWidth = 2;
      for (let hx = plotX - plotH; hx < plotX + plotW; hx += 22) {
        ctx.beginPath();
        ctx.moveTo(hx, bandBottom);
        ctx.lineTo(hx + (bandBottom - bandTop), bandTop);
        ctx.stroke();
      }
      // Locust specks in the band.
      ctx.fillStyle = "rgba(120,64,8,0.8)";
      for (let i = 0; i < 130; i++) {
        const sx = plotX + ((i * 733) % plotW);
        const sy = bandTop + ((i * 389) % Math.max(8, bandBottom - bandTop));
        ctx.beginPath();
        ctx.ellipse(sx, sy, 3.4, 1.5, (i % 7) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#b45f06";
      ctx.fillRect(plotX, bandTop - 2, plotW, 4);
      text(ctx, `🦗 ${front.name.toUpperCase()} — MOVING NORTH`, plotX + 14, bandTop - 12, 14, "#9c5204");
    }
  }

  // Next sortie route: home strip, spray block, destination.
  if (sortie) {
    const from = AIRFIELDS.find((a) => a.id === sortie.from);
    const to = AIRFIELDS.find((a) => a.id === sortie.to);
    const spray = sortie.stages.find((s) => s.kind === "spray");
    const pFrom = toMap(from.x, from.z);
    const pSpray = toMap(spray.x, spray.z);
    const pTo = toMap(to.x, to.z);
    ctx.strokeStyle = PAPER.teal;
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(pFrom.x, pFrom.y);
    ctx.lineTo(pSpray.x, pSpray.y);
    ctx.lineTo(pTo.x, pTo.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Spray block ring.
    ctx.strokeStyle = "#d98a12";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(pSpray.x, pSpray.y, 34, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, "SPRAY BLOCK", pSpray.x, pSpray.y - 32, 11, "#9c5204", "center");
    drawAircraft(ctx, pFrom.x + 6, pFrom.y - 30, 0.34, -8, 0);
  }

  // Strips with closure chips.
  for (const a of AIRFIELDS) {
    const p = toMap(a.x, a.z);
    const state = front ? airfieldClosure(front, a) : CLOSURE.OPEN;
    const colour = state === CLOSURE.CLOSED ? PAPER.red : state === CLOSURE.AT_RISK ? PAPER.amber : PAPER.green;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, 6.4, 0, Math.PI * 2); ctx.fill();
    if (state === CLOSURE.CLOSED) {
      ctx.strokeStyle = PAPER.red;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - 10, p.y - 10); ctx.lineTo(p.x + 10, p.y + 10);
      ctx.moveTo(p.x + 10, p.y - 10); ctx.lineTo(p.x - 10, p.y + 10);
      ctx.stroke();
    }
    const chip = state === CLOSURE.CLOSED ? "CLOSED"
      : state === CLOSURE.AT_RISK ? `AT RISK · ${Math.round(minutesToClosure(front, a))} min`
      : "OPEN";
    const labelText = `${a.town} · ${chip}`;
    ctx.font = "bold 12px Verdana, sans-serif";
    const tw = ctx.measureText(labelText).width + 16;
    const chipX = Math.min(plotX + plotW - tw - 4, p.x + 13);
    const chipY = Math.max(plotY + 4, p.y - 12);
    ctx.beginPath(); ctx.roundRect(chipX, chipY, tw, 23, 7);
    ctx.fillStyle = "rgba(255,250,240,0.94)"; ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, labelText, chipX + 8, chipY + 16, 12, colour === PAPER.green ? PAPER.ink : colour);
  }
  ctx.restore();

  // Right column: season state, next sortie, career log.
  const rx = mx + mw + 22, rw = width - rx - 36;
  let ry = 132;
  card(ctx, rx, ry, rw, 128);
  text(ctx, "THE SEASON", rx + 18, ry + 32, 13, PAPER.amber);
  text(ctx, `Sortie ${Math.min(sortieIndex + 1, 9)} of 9`, rx + 18, ry + 62, 24, PAPER.ink);
  text(ctx, front ? front.name : "Season complete", rx + 18, ry + 88, 15, PAPER.teal);
  text(ctx, `${hangar.scrip} scrip · ${hangar.owned.size}/${REFITS.length} refits · ${careerLog.featsEarned.size}/${FEATS.length} feats`,
       rx + 18, ry + 112, 13.5, PAPER.dim);
  // Progress pips.
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i < sortieIndex ? PAPER.green : i === sortieIndex ? PAPER.amber : "#e2d3ac";
    ctx.beginPath();
    ctx.arc(rx + rw - 24 - (8 - i) * 22, ry + 52, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ry += 142;

  if (sortie) {
    card(ctx, rx, ry, rw, 196);
    text(ctx, `NEXT SORTIE · ${sortie.pay} SCRIP`, rx + 18, ry + 32, 13, PAPER.amber);
    text(ctx, sortie.title, rx + 18, ry + 60, 20, PAPER.ink);
    sortie.stages.forEach((stage, i) => {
      text(ctx, `${i + 1}. ${stage.label}`, rx + 18, ry + 90 + i * 26, 14.5, PAPER.teal);
    });
    if (fuelPlan) {
      text(ctx, `Fuel plan: ${Math.round(fuelPlan.totalL)} L + ${Math.round(fuelPlan.reserveL)} L reserve` +
                (fuelPlan.feasible ? " — feasible" : " — TIGHT"),
           rx + 18, ry + 150, 13, fuelPlan.feasible ? PAPER.green : PAPER.red);
    }
    text(ctx, front ? front.def.brief : "", rx + 18, ry + 176, 12.5, PAPER.dim);
    ry += 210;
  }

  card(ctx, rx, ry, rw, 168);
  text(ctx, "CAREER LOG", rx + 18, ry + 32, 13, PAPER.amber);
  const lines = seasonLogLines(careerLog, 5);
  if (lines.length === 0) {
    wrapText(ctx, "No sorties flown yet. The wheat is standing, the swarm is coming, and the Amberwing is fuelled.",
             rx + 18, ry + 60, rw - 36, 20, 13.5, PAPER.dim);
  } else {
    lines.forEach((line, i) => {
      wrapText(ctx, `· ${line}`, rx + 18, ry + 60 + i * 24, rw - 36, 18, 13, PAPER.ink);
    });
  }
  ry += 182;

  // Fly button.
  ctx.beginPath(); ctx.roundRect(rx, ry, rw, 62, 14);
  ctx.fillStyle = PAPER.teal; ctx.fill();
  text(ctx, sortie ? "▶  FLY THE SORTIE  (Enter)" : "SEASON COMPLETE — HARVEST SAVED",
       rx + rw / 2, ry + 39, 18, "#ffffff", "center");
  text(ctx, "←→ roll · ↑↓ pitch · W/S throttle · F flaps · SPACE spray · B brake",
       rx + rw / 2, ry + 88, 12.5, PAPER.dim, "center");
}

// --- Debrief: grade, recorder, refit shop -----------------------------------

export function drawReport(ctx, width, height, view) {
  paperBackground(ctx, width, height);
  const { sortie, touchdown, landingGrade, recorder, hangar, shopRows,
          payScrip, newFeats, decisionLabel, careerLog, isLastSortie } = view;

  text(ctx, "SORTIE DEBRIEF", 36, 58, 34, PAPER.teal);
  text(ctx, `${sortie.title} — ${decisionLabel}`, 38, 84, 16, PAPER.dim);
  text(ctx, `+${payScrip} scrip · balance ${hangar.scrip}`, width - 36, 58, 19, PAPER.amber, "right");

  // Landing grade card.
  const gx = 36, gy = 108, gw = 400, gh = 330;
  card(ctx, gx, gy, gw, gh);
  text(ctx, "LANDING GRADE", gx + 20, gy + 34, 13, PAPER.amber);
  const gradeColour = landingGrade.grade === "A" ? PAPER.green
    : landingGrade.grade === "B" ? PAPER.teal
    : landingGrade.grade === "C" ? PAPER.amber : PAPER.red;
  text(ctx, landingGrade.grade, gx + 64, gy + 158, 118, gradeColour, "center");
  text(ctx, `${landingGrade.score}/100`, gx + 64, gy + 192, 19, PAPER.dim, "center");
  wrapText(ctx, landingGrade.headline, gx + 140, gy + 84, gw - 160, 21, 14.5, PAPER.ink);
  landingGrade.notes.slice(0, 2).forEach((note, i) => {
    wrapText(ctx, `· ${note}`, gx + 140, gy + 138 + i * 44, gw - 160, 18, 12.5, PAPER.dim);
  });
  const rows = landingReportRows(touchdown, landingGrade).slice(0, 6);
  rows.forEach(([k, v], i) => {
    const rowY = gy + 228 + i * 17;
    text(ctx, k, gx + 20, rowY, 12.5, PAPER.dim);
    text(ctx, v, gx + gw - 20, rowY, 12.5, PAPER.ink, "right");
  });

  // Flight recorder trace.
  const tx = 36, ty = gy + gh + 18, tw = 742, th = height - ty - 36;
  card(ctx, tx, ty, tw, th);
  text(ctx, "FLIGHT RECORDER", tx + 20, ty + 32, 13, PAPER.amber);
  const lines = tracePolylines(recorder);
  text(ctx, `${Math.round(lines.durationS)} s · max ${Math.round(lines.maxAltM)} m · max ${Math.round(lines.maxSpeedKts)} kt`,
       tx + tw - 20, ty + 32, 13, PAPER.dim, "right");
  const plotX = tx + 24, plotY = ty + 48, plotW = tw - 48, plotH = th - 96;
  ctx.fillStyle = "#f3e9cf";
  ctx.beginPath(); ctx.roundRect(plotX, plotY, plotW, plotH, 8); ctx.fill();
  // Swarm band shading under the trace.
  ctx.fillStyle = "rgba(217,122,18,0.35)";
  for (const p of lines.swarmBand) {
    if (p.y > 0.05) ctx.fillRect(plotX + p.x * plotW - 2, plotY, 4, plotH);
  }
  const drawLine = (points, colour, widthPx) => {
    if (points.length < 2) return;
    ctx.strokeStyle = colour;
    ctx.lineWidth = widthPx;
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((p, i) => {
      const px = plotX + p.x * plotW;
      const py = plotY + (1 - p.y) * plotH;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };
  drawLine(lines.altitude, PAPER.teal, 3);
  drawLine(lines.speed, PAPER.amber, 2.4);
  text(ctx, "— altitude", plotX + 8, plotY + plotH + 24, 12.5, PAPER.teal);
  text(ctx, "— speed", plotX + 110, plotY + plotH + 24, 12.5, PAPER.amber);
  text(ctx, "▓ inside the swarm", plotX + 196, plotY + plotH + 24, 12.5, "#b45f06");
  // Events pinned on the trace.
  recorder.events.slice(0, 5).forEach((event, i) => {
    const t0 = recorder.samples[0]?.t ?? 0;
    const fx = lines.durationS ? (event.t - t0) / lines.durationS : 0;
    if (fx < 0 || fx > 1) return;
    const px = plotX + fx * plotW;
    ctx.strokeStyle = "rgba(23,63,58,0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(px, plotY); ctx.lineTo(px, plotY + plotH); ctx.stroke();
    const labelY = plotY + 15 + (i % 3) * 15;
    ctx.font = "bold 10.5px Verdana, sans-serif";
    const tw2 = ctx.measureText(event.label).width + 8;
    ctx.fillStyle = "rgba(255,250,240,0.85)";
    ctx.fillRect(px + 3, labelY - 11, tw2, 14);
    text(ctx, event.label, px + 7, labelY, 10.5, PAPER.ink);
  });

  // Refit shop.
  const sx = 458, sy = 108, sw = width - sx - 36, sh = 330;
  card(ctx, sx, sy, sw, sh);
  text(ctx, `REFIT SHOP · ${hangar.owned.size}/${REFITS.length} FITTED`, sx + 20, sy + 34, 13, PAPER.amber);
  text(ctx, `${hangar.scrip} scrip`, sx + sw - 20, sy + 34, 15, PAPER.ink, "right");
  shopRows.slice(0, 6).forEach((row, i) => {
    const rowY = sy + 62 + i * 45;
    ctx.beginPath(); ctx.roundRect(sx + 14, rowY - 27, sw - 28, 44, 9);
    ctx.fillStyle = row.owned ? "#e4f0e2" : row.affordable ? "#fff4dc" : "#f1e8d2";
    ctx.fill();
    ctx.strokeStyle = PAPER.line; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, `${i + 1}. ${row.refit.name}`, sx + 26, rowY, 15, PAPER.ink);
    text(ctx, row.refit.blurb, sx + 26, rowY + 14, 11.5, PAPER.dim);
    text(ctx, row.owned ? "FITTED ✓" : `${row.refit.cost} scrip`,
         sx + sw - 26, rowY + 2, 14, row.owned ? PAPER.green : row.affordable ? PAPER.amber : PAPER.dim, "right");
  });
  text(ctx, "Press 1–6 to fit a refit · repairs are quoted in the hangar",
       sx + 20, sy + sh - 14, 12, PAPER.dim);

  // Feats + next.
  const fx = 800, fy = ty, fw = width - fx - 36, fh = th;
  card(ctx, fx, fy, fw, fh);
  text(ctx, "FEATS", fx + 18, fy + 32, 13, PAPER.amber);
  if (newFeats.length > 0) {
    newFeats.slice(0, 3).forEach((feat, i) => {
      text(ctx, `★ ${feat.name}`, fx + 18, fy + 62 + i * 26, 15, PAPER.teal);
    });
  } else {
    text(ctx, `${careerLog.featsEarned.size}/${FEATS.length} earned this season`, fx + 18, fy + 62, 13.5, PAPER.dim);
  }
  const logLines = seasonLogLines(careerLog, 3);
  if (logLines.length > 0) {
    text(ctx, "SEASON SO FAR", fx + 18, fy + 148, 11.5, PAPER.amber);
    logLines.forEach((line, i) => {
      wrapText(ctx, `· ${line}`, fx + 18, fy + 170 + i * 30, fw - 36, 15, 11.5, PAPER.dim);
    });
  }
  text(ctx, isLastSortie ? "The harvest stands. Season complete." : "Enter — back to the season map",
       fx + 18, fy + fh - 20, 13.5, PAPER.teal);
  drawAircraft(ctx, fx + fw / 2, fy + fh - 92, 0.62, -6, 0);
}
