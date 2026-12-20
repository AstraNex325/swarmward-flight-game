// Renderer: a bright steppe in true perspective. Field patchwork, pivot
// circles, the River Sarn, grain towns, strips with painted thresholds,
// the amber wall of the swarm, and a crop-duster drawn big enough to read.
// Canvas 2D with a painter's sort; no library, no assets, all procedural.

import { AIRFIELDS } from "./data.js";
import { runwayFrame } from "./world.js";

export function createCamera(state, width, height) {
  clipSize = { width, height };
  const headingRad = state.headingDeg * Math.PI / 180;
  const pitchRad = (state.pitchDeg - 9) * Math.PI / 180; // camera looks a touch down
  const fwd = {
    x: Math.sin(headingRad) * Math.cos(pitchRad),
    y: Math.sin(pitchRad),
    z: Math.cos(headingRad) * Math.cos(pitchRad),
  };
  const right = { x: Math.cos(headingRad), y: 0, z: -Math.sin(headingRad) };
  const up = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x,
  };
  const backM = 46;
  const cam = {
    x: state.x - Math.sin(headingRad) * backM,
    y: state.altM + 13,
    z: state.z - Math.cos(headingRad) * backM,
  };
  const focal = height * 0.8;
  return {
    width, height, focal, cam, fwd, right, up,
    project(x, y, z) {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (cz < 3) return null;
      const cx = dx * right.x + dy * right.y + dz * right.z;
      const cy = dx * up.x + dy * up.y + dz * up.z;
      return {
        x: width / 2 + (cx / cz) * focal,
        y: height / 2 - (cy / cz) * focal,
        depth: cz,
        scale: focal / cz,
      };
    },
  };
}

// Sutherland–Hodgman clip to a padded viewport, so ground polygons that
// straddle the camera plane render their visible part instead of streaking.
function clipToViewport(points, width, height) {
  const pad = 90;
  const edges = [
    (p) => p.x >= -pad, (p) => p.x <= width + pad,
    (p) => p.y >= -pad, (p) => p.y <= height + pad,
  ];
  const intersect = (a, b, edge) => {
    const t = edge === 0 ? (-pad - a.x) / (b.x - a.x)
      : edge === 1 ? (width + pad - a.x) / (b.x - a.x)
      : edge === 2 ? (-pad - a.y) / (b.y - a.y)
      : (height + pad - a.y) / (b.y - a.y);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
  let out = points;
  for (let e = 0; e < 4; e++) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const curIn = edges[e](cur);
      const prevIn = edges[e](prev);
      if (curIn && !prevIn) out.push(intersect(prev, cur, e), cur);
      else if (curIn) out.push(cur);
      else if (prevIn) out.push(intersect(prev, cur, e));
    }
    if (out.length === 0) break;
  }
  return out;
}

let clipSize = { width: 1280, height: 800 };
function poly(ctx, points, fill, stroke) {
  if (points.some((p) => !p)) return;
  const clipped = clipToViewport(points, clipSize.width, clipSize.height);
  if (clipped.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(clipped[0].x, clipped[0].y);
  for (let i = 1; i < clipped.length; i++) ctx.lineTo(clipped[i].x, clipped[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

export function drawSky(ctx, width, height, timeS) {
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  grad.addColorStop(0, "#5db4ef");
  grad.addColorStop(0.55, "#9fd7f7");
  grad.addColorStop(1, "#e8f6fd");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Sun with a warm halo, high over the steppe.
  const sunX = width * 0.8, sunY = height * 0.13;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, "rgba(255,244,190,0.95)");
  halo.addColorStop(0.25, "rgba(255,236,160,0.45)");
  halo.addColorStop(1, "rgba(255,236,160,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = "#fff7cf";
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
}

export function drawClouds(ctx, camera, timeS) {
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  for (let i = 0; i < 26; i++) {
    const seed = i * 137.5;
    const wx = ((seed * 733) % 24000) - 12000 + timeS * 6;
    const wz = ((seed * 389) % 24000) - 12000;
    const wy = 620 + (i % 5) * 90;
    const p = camera.project(wx, wy, wz);
    if (!p || p.depth > 15000) continue;
    const w = Math.min(250, 200 * p.scale * 0.14 + 46);
    if (p.x < -w || p.x > camera.width + w) continue;
    cloudPuff(ctx, p.x, p.y, w);
  }
}

function cloudPuff(ctx, x, y, w) {
  const h = w * 0.3;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, h * 0.62, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.3, y + h * 0.16, w * 0.34, h * 0.5, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.3, y + h * 0.14, w * 0.36, h * 0.52, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.08, y - h * 0.34, w * 0.3, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Distant blue hills on the northern horizon.
export function drawHills(ctx, camera) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const x = -14000 + i * 1200;
    const h = 260 + Math.sin(i * 1.7) * 130 + Math.sin(i * 0.6) * 90;
    pts.push(camera.project(x, h, 13800));
  }
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(-40, camera.height * 0.62);
  for (const p of pts) ctx.lineTo(p.x, Math.min(p.y, camera.height * 0.62));
  ctx.lineTo(camera.width + 40, camera.height * 0.62);
  ctx.closePath();
  ctx.fillStyle = "rgba(110,150,180,0.55)";
  ctx.fill();
}

// The ground pass: fields, river, roads, strips, towns, landmarks, all in
// one painter-sorted list so the steppe occludes itself honestly.
export function drawGround(ctx, camera, world, state, front) {
  const drawList = [];
  const viewM = 8200;

  for (const f of world.fields) {
    const dx = f.x - state.x, dz = f.z - state.z;
    if (dx * dx + dz * dz > viewM * viewM) continue;
    const hw = f.w / 2, hd = f.d / 2;
    const corners = [
      camera.project(f.x - hw, 0, f.z - hd),
      camera.project(f.x + hw, 0, f.z - hd),
      camera.project(f.x + hw, 0, f.z + hd),
      camera.project(f.x - hw, 0, f.z + hd),
    ];
    if (corners.some((c) => !c)) continue;
    const depth = Math.max(...corners.map((c) => c.depth));
    drawList.push({ depth, draw: () => {
      poly(ctx, corners, hazeColour(f.colour, depth), "rgba(110,82,36,0.28)");
      // Plough inset: a paler inner field so close ground has texture.
      if (depth < 2600 && !f.pivot) {
        const iw = hw * 0.78, id = hd * 0.78;
        const inset = [
          camera.project(f.x - iw, 0.25, f.z - id),
          camera.project(f.x + iw, 0.25, f.z - id),
          camera.project(f.x + iw, 0.25, f.z + id),
          camera.project(f.x - iw, 0.25, f.z + id),
        ];
        if (inset.every((c) => c)) {
          poly(ctx, inset, shade(f.colour, f.plough ? 1.09 : 0.93));
        }
      }
      if (f.pivot) {
        const radius = Math.min(hw, hd) * 0.92;
        const disc = [];
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          disc.push(camera.project(f.x + Math.cos(a) * radius, 0.4, f.z + Math.sin(a) * radius));
        }
        if (disc.every((c) => c)) {
          poly(ctx, disc, "#5da24e", "rgba(255,255,255,0.45)");
          const centre = camera.project(f.x, 0.6, f.z);
          const armEnd = camera.project(f.x + radius, 0.6, f.z);
          if (centre && armEnd) {
            ctx.strokeStyle = "rgba(255,255,255,0.65)";
            ctx.lineWidth = Math.max(1, centre.scale * 1.6);
            ctx.beginPath();
            ctx.moveTo(centre.x, centre.y);
            ctx.lineTo(armEnd.x, armEnd.y);
            ctx.stroke();
          }
        }
      }
    } });
  }

  // River Sarn ribbon.
  for (let i = 0; i < world.river.length - 1; i++) {
    const a = world.river[i], b = world.river[i + 1];
    if (Math.hypot(a.x - state.x, a.z - state.z) > viewM) continue;
    const corners = [
      camera.project(a.x - 70, 0.6, a.z), camera.project(a.x + 70, 0.6, a.z),
      camera.project(b.x + 70, 0.6, b.z), camera.project(b.x - 70, 0.6, b.z),
    ];
    if (corners.some((c) => !c)) continue;
    const depth = Math.max(...corners.map((c) => c.depth));
    drawList.push({ depth: depth - 2, draw: () => poly(ctx, corners, "#3fa7c4", "rgba(255,255,255,0.35)") });
  }

  // Strips: asphalt, thresholds, centreline, edge markers, windsock pole.
  for (const airfield of AIRFIELDS) {
    if (Math.hypot(airfield.x - state.x, airfield.z - state.z) > viewM) continue;
    const frame = runwayFrame(airfield);
    const corner = (along, across, y = 0.8) => camera.project(
      frame.centre.x + frame.along.x * along + frame.across.x * across, y,
      frame.centre.z + frame.along.z * along + frame.across.z * across);
    const hl = frame.halfLengthM, hw = frame.halfWidthM;
    const centreP = corner(0, 0);
    if (!centreP) continue;
    const depth = centreP.depth + hl;
    drawList.push({ depth: depth - 4, draw: () => {
      // Slab in segments: the segment under the camera may be clipped away
      // without taking the whole strip with it.
      const segments = 10;
      for (let seg = 0; seg < segments; seg++) {
        const a0 = -hl + (seg / segments) * hl * 2;
        const a1 = -hl + ((seg + 1) / segments) * hl * 2;
        poly(ctx, [corner(a0, -hw - 9, 0.5), corner(a1, -hw - 9, 0.5),
                   corner(a1, hw + 9, 0.5), corner(a0, hw + 9, 0.5)],
             "rgba(240,230,205,0.55)");
        poly(ctx, [corner(a0, -hw), corner(a1, -hw), corner(a1, hw), corner(a0, hw)],
             "#4a4f57");
      }
      // Threshold piano keys at both ends.
      for (const endSign of [-1, 1]) {
        for (let k = -2; k <= 2; k++) {
          const a0 = endSign * (hl - 44), a1 = endSign * (hl - 8);
          poly(ctx, [corner(a0, k * 8 - 2.6, 1.1), corner(a1, k * 8 - 2.6, 1.1),
                     corner(a1, k * 8 + 2.6, 1.1), corner(a0, k * 8 + 2.6, 1.1)], "#f5f2e8");
        }
      }
      // Centreline dashes.
      for (let a = -hl + 70; a < hl - 60; a += 64) {
        poly(ctx, [corner(a, -1.5, 1.1), corner(a + 34, -1.5, 1.1),
                   corner(a + 34, 1.5, 1.1), corner(a, 1.5, 1.1)], "#f5f2e8");
      }
      // Edge markers.
      for (let a = -hl; a <= hl; a += 120) {
        for (const side of [-1, 1]) {
          const p = corner(a, side * (hw + 7), 2.2);
          if (!p) continue;
          const s = Math.max(1.6, p.scale * 2.4);
          ctx.fillStyle = "#ffcf4d";
          ctx.fillRect(p.x - s / 2, p.y - s, s, s);
        }
      }
    } });
  }

  // Town buildings as shaded boxes; silos taller and pale.
  for (const b of world.towns) {
    const dx = b.x - state.x, dz = b.z - state.z;
    const dist2 = dx * dx + dz * dz;
    if (dist2 > 5600 * 5600) continue;
    const hw = b.w / 2, hd = b.d / 2, h = b.silo ? b.h * 2.1 : b.h;
    const base = [
      camera.project(b.x - hw, 0, b.z - hd), camera.project(b.x + hw, 0, b.z - hd),
      camera.project(b.x + hw, 0, b.z + hd), camera.project(b.x - hw, 0, b.z + hd),
    ];
    const top = [
      camera.project(b.x - hw, h, b.z - hd), camera.project(b.x + hw, h, b.z - hd),
      camera.project(b.x + hw, h, b.z + hd), camera.project(b.x - hw, h, b.z + hd),
    ];
    if (base.some((c) => !c) || top.some((c) => !c)) continue;
    const depth = Math.max(...base.map((c) => c.depth));
    drawList.push({ depth: depth - 6, draw: () => {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        poly(ctx, [base[i], base[j], top[j], top[i]], shade(b.colour, i % 2 ? 0.82 : 0.94));
      }
      poly(ctx, top, b.silo ? "#d8d2c4" : b.roof);
    } });
  }

  // Trees and windpumps for low-level scale.
  for (const m of world.landmarks) {
    if (Math.hypot(m.x - state.x, m.z - state.z) > 4200) continue;
    const base = camera.project(m.x, 0, m.z);
    const tip = camera.project(m.x, m.size, m.z);
    if (!base || !tip) continue;
    drawList.push({ depth: base.depth - 3, draw: () => {
      if (m.kind === "tree") {
        ctx.strokeStyle = "#7a5a38";
        ctx.lineWidth = Math.max(1, base.scale * 1.6);
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
        const r = Math.max(2, m.size * 0.55 * base.scale);
        ctx.fillStyle = "#4e7d3a";
        ctx.beginPath(); ctx.ellipse(tip.x, tip.y, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#63954c";
        ctx.beginPath(); ctx.ellipse(tip.x - r * 0.3, tip.y - r * 0.3, r * 0.6, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = "#8b93a0";
        ctx.lineWidth = Math.max(1, base.scale * 1.2);
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
        const r = Math.max(2, m.size * 0.42 * base.scale);
        ctx.strokeStyle = "#c7ccd4";
        for (let k = 0; k < 6; k++) {
          const a = k * Math.PI / 3 + performance.now() / 900;
          ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
          ctx.lineTo(tip.x + Math.cos(a) * r, tip.y + Math.sin(a) * r); ctx.stroke();
        }
      }
    } });
  }

  drawList.sort((a, b) => b.depth - a.depth);
  for (const item of drawList) item.draw();
}

// Distance haze: far fields pale toward the sky so depth reads.
function hazeColour(hex, depthM) {
  const t = Math.max(0, Math.min(0.55, (depthM - 2400) / 9000));
  if (t <= 0) return hex;
  const n = parseInt(hex.slice(1), 16);
  const mix = (c, sky) => Math.round(c + (sky - c) * t);
  return `rgb(${mix((n >> 16) & 255, 196)},${mix((n >> 8) & 255, 226)},${mix(n & 255, 240)})`;
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * factor);
  const g = Math.min(255, ((n >> 8) & 255) * factor);
  const b = Math.min(255, (n & 255) * factor);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// The spray block: a glowing ground ring, corner flags and a light beam so
// the objective reads from kilometres out.
export function drawTargetRing(ctx, camera, target, coveragePct, timeS) {
  const segments = 40;
  ctx.lineWidth = 3;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0 = camera.project(target.x + Math.cos(a0) * target.radiusM, 2, target.z + Math.sin(a0) * target.radiusM);
    const p1 = camera.project(target.x + Math.cos(a1) * target.radiusM, 2, target.z + Math.sin(a1) * target.radiusM);
    if (!p0 || !p1) continue;
    const done = (i / segments) * 100 < coveragePct;
    ctx.strokeStyle = done ? "rgba(64,200,120,0.95)" : "rgba(255,180,40,0.95)";
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  const centre = camera.project(target.x, 0, target.z);
  const top = camera.project(target.x, 190 + Math.sin(timeS * 2) * 14, target.z);
  if (centre && top) {
    const grad = ctx.createLinearGradient(0, top.y, 0, centre.y);
    grad.addColorStop(0, "rgba(255,190,60,0)");
    grad.addColorStop(1, "rgba(255,190,60,0.4)");
    ctx.fillStyle = grad;
    const w = Math.max(6, centre.scale * 26);
    ctx.fillRect(centre.x - w / 2, top.y, w, centre.y - top.y);
    ctx.fillStyle = "#ffb428";
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 13); ctx.lineTo(top.x + 11, top.y); ctx.lineTo(top.x, top.y + 13); ctx.lineTo(top.x - 11, top.y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 1.6; ctx.stroke();
  }
}

// The swarm wall: a ragged amber curtain across the steppe, plus individual
// locusts when you are close enough to hear them.
export function drawSwarmWall(ctx, camera, front, state, timeS) {
  if (!front) return;
  const wallZ = front.z;
  const halfW = front.widthM / 2;
  // Distant curtain: translucent band standing on the horizon line.
  const left = camera.project(state.x - 9000, 0, wallZ);
  const right = camera.project(state.x + 9000, 0, wallZ);
  const leftTop = camera.project(state.x - 9000, 720, wallZ);
  const rightTop = camera.project(state.x + 9000, 720, wallZ);
  if (left && right && leftTop && rightTop) {
    const grad = ctx.createLinearGradient(0, leftTop.y, 0, left.y);
    grad.addColorStop(0, "rgba(196,124,32,0.10)");
    grad.addColorStop(0.7, "rgba(196,124,32,0.55)");
    grad.addColorStop(1, "rgba(150,88,20,0.75)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    // Ragged top edge, boiling.
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = left.x + (right.x - left.x) * t;
      const y = leftTop.y + Math.sin(t * 22 + timeS * 1.7) * 16 + Math.sin(t * 47 - timeS * 2.6) * 9;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(right.x, right.y);
    ctx.closePath();
    ctx.fill();
  }
  // Near locusts: thousands of winged specks in the wall volume.
  const dz = Math.abs(state.z - wallZ);
  if (dz < 4400) {
    const count = Math.round(420 * front.density * (1 - dz / 4400) + 60);
    for (let i = 0; i < count; i++) {
      const seed = i * 7919;
      const lx = state.x + (((seed * 31) % 4000) - 2000) + Math.sin(timeS * 3 + i) * 26;
      const lz = wallZ + (((seed * 17) % front.widthM) - halfW);
      const ly = 6 + ((seed * 13) % 240) + Math.sin(timeS * 5 + i * 1.3) * 7;
      const p = camera.project(lx, ly, lz);
      if (!p || p.depth > 4200) continue;
      const s = Math.max(1.1, p.scale * 1.5);
      ctx.fillStyle = i % 3 ? "rgba(120,70,16,0.85)" : "rgba(190,120,30,0.9)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, s * 1.7, s * 0.62, Math.sin(i + timeS * 8) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Amber murk when inside the wall, plus windscreen smudge from damage.
export function drawSwarmMurk(ctx, width, height, density, smudge) {
  if (density > 0.03) {
    ctx.fillStyle = `rgba(190,120,34,${Math.min(0.3, density * 0.38)})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (smudge > 0.08) {
    ctx.fillStyle = `rgba(120,84,30,${smudge * 0.1})`;
    for (let i = 0; i < 30; i++) {
      const x = ((i * 733) % width);
      const y = ((i * 389) % height);
      ctx.beginPath();
      ctx.ellipse(x, y, 9 + (i % 5) * 5, 4 + (i % 3) * 3, i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The Amberwing Duster, rear three-quarter, drawn large: high wing, hopper,
// spray boom, fixed gear, prop disc, registration on the tail.
export function drawAircraft(ctx, x, y, scale, rollDeg, pitchDeg, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rollDeg * Math.PI / 180);
  ctx.scale(scale, scale);
  const pitchShift = -pitchDeg * 0.55;
  ctx.translate(0, pitchShift);

  const body = "#f7b731";
  const bodyDark = "#dd9416";
  const trim = "#14635d";
  const trimLight = "#1d857c";

  // Spray boom behind the wing, with nozzles.
  ctx.strokeStyle = "#5b6470";
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-118, 16); ctx.lineTo(118, 16); ctx.stroke();
  ctx.fillStyle = "#39414c";
  for (let i = -5; i <= 5; i++) ctx.fillRect(i * 22 - 1.6, 16, 3.2, 6);

  // Main wing (high wing, slight dihedral drawn as two panels).
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 12, -26);
    ctx.lineTo(side * 132, -38);
    ctx.lineTo(side * 136, -24);
    ctx.lineTo(side * 14, -8);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = bodyDark; ctx.lineWidth = 1.6; ctx.stroke();
    // Teal tip and aileron line.
    ctx.beginPath();
    ctx.moveTo(side * 104, -34.6);
    ctx.lineTo(side * 132, -38);
    ctx.lineTo(side * 136, -24);
    ctx.lineTo(side * 106, -21.4);
    ctx.closePath();
    ctx.fillStyle = trim;
    ctx.fill();
    ctx.strokeStyle = "rgba(120,70,0,0.45)";
    ctx.beginPath();
    ctx.moveTo(side * 40, -29.5); ctx.lineTo(side * 40, -12.5);
    ctx.moveTo(side * 72, -32.4); ctx.lineTo(side * 72, -15.6);
    ctx.stroke();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = "#8a5f10";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(side * 58, -18); ctx.lineTo(side * 13, 14);
    ctx.moveTo(side * 88, -21); ctx.lineTo(side * 14, 12);
    ctx.stroke();
  }

  // Tailplane and fin with registration.
  ctx.beginPath();
  ctx.moveTo(-46, 34); ctx.lineTo(46, 34); ctx.lineTo(40, 44); ctx.lineTo(-40, 44);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = bodyDark; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, 42); ctx.lineTo(-4, -2); ctx.quadraticCurveTo(0, -12, 7, -4); ctx.lineTo(9, 42);
  ctx.closePath();
  ctx.fillStyle = trim; ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 10.5px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SW-9", 1, 26);

  // Fuselage: hopper shoulders tapering to the tail.
  ctx.beginPath();
  ctx.moveTo(-17, 40);
  ctx.quadraticCurveTo(-21, 6, -16, -22);
  ctx.quadraticCurveTo(-13, -40, 0, -42);
  ctx.quadraticCurveTo(13, -40, 16, -22);
  ctx.quadraticCurveTo(21, 6, 17, 40);
  ctx.quadraticCurveTo(0, 47, -17, 40);
  ctx.closePath();
  const fusGrad = ctx.createLinearGradient(-20, 0, 20, 0);
  fusGrad.addColorStop(0, bodyDark);
  fusGrad.addColorStop(0.38, "#ffc94d");
  fusGrad.addColorStop(0.62, body);
  fusGrad.addColorStop(1, bodyDark);
  ctx.fillStyle = fusGrad;
  ctx.fill();
  ctx.strokeStyle = "#a86e0c"; ctx.lineWidth = 1.6; ctx.stroke();
  // Teal cheatline.
  ctx.fillStyle = trimLight;
  ctx.fillRect(-17.5, 8, 35, 5);

  // Canopy glass with sky reflection.
  ctx.beginPath();
  ctx.ellipse(0, -30, 10.5, 13, 0, 0, Math.PI * 2);
  const glass = ctx.createLinearGradient(-10, -42, 10, -18);
  glass.addColorStop(0, "#cdeffb");
  glass.addColorStop(0.5, "#5fb6d9");
  glass.addColorStop(1, "#2b7ea6");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "#7a5208"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-3.6, -35, 3.4, 6, -0.4, 0, Math.PI * 2); ctx.fill();

  // Propeller disc ahead of the nose (seen edge-on from behind, a shimmer).
  if (opts.propSpinning !== false) {
    ctx.fillStyle = "rgba(40,44,52,0.16)";
    ctx.beginPath(); ctx.ellipse(0, -46, 44, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(40,44,52,0.4)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, -46, 44, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // Fixed gear with wheel spats.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#6b4a10";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(side * 10, 26); ctx.lineTo(side * 27, 52);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 29, 56, 9, 12.5, side * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = trim; ctx.fill();
    ctx.strokeStyle = "#0d4a45"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 29, 62, 5.4, 6.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#22262d"; ctx.fill();
  }
  ctx.restore();
}

// Spray mist: white-green particles streaming off the boom.
export class SprayParticles {
  constructor() { this.particles = []; }
  emit(x, y, rollDeg, width) {
    const roll = rollDeg * Math.PI / 180;
    for (let i = 0; i < 7; i++) {
      const along = (Math.random() - 0.5) * width;
      this.particles.push({
        x: x + Math.cos(roll) * along,
        y: y + Math.sin(roll) * along + 14,
        vx: (Math.random() - 0.5) * 26,
        vy: 46 + Math.random() * 60,
        life: 1,
        r: 3 + Math.random() * 7,
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }
  step(ctx, dtS) {
    for (const p of this.particles) {
      p.x += p.vx * dtS;
      p.y += p.vy * dtS;
      p.vy += 30 * dtS;
      p.life -= dtS * 0.85;
      p.r += dtS * 15;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.particles) {
      ctx.fillStyle = `rgba(240,252,235,${0.52 * p.life})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.7, p.r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Ground shadow so height reads at a glance.
export function drawAircraftShadow(ctx, camera, state) {
  const p = camera.project(state.x, 0.4, state.z);
  if (!p) return;
  const w = Math.min(95, Math.max(8, 15 * p.scale));
  ctx.fillStyle = `rgba(60,45,10,${Math.max(0.08, 0.34 - state.altM / 1400)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
}
