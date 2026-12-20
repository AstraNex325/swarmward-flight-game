// Per-part damage. Seven parts, each 0..100 health, each bending how the
// aircraft flies when it is hurt: a chewed left wing rolls you left, a
// clogged intake starves the engine, bent gear makes the next arrival a
// gamble. The swarm, hard arrivals and rough ground all write here.

export const PARTS = [
  { id: "engine",   label: "Engine",    swarmWeight: 1.0 },
  { id: "leftWing", label: "Left wing", swarmWeight: 0.8 },
  { id: "rightWing",label: "Right wing",swarmWeight: 0.8 },
  { id: "gear",     label: "Gear",      swarmWeight: 0.15 },
  { id: "flaps",    label: "Flaps",     swarmWeight: 0.45 },
  { id: "sprayBoom",label: "Spray boom",swarmWeight: 0.7 },
  { id: "windscreen",label: "Windscreen",swarmWeight: 0.9 },
];

export function createDamageModel() {
  const parts = {};
  for (const p of PARTS) parts[p.id] = 100;
  return { parts, events: [] };
}

export function partHealth(damageModel, partId) {
  return damageModel.parts[partId];
}

export function worstPart(damageModel) {
  let worst = PARTS[0];
  for (const p of PARTS) {
    if (damageModel.parts[p.id] < damageModel.parts[worst.id]) worst = p;
  }
  return { part: worst, health: damageModel.parts[worst.id] };
}

export function anyDamage(damageModel) {
  return PARTS.some((p) => damageModel.parts[p.id] < 99.5);
}

// Apply damage to one part. cause is a short string for the recorder and
// the post-sortie report ("swarm strike", "firm arrival", "rough ground").
export function applyPartDamage(damageModel, partId, amount, cause, atS = 0) {
  const before = damageModel.parts[partId];
  damageModel.parts[partId] = Math.max(0, before - amount);
  const dealt = before - damageModel.parts[partId];
  if (dealt > 0.4) {
    damageModel.events.push({ partId, amount: dealt, cause, atS });
  }
  return dealt;
}

// Flying through the wall: every exposed part takes its share, softened by
// whatever protective refits are fitted. density is 0..1 from the front.
export function swarmStrike(damageModel, density, dtS, refitEffects = {}, atS = 0) {
  if (density <= 0) return 0;
  const guards = {
    engine: refitEffects.swarmEngine ?? 1,
    leftWing: refitEffects.swarmWing ?? 1,
    rightWing: refitEffects.swarmWing ?? 1,
    gear: 1,
    flaps: refitEffects.swarmWing ?? 1,
    sprayBoom: refitEffects.swarmBoom ?? 1,
    windscreen: refitEffects.swarmScreen ?? 1,
  };
  let total = 0;
  for (const p of PARTS) {
    const rate = density * p.swarmWeight * 2.6 * guards[p.id];
    total += applyPartDamage(damageModel, p.id, rate * dtS, "swarm strike", atS);
  }
  return total;
}

// A touchdown writes to gear, wings and flaps by sink rate and drift.
export function arrivalDamage(damageModel, sinkMps, driftMps, refitEffects = {}, atS = 0) {
  const gearShield = 1 / (refitEffects.gearStrength ?? 1);
  let total = 0;
  if (sinkMps > 1.6) {
    total += applyPartDamage(damageModel, "gear", (sinkMps - 1.6) * 14 * gearShield, "firm arrival", atS);
  }
  if (sinkMps > 3.2) {
    total += applyPartDamage(damageModel, "leftWing", (sinkMps - 3.2) * 6, "heavy arrival", atS);
    total += applyPartDamage(damageModel, "rightWing", (sinkMps - 3.2) * 6, "heavy arrival", atS);
    total += applyPartDamage(damageModel, "flaps", (sinkMps - 3.2) * 4, "heavy arrival", atS);
  }
  if (Math.abs(driftMps) > 3) {
    total += applyPartDamage(damageModel, "gear", (Math.abs(driftMps) - 3) * 5 * gearShield, "sideways arrival", atS);
  }
  return total;
}

// How the damage bends the flying, read by the flight model each step.
export function handlingFactors(damageModel) {
  const p = damageModel.parts;
  return {
    powerFactor: 0.45 + 0.55 * (p.engine / 100),
    rollBias: ((p.rightWing - p.leftWing) / 100) * 0.55, // chewed left wing rolls left
    rollAuthority: 0.55 + 0.45 * (Math.min(p.leftWing, p.rightWing) / 100),
    flapLift: 0.5 + 0.5 * (p.flaps / 100),
    sprayWidth: 0.35 + 0.65 * (p.sprayBoom / 100),
    screenSmudge: 1 - p.windscreen / 100,
    gearRisk: p.gear < 35,
  };
}

// Scrip to make a part whole again; worse damage costs more per point.
export function repairQuote(damageModel, partId) {
  const missing = 100 - damageModel.parts[partId];
  if (missing <= 0.5) return 0;
  return Math.round(missing * 2.2 + (missing > 50 ? 90 : 0));
}

export function repairPart(damageModel, partId) {
  damageModel.parts[partId] = 100;
}

export function damageSummary(damageModel) {
  return PARTS.map((p) => ({
    id: p.id,
    label: p.label,
    health: Math.round(damageModel.parts[p.id]),
  }));
}
