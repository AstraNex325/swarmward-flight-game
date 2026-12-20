// The locust front: a wall of insects rolling north across the steppe.
// Strips behind it close, strips just ahead of it are at risk, and the wall
// itself is flyable at a price. This is the decision engine of the game:
// when your destination closes, divert around the wall or push through it.

import { AIRFIELDS, SWARM_FRONTS } from "./data.js";

export const CLOSURE = { OPEN: "open", AT_RISK: "at-risk", CLOSED: "closed" };

// Live state of the front for the current sortie. z is the wall's centre
// line (metres north); the wall spans widthM either side of it.
export function createWeatherFront(frontDef, startOffsetM = 0) {
  return {
    def: frontDef,
    name: frontDef.name,
    z: frontDef.startZ + startOffsetM,
    widthM: frontDef.widthM,
    speedMps: frontDef.speedMps,
    density: frontDef.density,
    elapsedS: 0,
  };
}

// The front never stops. It eases as it feeds, then surges again.
export function advanceFront(weatherFront, dtS) {
  weatherFront.elapsedS += dtS;
  const surge = 1 + 0.25 * Math.sin(weatherFront.elapsedS / 47);
  weatherFront.z += weatherFront.speedMps * surge * dtS;
  return weatherFront.z;
}

// How deep inside the wall a point is: 0 clear, 1 at the densest core.
export function swarmDensityAt(weatherFront, x, z) {
  const dz = Math.abs(z - weatherFront.z);
  const half = weatherFront.widthM / 2;
  if (dz >= half) return 0;
  const core = 1 - dz / half;
  // The wall is ragged: denser in drifting columns along its length.
  const columns = 0.75 + 0.25 * Math.sin(x / 1400 + weatherFront.elapsedS / 9);
  return Math.min(1, core * columns * weatherFront.density * 1.6);
}

export function insideSwarm(weatherFront, x, z) {
  return swarmDensityAt(weatherFront, x, z) > 0.08;
}

// Signed distance from a strip to the wall's leading edge, metres.
// Negative means the wall has already passed over the strip.
export function frontDistanceM(weatherFront, airfield) {
  return airfield.z - (weatherFront.z + weatherFront.widthM / 2);
}

export function airfieldClosure(weatherFront, airfield) {
  const d = frontDistanceM(weatherFront, airfield);
  if (d < 0) return CLOSURE.CLOSED;
  if (d < 2600) return CLOSURE.AT_RISK;
  return CLOSURE.OPEN;
}

// Minutes until the wall reaches a strip at its current speed.
export function minutesToClosure(weatherFront, airfield) {
  const d = frontDistanceM(weatherFront, airfield);
  if (d <= 0) return 0;
  return d / weatherFront.speedMps / 60;
}

// Every strip's state, for the season map and the divert choice.
export function closureBoard(weatherFront) {
  return AIRFIELDS.map((airfield) => ({
    airfield,
    state: airfieldClosure(weatherFront, airfield),
    minutes: minutesToClosure(weatherFront, airfield),
    distanceM: frontDistanceM(weatherFront, airfield),
  }));
}

// The choice the front forces, priced honestly: diverting costs fuel and
// time around the wall's flank; pushing through costs airframe. The HUD
// shows both numbers before the pilot commits.
export function divertOptions(weatherFront, from, destination, fuel) {
  const open = AIRFIELDS.filter(
    (a) => a.id !== destination.id && airfieldClosure(weatherFront, a) !== CLOSURE.CLOSED,
  );
  const nearest = open
    .map((a) => ({ airfield: a, distM: Math.hypot(a.x - from.x, a.z - from.z) }))
    .sort((p, q) => p.distM - q.distM)[0];
  const pushDistM = Math.hypot(destination.x - from.x, destination.z - from.z);
  const wallCrossingM = Math.min(pushDistM, weatherFront.widthM);
  return {
    destination,
    destinationState: airfieldClosure(weatherFront, destination),
    divert: nearest
      ? {
          airfield: nearest.airfield,
          distM: nearest.distM,
          fuelL: fuel.burnForDistance(nearest.distM),
          minutes: nearest.distM / 55 / 60,
        }
      : null,
    pushThrough: {
      distM: pushDistM,
      wallCrossingM,
      expectedDamage: Math.round(weatherFront.density * wallCrossingM / 28),
      fuelL: fuel.burnForDistance(pushDistM),
    },
  };
}

export function frontById(id) {
  return SWARM_FRONTS.find((f) => f.id === id);
}
