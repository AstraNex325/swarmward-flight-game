// Fuel planning: burn by throttle, a reserve you cross at your peril, and
// honest divert arithmetic. The front makes every litre a decision —
// pushing through is shorter, diverting is safer, both are priced here.

import { AIRCRAFT } from "./data.js";

export const RESERVE_FRACTION = 0.15;

export function createFuelPlan(refitEffects = {}) {
  const capacityL = AIRCRAFT.fuelCapacityL * (refitEffects.fuel ?? 1);
  return {
    capacityL,
    litres: capacityL,
    burnFactor: refitEffects.burn ?? 1,
    usedL: 0,
  };
}

// Litres per second at a throttle setting (0..1). Idle sips, full power
// drinks; the lean-mixture refit trims the cruise band.
export function burnRateLps(throttle, fuelPlan) {
  const base = 0.012 + Math.pow(Math.max(0, throttle), 1.7) * 0.16;
  return base * fuelPlan.burnFactor;
}

export function burnFuel(fuelPlan, throttle, dtS) {
  const want = burnRateLps(throttle, fuelPlan) * dtS;
  const burned = Math.min(fuelPlan.litres, want);
  fuelPlan.litres -= burned;
  fuelPlan.usedL += burned;
  return burned;
}

export function fuelFraction(fuelPlan) {
  return fuelPlan.litres / fuelPlan.capacityL;
}

export function onReserve(fuelPlan) {
  return fuelFraction(fuelPlan) <= RESERVE_FRACTION;
}

export function flameout(fuelPlan) {
  return fuelPlan.litres <= 0.01;
}

// Range left at a steady cruise, metres.
export function rangeLeftM(fuelPlan, cruiseThrottle = 0.62, cruiseMps = 58) {
  const seconds = fuelPlan.litres / burnRateLps(cruiseThrottle, fuelPlan);
  return seconds * cruiseMps;
}

// What a leg of distM costs at cruise, with a climb allowance.
export function legCostL(fuelPlan, distM) {
  const cruiseSeconds = distM / 58;
  return burnRateLps(0.62, fuelPlan) * cruiseSeconds * 1.12;
}

// Attach the estimator the weather front uses to price a divert.
export function withEstimator(fuelPlan) {
  fuelPlan.burnForDistance = (distM) => legCostL(fuelPlan, distM);
  return fuelPlan;
}

// The pre-flight plan shown on the briefing card: out, spray, home, reserve.
export function sortieFuelPlan(fuelPlan, outM, sprayM, homeM) {
  const out = legCostL(fuelPlan, outM);
  const spray = legCostL(fuelPlan, sprayM) * 1.25; // low and slow, boom on
  const home = legCostL(fuelPlan, homeM);
  const reserve = fuelPlan.capacityL * RESERVE_FRACTION;
  const total = out + spray + home;
  return {
    outL: out,
    sprayL: spray,
    homeL: home,
    reserveL: reserve,
    totalL: total,
    marginL: fuelPlan.capacityL - total - reserve,
    feasible: total + reserve <= fuelPlan.capacityL,
  };
}
