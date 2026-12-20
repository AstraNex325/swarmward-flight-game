// The flight recorder: a trace of altitude, speed, heading, fuel and swarm
// density sampled through the sortie, with events pinned where they
// happened. The debrief draws it; the feats read it; the pilot answers to it.

export function createFlightRecorder(sampleEveryS = 0.5) {
  return {
    sampleEveryS,
    samples: [], // { t, altM, speedKts, headingDeg, fuelPct, swarm, spraying }
    events: [],  // { t, label, kind }
    sinceSampleS: 0,
    startedAtS: 0,
  };
}

export function recordTrace(flightRecorder, state, dtS) {
  flightRecorder.sinceSampleS += dtS;
  if (flightRecorder.sinceSampleS < flightRecorder.sampleEveryS) return;
  flightRecorder.sinceSampleS = 0;
  flightRecorder.samples.push({
    t: state.timeS,
    altM: state.altM,
    speedKts: state.speedKts,
    headingDeg: state.headingDeg,
    fuelPct: state.fuelPct,
    swarm: state.swarmDensity ?? 0,
    spraying: !!state.spraying,
  });
}

export function recordEvent(flightRecorder, timeS, label, kind = "note") {
  flightRecorder.events.push({ t: timeS, label, kind });
}

export function traceSummary(flightRecorder) {
  const s = flightRecorder.samples;
  if (s.length === 0) {
    return { durationS: 0, maxAltM: 0, maxSpeedKts: 0, swarmSeconds: 0, spraySeconds: 0, minFuelPct: 100 };
  }
  let maxAltM = 0, maxSpeedKts = 0, swarmSeconds = 0, spraySeconds = 0;
  for (const sample of s) {
    maxAltM = Math.max(maxAltM, sample.altM);
    maxSpeedKts = Math.max(maxSpeedKts, sample.speedKts);
    if (sample.swarm > 0.08) swarmSeconds += flightRecorder.sampleEveryS;
    if (sample.spraying) spraySeconds += flightRecorder.sampleEveryS;
  }
  return {
    durationS: s[s.length - 1].t - s[0].t,
    maxAltM,
    maxSpeedKts,
    swarmSeconds,
    spraySeconds,
    minFuelPct: Math.min(...s.map((x) => x.fuelPct)),
    sampleCount: s.length,
    eventCount: flightRecorder.events.length,
  };
}

// Normalised polylines for the debrief graph: altitude and speed, 0..1.
export function tracePolylines(flightRecorder) {
  const s = flightRecorder.samples;
  if (s.length < 2) return { altitude: [], speed: [], swarmBand: [] };
  const t0 = s[0].t;
  const span = Math.max(1, s[s.length - 1].t - t0);
  const maxAlt = Math.max(120, ...s.map((x) => x.altM));
  const maxSpd = Math.max(120, ...s.map((x) => x.speedKts));
  return {
    altitude: s.map((x) => ({ x: (x.t - t0) / span, y: x.altM / maxAlt })),
    speed: s.map((x) => ({ x: (x.t - t0) / span, y: x.speedKts / maxSpd })),
    swarmBand: s.map((x) => ({ x: (x.t - t0) / span, y: x.swarm })),
    maxAltM: maxAlt,
    maxSpeedKts: maxSpd,
    durationS: span,
  };
}
