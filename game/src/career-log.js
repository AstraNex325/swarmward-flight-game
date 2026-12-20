// Career and season log: the paper trail of the locust season. Every
// sortie writes a line — where, what grade, what the front did, what it
// paid — and feats are struck off as they are earned. Persisted locally so
// a season survives a closed tab.

import { FEATS } from "./data.js";

const STORAGE_KEY = "swarmward-season-v1";

export function createCareerLog() {
  return {
    entries: [], // { sortieId, title, grade, payScrip, decision, note, atLabel }
    featsEarned: new Set(),
    sortiesFlown: 0,
    totalScripEarned: 0,
    aGrades: 0,
    decisions: { pushThrough: 0, divert: 0 },
  };
}

export function recordSortie(careerLog, entry) {
  careerLog.entries.push(entry);
  careerLog.sortiesFlown += 1;
  careerLog.totalScripEarned += entry.payScrip ?? 0;
  if (entry.grade === "A") careerLog.aGrades += 1;
  if (entry.decision === "push") careerLog.decisions.pushThrough += 1;
  if (entry.decision === "divert") careerLog.decisions.divert += 1;
  return entry;
}

export function earnFeat(careerLog, featId) {
  if (careerLog.featsEarned.has(featId)) return null;
  careerLog.featsEarned.add(featId);
  return FEATS.find((f) => f.id === featId) ?? null;
}

// Check the feats a finished sortie can settle, given its facts.
export function settleFeats(careerLog, facts) {
  const newly = [];
  const tryEarn = (id, ok) => {
    if (ok) {
      const feat = earnFeat(careerLog, id);
      if (feat) newly.push(feat);
    }
  };
  tryEarn("firstSpray", facts.sprayStagesDone >= 1);
  tryEarn("fullCover", facts.bestCoveragePct >= 99.5);
  tryEarn("lowPass", facts.lowestSprayAltM > 0 && facts.lowestSprayAltM < 25);
  tryEarn("greased", facts.sinkMps < 0.6);
  tryEarn("centreline", Math.abs(facts.centrelineM) <= 3);
  tryEarn("shortField", facts.touchdownFrac <= 0.33);
  tryEarn("pushThrough", facts.decision === "push" && facts.landed);
  tryEarn("wiseDivert", facts.decision === "divert" && facts.landed);
  tryEarn("dryTanks", facts.fuelPctAtLanding < 8);
  tryEarn("fullTanks", facts.fuelPctAtLanding > 60);
  tryEarn("noDamage", !facts.anyDamage);
  tryEarn("limpHome", facts.worstPartHealth < 35 && facts.landed);
  tryEarn("gradeA", facts.grade === "A");
  tryEarn("threeA", careerLog.aGrades >= 3);
  tryEarn("richSeason", facts.scripBalance >= 2000);
  tryEarn("fullyRefit", facts.refitsOwned >= 8);
  return newly;
}

export function seasonLogLines(careerLog, limit = 6) {
  return careerLog.entries.slice(-limit).map((e) => {
    const decision = e.decision === "push" ? "pushed through" : e.decision === "divert" ? "diverted" : "clean run";
    return `${e.title} — grade ${e.grade}, ${decision}, +${e.payScrip} scrip`;
  });
}

export function saveCareer(careerLog, hangar, sortieIndex) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      entries: careerLog.entries,
      featsEarned: [...careerLog.featsEarned],
      sortiesFlown: careerLog.sortiesFlown,
      totalScripEarned: careerLog.totalScripEarned,
      aGrades: careerLog.aGrades,
      decisions: careerLog.decisions,
      scrip: hangar.scrip,
      owned: [...hangar.owned],
      sortieIndex,
    }));
  } catch {
    // A season that cannot save still flies.
  }
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearCareer() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
