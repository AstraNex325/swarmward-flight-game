// The Auric Steppe itself: a patchwork of wheat, fallow and pivot-irrigated
// circles, the River Sarn wandering north, grain towns with silos around
// every strip, and the strips themselves. All procedural, all seeded, so
// the steppe is the same steppe every sortie.

import { AIRFIELDS, STEPPE } from "./data.js";

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const FIELD_COLOURS = [
  "#e9b84f", // ripe wheat
  "#dfa63e", // deeper gold
  "#f2cd72", // pale straw
  "#8fbf5f", // young green
  "#6fa84e", // irrigated green
  "#c98d4b", // fallow ochre
  "#a9c46a", // pasture
  "#e5a54e", // amber stubble
];

// Field tiles on a jittered grid. Each tile knows its colour and whether a
// pivot circle sits on it.
export function buildFields() {
  const rand = seededRandom(20261220);
  const tileM = 500;
  const half = STEPPE.widthM / 2;
  const fields = [];
  for (let gx = -half; gx < half; gx += tileM) {
    for (let gz = -half; gz < half; gz += tileM) {
      const r = rand();
      fields.push({
        x: gx + (rand() - 0.5) * 60,
        z: gz + (rand() - 0.5) * 60,
        w: tileM * (0.92 + rand() * 0.16),
        d: tileM * (0.92 + rand() * 0.16),
        colour: FIELD_COLOURS[Math.floor(rand() * FIELD_COLOURS.length)],
        pivot: r > 0.86,
        plough: rand() > 0.5,
      });
    }
  }
  return fields;
}

// The River Sarn: a bright ribbon running south to north with lazy bends.
export function riverPath() {
  const points = [];
  for (let z = -13500; z <= 13500; z += 750) {
    points.push({ x: Math.sin(z / 3400) * 2100 + Math.sin(z / 1250) * 480, z });
  }
  return points;
}

export function riverDistanceM(x, z) {
  let best = Infinity;
  for (const p of riverPath()) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best) best = d;
  }
  return best;
}

// Grain towns: houses, a church spire and silos clustered by each strip.
export function buildTowns() {
  const rand = seededRandom(777);
  const buildings = [];
  for (const field of AIRFIELDS) {
    const count = 26 + Math.floor(rand() * 18);
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = 420 + rand() * 900;
      buildings.push({
        x: field.x + Math.cos(angle) * dist + 500,
        z: field.z + Math.sin(angle) * dist,
        w: 26 + rand() * 46,
        d: 26 + rand() * 46,
        h: 14 + rand() * 30,
        colour: ["#f4e3c2", "#eecfa8", "#e8b98a", "#f7ecd4", "#dfa878"][Math.floor(rand() * 5)],
        roof: ["#b5563c", "#9c4630", "#c96a44", "#8a5a3b"][Math.floor(rand() * 4)],
        silo: rand() > 0.88,
      });
    }
  }
  return buildings;
}

// Windpumps and lone trees scattered for scale when you are low.
export function buildLandmarks() {
  const rand = seededRandom(4242);
  const marks = [];
  for (let i = 0; i < 260; i++) {
    marks.push({
      x: (rand() - 0.5) * STEPPE.widthM,
      z: (rand() - 0.5) * STEPPE.depthM,
      kind: rand() > 0.72 ? "windpump" : "tree",
      size: 14 + rand() * 16,
    });
  }
  return marks;
}

// Runway geometry helpers, shared by the renderer and the landing judge.
export function runwayFrame(airfield) {
  const h = airfield.headingDeg * Math.PI / 180;
  return {
    centre: { x: airfield.x, z: airfield.z },
    along: { x: Math.sin(h), z: Math.cos(h) },
    across: { x: Math.cos(h), z: -Math.sin(h) },
    halfLengthM: airfield.lengthM / 2,
    halfWidthM: 23,
  };
}

// Where a point sits relative to a strip: alongM from threshold, acrossM
// from centreline. The landing grade reads these numbers.
export function runwayRelative(airfield, x, z) {
  const frame = runwayFrame(airfield);
  const dx = x - frame.centre.x;
  const dz = z - frame.centre.z;
  const alongFromCentre = dx * frame.along.x + dz * frame.along.z;
  const acrossM = dx * frame.across.x + dz * frame.across.z;
  return {
    alongFromCentreM: alongFromCentre,
    alongFromThresholdM: alongFromCentre + frame.halfLengthM,
    acrossM,
    onStrip:
      Math.abs(alongFromCentre) <= frame.halfLengthM &&
      Math.abs(acrossM) <= frame.halfWidthM,
  };
}

export function nearestAirfield(x, z) {
  let best = null;
  let bestDist = Infinity;
  for (const a of AIRFIELDS) {
    const d = Math.hypot(a.x - x, a.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return { airfield: best, distM: bestDist };
}

export function buildWorld() {
  return {
    fields: buildFields(),
    river: riverPath(),
    towns: buildTowns(),
    landmarks: buildLandmarks(),
  };
}
