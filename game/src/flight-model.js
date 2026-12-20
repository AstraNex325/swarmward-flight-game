// Flight model: a working crop-duster, not a arcade arrow. Throttle sets
// energy, pitch trades speed for height, bank turns the nose, flaps buy
// lift at the cost of drag, and the stall is waiting at the slow end.
// Damage bends every one of those through handlingFactors.

import { AIRCRAFT } from "./data.js";

export const KTS = 0.514444; // m/s per knot

export function createAircraftState(x, z, headingDeg, altM = 0) {
  return {
    x, z, altM,
    headingDeg,
    pitchDeg: 0,
    rollDeg: 0,
    speedMps: 0,
    verticalMps: 0,
    throttle: 0,
    flaps: 0, // 0 up, 1 half, 2 full
    gearDown: true,
    spraying: false,
    onGround: altM <= 0.5,
    timeS: 0,
  };
}

export function speedKts(state) {
  return state.speedMps / KTS;
}

export function stallSpeedKts(state, handling, refitEffects = {}) {
  const flapHelp = 1 - state.flaps * 0.09 * handling.flapLift * (refitEffects.flapLift ?? 1);
  return AIRCRAFT.stallKts * Math.max(0.68, flapHelp);
}

export function isStalling(state, handling, refitEffects = {}) {
  return !state.onGround && speedKts(state) < stallSpeedKts(state, handling, refitEffects);
}

// One physics step. input: { pitch -1..1, roll -1..1, throttleDelta, spray }
// handling: from damage-model. Returns events worth recording.
export function stepFlight(state, input, dtS, handling, refitEffects = {}, fuelAvailable = true) {
  const events = [];
  state.timeS += dtS;

  state.throttle = clamp(state.throttle + (input.throttleDelta ?? 0) * dtS, 0, 1);

  // Roll answers slower when a wing is chewed; a chewed wing also pulls.
  const rollAuthority = handling.rollAuthority * (refitEffects.rollAuthority ?? 1);
  const targetRoll = (input.roll ?? 0) * 58 * rollAuthority + handling.rollBias * 26;
  state.rollDeg += (targetRoll - state.rollDeg) * Math.min(1, dtS * 3.2);

  const targetPitch = (input.pitch ?? 0) * 17;
  state.pitchDeg += (targetPitch - state.pitchDeg) * Math.min(1, dtS * 2.6);

  // Turn rate from bank, honest at every speed.
  const turnRateDeg = state.onGround
    ? (input.roll ?? 0) * 14 * Math.min(1, state.speedMps / 12)
    : Math.tan(state.rollDeg * Math.PI / 180) * 9.81 / Math.max(18, state.speedMps) * 180 / Math.PI;
  state.headingDeg = wrapDeg(state.headingDeg + turnRateDeg * dtS);

  // Energy: thrust against drag, gravity along the flight path.
  const power = (refitEffects.power ?? 1) * handling.powerFactor;
  const thrust = fuelAvailable ? state.throttle * 6.4 * power : 0;
  const dragK = 0.00042 + state.flaps * 0.00016 + (state.spraying ? 0.00005 : 0);
  const drag = dragK * state.speedMps * state.speedMps;
  const gravityAlongPath = Math.sin(state.pitchDeg * Math.PI / 180) * 9.81;
  let accel = thrust - drag - gravityAlongPath;
  if (state.onGround) {
    accel -= state.speedMps > 0.5 ? 0.55 : 0; // rolling resistance
    if (input.brake) accel -= 3.4;
  }
  state.speedMps = Math.max(0, state.speedMps + accel * dtS);
  const maxMps = AIRCRAFT.maxKts * KTS * 1.12;
  if (state.speedMps > maxMps) state.speedMps = maxMps;

  // Vertical: pitch and speed make climb; below the stall, the nose drops
  // and the steppe comes up to meet you.
  const stalling = isStalling(state, handling, refitEffects);
  if (state.onGround) {
    const liftOffKts = stallSpeedKts(state, handling, refitEffects) * 1.08;
    if (speedKts(state) > liftOffKts && state.pitchDeg > 2) {
      state.onGround = false;
      state.verticalMps = 1.6;
      events.push({ kind: "liftoff", label: "Liftoff" });
    } else {
      state.verticalMps = 0;
      state.altM = 0;
    }
  } else {
    const climb = Math.sin(state.pitchDeg * Math.PI / 180) * state.speedMps;
    const sinkFromBank = (1 - Math.cos(state.rollDeg * Math.PI / 180)) * 4.2;
    const stallSink = stalling ? -6.5 : 0;
    const targetVertical = climb - sinkFromBank + stallSink;
    state.verticalMps += (targetVertical - state.verticalMps) * Math.min(1, dtS * 2.2);
    state.altM += state.verticalMps * dtS;
    if (stalling && !state.wasStalling) events.push({ kind: "stall", label: "Stall warning" });
  }
  state.wasStalling = stalling;

  const headingRad = state.headingDeg * Math.PI / 180;
  state.x += Math.sin(headingRad) * state.speedMps * dtS;
  state.z += Math.cos(headingRad) * state.speedMps * dtS;
  state.spraying = !!input.spray && !state.onGround;
  return events;
}

// Where the nose points, for the camera and the spray boom.
export function forwardVector(state) {
  const h = state.headingDeg * Math.PI / 180;
  return { x: Math.sin(h), z: Math.cos(h) };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function wrapDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

// Smallest signed turn from one heading to another, degrees.
export function headingDeltaDeg(fromDeg, toDeg) {
  let d = wrapDeg(toDeg - fromDeg);
  if (d > 180) d -= 360;
  return d;
}

export function bearingToDeg(from, to) {
  return wrapDeg(Math.atan2(to.x - from.x, to.z - from.z) * 180 / Math.PI);
}
