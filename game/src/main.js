// SWARMWARD — main: the season state machine. Map, flight, the front's
// decision, debrief, next sortie. All systems meet here: weather front,
// damage model, fuel plan, refit catalog, career log, landing grade and
// the flight recorder.

import {
  AIRFIELDS, AIRCRAFT, FEATS, REFITS, SORTIES, airfieldById,
} from "./data.js";
import {
  createWeatherFront, advanceFront, swarmDensityAt, airfieldClosure,
  divertOptions, frontById, CLOSURE,
} from "./weather-front.js";
import {
  createDamageModel, swarmStrike, arrivalDamage, handlingFactors,
  anyDamage, worstPart,
} from "./damage-model.js";
import {
  createFuelPlan, burnFuel, fuelFraction, onReserve, flameout,
  withEstimator, sortieFuelPlan,
} from "./fuel-plan.js";
import {
  createHangar, purchaseRefit, earnScrip, combinedEffects, shopRows,
} from "./refit-catalog.js";
import { gradeLanding } from "./landing-grade.js";
import {
  createFlightRecorder, recordTrace, recordEvent,
} from "./flight-recorder.js";
import {
  createCareerLog, recordSortie, settleFeats, earnFeat, saveCareer,
} from "./career-log.js";
import {
  createAircraftState, stepFlight, speedKts, stallSpeedKts,
  bearingToDeg, headingDeltaDeg, clamp,
} from "./flight-model.js";
import { buildWorld, runwayRelative, nearestAirfield } from "./world.js";
import {
  createCamera, drawSky, drawClouds, drawHills, drawGround, drawTargetRing,
  drawSwarmWall, drawSwarmMurk, drawAircraft, drawAircraftShadow, SprayParticles,
} from "./renderer.js";
import {
  compassTape, altitudeSpeedBlocks, fuelChemicalPanel, damagePanel,
  objectiveBanner, coverageBar, stripMap, decisionCard, warningBanner,
  controlsHint,
} from "./hud.js";
import { drawSeasonMap, drawReport } from "./screens.js";
import { PilotInput } from "./input.js";
import { SteppeAudio } from "./audio.js";

const W = 1280;
const H = 800;
const canvas = document.getElementById("game");
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const input = new PilotInput(canvas);
const audio = new SteppeAudio();
input.onAnyInput = () => audio.ensureStarted();
const world = buildWorld();
const sprayParticles = new SprayParticles();

const game = {
  screen: "map", // map | flight | report
  sortieIndex: 0,
  careerLog: createCareerLog(),
  hangar: createHangar(650),
  damageModel: createDamageModel(),
  front: null,
  state: null,
  fuel: null,
  chemical: null,
  recorder: null,
  stageIndex: 0,
  coveragePct: 0,
  decision: null, // null | "push" | "divert"
  decisionOptions: null,
  destinationId: null,
  touchdown: null,
  landingGrade: null,
  payScrip: 0,
  newFeats: [],
  message: "",
  messageUntilS: 0,
  timeS: 0,
  facts: null,
  shopCursor: 0,
};

function currentSortie() {
  return SORTIES[game.sortieIndex] ?? null;
}

function effects() {
  return combinedEffects(game.hangar);
}

// Place the front so the destination is threatened during this sortie:
// early sorties are a race you can win, late ones force the choice.
function frontForSortie(sortie, index) {
  const def = frontById(sortie.front);
  const destination = airfieldById(sortie.to);
  const closureDistanceM = Math.max(3000, 6800 - index * 420);
  const front = createWeatherFront(def);
  front.z = destination.z - def.widthM / 2 - closureDistanceM;
  return front;
}

function briefingFuelPlan(sortie) {
  const fuel = withEstimator(createFuelPlan(effects()));
  const from = airfieldById(sortie.from);
  const to = airfieldById(sortie.to);
  const spray = sortie.stages.find((s) => s.kind === "spray");
  const outM = Math.hypot(spray.x - from.x, spray.z - from.z);
  const homeM = Math.hypot(to.x - spray.x, to.z - spray.z);
  return sortieFuelPlan(fuel, outM, spray.radiusM * 4, homeM);
}

function startSortie(index) {
  const sortie = SORTIES[index];
  game.sortieIndex = index;
  game.front = frontForSortie(sortie, index);
  game.stageIndex = 0;
  game.coveragePct = 0;
  game.decision = null;
  game.decisionOptions = null;
  game.destinationId = sortie.to;
  game.touchdown = null;
  game.landingGrade = null;
  game.newFeats = [];
  game.facts = {
    sprayStagesDone: 0, bestCoveragePct: 0, lowestSprayAltM: 999,
    decision: null, landed: false,
  };
  const from = airfieldById(sortie.from);
  const frame = { x: from.x, z: from.z };
  const headingRad = from.headingDeg * Math.PI / 180;
  game.state = createAircraftState(
    frame.x - Math.sin(headingRad) * (from.lengthM / 2 - 60),
    frame.z - Math.cos(headingRad) * (from.lengthM / 2 - 60),
    from.headingDeg, 0,
  );
  game.fuel = withEstimator(createFuelPlan(effects()));
  const chemicalCapacity = AIRCRAFT.chemicalCapacityL * (effects().chemical ?? 1);
  game.chemical = { capacityL: chemicalCapacity, litres: chemicalCapacity };
  const sampleEvery = effects().recorder ? 0.25 : 0.5;
  game.recorder = createFlightRecorder(sampleEvery);
  recordEvent(game.recorder, 0, `Depart ${from.name}`, "depart");
  game.screen = "flight";
  setStatus(`${sortie.title}. ${sortie.stages[0].label}. Throttle up with W, rotate with the up arrow.`);
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function showMessage(text, seconds = 3.4) {
  game.message = text;
  game.messageUntilS = game.timeS + seconds;
}

function finishSortie() {
  const sortie = currentSortie();
  const touchdown = game.touchdown;
  game.landingGrade = gradeLanding(touchdown);
  const coverageBonus = 0.7 + Math.min(1, game.coveragePct / 100) * 0.5;
  game.payScrip = Math.round(sortie.pay * game.landingGrade.payMultiplier * coverageBonus);
  earnScrip(game.hangar, game.payScrip, sortie.title);
  game.facts.landed = true;
  game.facts.decision = game.decision;
  game.facts.sinkMps = touchdown.sinkMps;
  game.facts.centrelineM = touchdown.centrelineM;
  game.facts.touchdownFrac = touchdown.touchdownFrac;
  game.facts.fuelPctAtLanding = fuelFraction(game.fuel) * 100;
  game.facts.anyDamage = anyDamage(game.damageModel);
  game.facts.worstPartHealth = worstPart(game.damageModel).health;
  game.facts.grade = game.landingGrade.grade;
  game.facts.scripBalance = game.hangar.scrip;
  game.facts.refitsOwned = game.hangar.owned.size;
  recordSortie(game.careerLog, {
    sortieId: sortie.id,
    title: sortie.title,
    grade: game.landingGrade.grade,
    payScrip: game.payScrip,
    decision: game.decision,
    note: game.landingGrade.headline,
  });
  game.newFeats = settleFeats(game.careerLog, game.facts);
  // Front-completion feats.
  const frontIndex = Math.floor(game.sortieIndex / 3);
  if ((game.sortieIndex + 1) % 3 === 0) {
    const feat = earnFeat(game.careerLog, ["front1Done", "front2Done", "seasonDone"][frontIndex]);
    if (feat) game.newFeats.push(feat);
  }
  if (game.sortieIndex === SORTIES.length - 1) {
    const feat = earnFeat(game.careerLog, "nightOwl");
    if (feat) game.newFeats.push(feat);
  }
  recordEvent(game.recorder, game.state.timeS, `Touchdown · grade ${game.landingGrade.grade}`, "landing");
  game.screen = "report";
  audio.touchdown();
  saveCareer(game.careerLog, game.hangar, game.sortieIndex + 1);
  setStatus(`Landed. Grade ${game.landingGrade.grade}. Earned ${game.payScrip} scrip.`);
}

function updateFlight(dtS) {
  const sortie = currentSortie();
  const state = game.state;
  const handling = handlingFactors(game.damageModel);
  const eff = effects();
  const controls = input.flightControls();
  const presses = input.drainPresses();

  // The decision card freezes the world to a crawl until the pilot commits.
  if (game.decisionOptions) {
    if (presses.includes("1")) {
      game.decision = "push";
      recordEvent(game.recorder, state.timeS, "Pushed through the swarm", "decision");
      showMessage("Pushing through the amber. Hold her steady.");
      game.decisionOptions = null;
      audio.warning();
    } else if (presses.includes("2") && game.decisionOptions.divert) {
      game.decision = "divert";
      game.destinationId = game.decisionOptions.divert.airfield.id;
      const stage = sortie.stages[game.stageIndex];
      if (stage.kind === "land") {
        stage.airfield = game.destinationId;
        stage.label = `Divert — land at ${game.decisionOptions.divert.airfield.name}`;
      }
      recordEvent(game.recorder, state.timeS,
        `Diverted to ${game.decisionOptions.divert.airfield.name}`, "decision");
      showMessage(`Diverting to ${game.decisionOptions.divert.airfield.name}. Watch the fuel.`);
      game.decisionOptions = null;
      audio.stageComplete();
    }
    dtS *= 0.12;
  }

  if (presses.includes("f")) {
    state.flaps = (state.flaps + 1) % 3;
    showMessage(`Flaps ${["up", "half", "full"][state.flaps]}`);
  }

  const density = swarmDensityAt(game.front, state.x, state.z);
  advanceFront(game.front, dtS);
  const events = stepFlight(state, controls, dtS, handling, eff, !flameout(game.fuel));
  for (const event of events) {
    recordEvent(game.recorder, state.timeS, event.label, event.kind);
    if (event.kind === "stall") { showMessage("STALL — nose down, power on"); audio.warning(); }
    if (event.kind === "liftoff") showMessage("Airborne. The steppe is yours.");
  }
  burnFuel(game.fuel, state.throttle, dtS);
  if (state.spraying && game.chemical.litres > 0) {
    game.chemical.litres = Math.max(0, game.chemical.litres - dtS * 9);
  } else if (state.spraying) {
    state.spraying = false;
  }

  // The swarm chews.
  if (density > 0.03 && !state.onGround) {
    swarmStrike(game.damageModel, density, dtS, eff, state.timeS);
    if (Math.random() < dtS * 0.5) showMessage("Locusts on the windscreen — airframe taking damage");
  }

  // Stage logic.
  const stage = sortie.stages[game.stageIndex];
  if (stage && stage.kind === "spray") {
    const distToBlock = Math.hypot(state.x - stage.x, state.z - stage.z);
    if (state.spraying && distToBlock < stage.radiusM && state.altM < 110) {
      const rate = (100 / 24) * (eff.coverage ?? 1) * handling.sprayWidth;
      game.coveragePct = Math.min(100, game.coveragePct + rate * dtS);
      game.facts.lowestSprayAltM = Math.min(game.facts.lowestSprayAltM, state.altM);
      game.facts.bestCoveragePct = Math.max(game.facts.bestCoveragePct, game.coveragePct);
      if (game.coveragePct >= stage.coverPct) {
        game.facts.sprayStagesDone += 1;
        game.stageIndex += 1;
        recordEvent(game.recorder, state.timeS, `Spray block treated ${Math.round(game.coveragePct)}%`, "stage");
        showMessage(`Block treated. Now land at ${airfieldById(game.destinationId).name}.`);
        audio.stageComplete();
      }
    }
  }

  // The front closes your destination: the choice arrives.
  if (stage && stage.kind === "land" && !game.decision && !game.decisionOptions && !state.onGround) {
    const destination = airfieldById(game.destinationId);
    if (airfieldClosure(game.front, destination) === CLOSURE.CLOSED) {
      game.decisionOptions = divertOptions(game.front, state, destination, game.fuel);
      recordEvent(game.recorder, state.timeS, `${destination.name} closed by the front`, "front");
      audio.warning();
    }
  }

  // Touchdown and rollout.
  if (!state.onGround && state.altM <= 0) {
    const destination = airfieldById(game.destinationId);
    const rel = runwayRelative(destination, state.x, state.z);
    const sink = Math.max(0, -state.verticalMps);
    const drift = Math.sin(headingDeltaDeg(destination.headingDeg, state.headingDeg) * Math.PI / 180) * state.speedMps;
    if (sink > 3.4 && speedKts(state) > 62 && !game.touchdown) {
      // Bounce: she was not done flying.
      state.altM = 6;
      state.verticalMps = 2.2;
      game.bounces = (game.bounces ?? 0) + 1;
      arrivalDamage(game.damageModel, sink, drift, eff, state.timeS);
      showMessage("Bounced! Settle her down gently.");
      recordEvent(game.recorder, state.timeS, "Bounced touchdown", "landing");
    } else {
      state.altM = 0;
      state.onGround = true;
      state.verticalMps = 0;
      state.rollDeg *= 0.3;
      game.touchdown = {
        sinkMps: sink,
        centrelineM: rel.acrossM,
        touchdownFrac: clamp(rel.alongFromThresholdM / destination.lengthM, 0, 1.2),
        speedKts: speedKts(state),
        driftMps: drift,
        bounces: game.bounces ?? 0,
        onRunway: rel.onStrip,
      };
      arrivalDamage(game.damageModel, sink, drift, eff, state.timeS);
      if (!rel.onStrip) {
        const near = nearestAirfield(state.x, state.z);
        showMessage(`Down off-strip near ${near.airfield.town}. Brake with B.`);
      } else {
        showMessage("Touchdown. Brake with B and roll out.");
      }
      audio.touchdown();
    }
  }
  if (state.onGround && game.touchdown && state.speedMps < 7 && game.stageIndex >= 1) {
    finishSortie();
    return;
  }
  if (state.onGround && game.touchdown && game.stageIndex < 1 && state.speedMps < 7) {
    // Put down early with the block untreated: the sortie still ends.
    finishSortie();
    return;
  }

  recordTrace(game.recorder, {
    timeS: state.timeS,
    altM: state.altM,
    speedKts: speedKts(state),
    headingDeg: state.headingDeg,
    fuelPct: fuelFraction(game.fuel) * 100,
    swarmDensity: density,
    spraying: state.spraying,
  }, dtS);

  audio.update(state.throttle, state.spraying, density);
}

function drawFlight() {
  const sortie = currentSortie();
  const state = game.state;
  const handling = handlingFactors(game.damageModel);
  const camera = createCamera(state, W, H);

  drawSky(ctx, W, H, game.timeS);
  // Wheat-coloured base so near ground never shows sky at the frame edges.
  const baseGrad = ctx.createLinearGradient(0, H * 0.38, 0, H);
  baseGrad.addColorStop(0, "#e8c877");
  baseGrad.addColorStop(1, "#d99f3e");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, H * 0.38, W, H * 0.62);
  drawHills(ctx, camera);
  drawClouds(ctx, camera, game.timeS);
  drawGround(ctx, camera, world, state, game.front);

  const stage = sortie.stages[game.stageIndex];
  if (stage && stage.kind === "spray") {
    drawTargetRing(ctx, camera, stage, game.coveragePct, game.timeS);
  }
  drawSwarmWall(ctx, camera, game.front, state, game.timeS);
  drawAircraftShadow(ctx, camera, state);

  // Spray mist behind the boom, then the aircraft herself.
  const planeX = W / 2;
  const planeY = H * 0.66 - state.pitchDeg * 3.2;
  if (state.spraying) sprayParticles.emit(planeX, planeY + 18, state.rollDeg, 330);
  sprayParticles.step(ctx, 1 / 60);
  drawAircraft(ctx, planeX, planeY, 1.42, state.rollDeg, state.pitchDeg);

  const density = swarmDensityAt(game.front, state.x, state.z);
  drawSwarmMurk(ctx, W, H, density, handling.screenSmudge);

  // Instruments.
  compassTape(ctx, W, state.headingDeg);
  altitudeSpeedBlocks(ctx, state, stallSpeedKts(state, handling, effects()));
  fuelChemicalPanel(ctx, W, game.fuel, game.chemical);
  damagePanel(ctx, W, game.damageModel);

  const destination = airfieldById(game.destinationId);
  let detail = "";
  if (stage && stage.kind === "spray") {
    const dist = Math.hypot(state.x - stage.x, state.z - stage.z);
    const bearing = Math.round(bearingToDeg(state, stage));
    detail = `Block ${(dist / 1000).toFixed(1)} km · bearing ${String(bearing).padStart(3, "0")}° · spray low with SPACE`;
  } else if (stage && stage.kind === "land") {
    const dist = Math.hypot(state.x - destination.x, state.z - destination.z);
    const bearing = Math.round(bearingToDeg(state, destination));
    const closure = airfieldClosure(game.front, destination);
    detail = `${destination.name} ${(dist / 1000).toFixed(1)} km · bearing ${String(bearing).padStart(3, "0")}° · strip ${closure.toUpperCase()}`;
  }
  objectiveBanner(ctx, H, { ...sortie, number: game.sortieIndex + 1 }, game.stageIndex, detail);
  if (stage && stage.kind === "spray") coverageBar(ctx, W, game.coveragePct, stage.coverPct);
  stripMap(ctx, W, H, state, game.front, game.destinationId);
  controlsHint(ctx, W, H);

  if (onReserve(game.fuel) && !state.onGround) {
    warningBanner(ctx, W, "⚠ FUEL RESERVE — land soon", "#ffb428");
  } else if (density > 0.25) {
    warningBanner(ctx, W, "INSIDE THE SWARM — airframe damage rising");
  } else if (game.message && game.timeS < game.messageUntilS) {
    warningBanner(ctx, W, game.message, "#fdf6e0");
  }

  if (game.decisionOptions) decisionCard(ctx, W, H, game.decisionOptions);
}

function drawMap() {
  const sortie = currentSortie();
  const front = sortie ? (game.front ?? frontForSortie(sortie, game.sortieIndex)) : game.front;
  drawSeasonMap(ctx, W, H, {
    front,
    sortie,
    sortieIndex: game.sortieIndex,
    careerLog: game.careerLog,
    hangar: game.hangar,
    fuelPlan: sortie ? briefingFuelPlan(sortie) : null,
  });
}

function drawReportScreen() {
  drawReport(ctx, W, H, {
    sortie: currentSortie(),
    touchdown: game.touchdown,
    landingGrade: game.landingGrade,
    recorder: game.recorder,
    hangar: game.hangar,
    shopRows: shopRows(game.hangar),
    payScrip: game.payScrip,
    newFeats: game.newFeats,
    decisionLabel: game.decision === "push" ? "pushed through the swarm"
      : game.decision === "divert" ? "diverted around the front" : "clean run ahead of the front",
    careerLog: game.careerLog,
    isLastSortie: game.sortieIndex >= SORTIES.length - 1,
  });
}

function handleScreenPresses() {
  const presses = input.drainPresses();
  if (game.screen === "map") {
    if (presses.includes("enter") || presses.includes(" ")) {
      if (currentSortie()) startSortie(game.sortieIndex);
    }
  } else if (game.screen === "report") {
    for (const press of presses) {
      const n = parseInt(press, 10);
      if (n >= 1 && n <= 6) {
        const row = shopRows(game.hangar)[n - 1];
        if (row && purchaseRefit(game.hangar, row.refit.id)) {
          audio.stageComplete();
          setStatus(`Fitted ${row.refit.name}. Balance ${game.hangar.scrip} scrip.`);
        }
      }
    }
    if (presses.includes("enter")) {
      game.sortieIndex += 1;
      game.front = null;
      game.bounces = 0;
      // The hangar patches the worst of it between sorties; deep damage
      // rides along until repaired, so the season remembers.
      for (const partId of Object.keys(game.damageModel.parts)) {
        game.damageModel.parts[partId] = Math.min(100, game.damageModel.parts[partId] + 34);
      }
      game.screen = "map";
    }
  }
}

// --- Deterministic screenshot staging (?shot=map|flight|decision|report) ---

function stageShot(name) {
  if (name === "map") {
    game.sortieIndex = 3;
    game.hangar = createHangar(1240);
    for (const id of ["engineTune", "fineNozzles", "intakeScreens", "reinforcedGear"]) {
      game.hangar.owned.add(id);
    }
    recordSortie(game.careerLog, { sortieId: "s1", title: "First Dust over Vellum", grade: "A", payScrip: 612, decision: null });
    recordSortie(game.careerLog, { sortieId: "s2", title: "Ostrel's Green Circles", grade: "B", payScrip: 588, decision: null });
    recordSortie(game.careerLog, { sortieId: "s3", title: "Run for Brannock", grade: "A", payScrip: 806, decision: "push" });
    for (const id of ["firstSpray", "greased", "pushThrough", "gradeA", "front1Done"]) {
      earnFeat(game.careerLog, id);
    }
    const front = createWeatherFront(frontById("front2"));
    front.z = -5200;
    game.front = front;
    game.screen = "map";
  } else if (name === "flight" || name === "decision") {
    const index = name === "flight" ? 4 : 2;
    startSortie(index);
    const sortie = currentSortie();
    if (name === "flight") {
      // Low over the Sarn south bank, spraying toward the block with
      // Sarnmouth's strip and town beyond.
      const stage = sortie.stages[0];
      game.state = createAircraftState(stage.x - 1150, stage.z - 1150, 45, 142);
      game.state.speedMps = 57;
      game.state.throttle = 0.72;
      game.state.pitchDeg = 1;
      game.state.rollDeg = -7;
      game.state.flaps = 1;
      game.state.spraying = true;
      game.coveragePct = 46;
      game.fuel.litres = game.fuel.capacityL * 0.68;
      game.chemical.litres = game.chemical.capacityL * 0.57;
      game.damageModel.parts.engine = 88;
      game.damageModel.parts.leftWing = 76;
      game.damageModel.parts.windscreen = 82;
      game.damageModel.parts.sprayBoom = 91;
      game.front.z = -10800;
    } else {
      // The front has just closed Brannock; the choice is on screen with
      // the strip ahead and the wall boiling over it.
      game.stageIndex = 1;
      game.coveragePct = 81;
      const destination = airfieldById(game.destinationId);
      const heading = destination.headingDeg;
      const rad = heading * Math.PI / 180;
      game.state = createAircraftState(
        destination.x - Math.sin(rad) * 2350 + 1500,
        destination.z - Math.cos(rad) * 2350,
        heading - 21, 248,
      );
      game.state.speedMps = 55;
      game.state.throttle = 0.66;
      game.state.flaps = 1;
      game.fuel.litres = game.fuel.capacityL * 0.41;
      game.chemical.litres = game.chemical.capacityL * 0.22;
      game.damageModel.parts.engine = 79;
      game.damageModel.parts.leftWing = 68;
      game.damageModel.parts.rightWing = 84;
      game.damageModel.parts.flaps = 88;
      game.damageModel.parts.windscreen = 61;
      game.front.z = destination.z + 500;
      game.decisionOptions = divertOptions(game.front, game.state, destination, game.fuel);
    }
    game.screen = "flight";
    game.frozen = true;
  } else if (name === "report") {
    game.sortieIndex = 2;
    game.hangar = createHangar(1485);
    for (const id of ["engineTune", "fineNozzles", "intakeScreens"]) game.hangar.owned.add(id);
    game.touchdown = {
      sinkMps: 0.8, centrelineM: 2, touchdownFrac: 0.21,
      speedKts: 66, driftMps: 0.7, bounces: 0, onRunway: true,
    };
    game.landingGrade = gradeLanding(game.touchdown);
    game.payScrip = 806;
    recordSortie(game.careerLog, { sortieId: "s1", title: "First Dust over Vellum", grade: "A", payScrip: 612, decision: null });
    recordSortie(game.careerLog, { sortieId: "s2", title: "Ostrel's Green Circles", grade: "B", payScrip: 588, decision: null });
    recordSortie(game.careerLog, { sortieId: "s3", title: "Run for Brannock", grade: "A", payScrip: 806, decision: "push" });
    game.decision = "push";
    game.newFeats = [FEATS.find((f) => f.id === "pushThrough"), FEATS.find((f) => f.id === "gradeA")];
    for (const id of ["firstSpray", "greased", "pushThrough", "gradeA", "front1Done"]) {
      earnFeat(game.careerLog, id);
    }
    const recorder = createFlightRecorder(0.5);
    for (let i = 0; i <= 220; i++) {
      const t = i * 1.4;
      const climb = Math.min(1, i / 26);
      const descend = i > 176 ? Math.max(0, 1 - (i - 176) / 44) : 1;
      const alt = 300 * climb * descend + Math.sin(i / 9) * 14 * descend;
      const inSwarm = i > 128 && i < 168;
      recorder.samples.push({
        t,
        altM: Math.max(0, alt),
        speedKts: 64 + climb * 52 - (i > 176 ? (i - 176) * 0.9 : 0) + Math.sin(i / 7) * 3,
        headingDeg: 40 + i * 0.4,
        fuelPct: 100 - i * 0.24,
        swarm: inSwarm ? 0.55 + Math.sin(i / 5) * 0.25 : 0,
        spraying: i > 52 && i < 104,
      });
    }
    recordEvent(recorder, 74, "Spray block treated 81%", "stage");
    recordEvent(recorder, 182, "Brannock closed by the front", "front");
    recordEvent(recorder, 196, "Pushed through the swarm", "decision");
    game.recorder = recorder;
    game.screen = "report";
    game.frozen = true;
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot) stageShot(shot);

let lastMs = performance.now();
function frame(nowMs) {
  const dtS = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  game.timeS += dtS;
  if (!game.frozen) {
    if (game.screen === "flight") updateFlight(dtS);
    else handleScreenPresses();
  }
  if (game.screen === "map") drawMap();
  else if (game.screen === "flight") drawFlight();
  else if (game.screen === "report") drawReportScreen();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

setStatus("SWARMWARD. Press Enter to fly the first sortie.");
