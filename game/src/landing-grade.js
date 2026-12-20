// Landing grade: every arrival is scored on sink rate, centreline,
// touchdown point, speed discipline and drift, then lettered A to F with
// notes a check pilot would actually write. The grade feeds pay and feats.

export const GRADE_BANDS = [
  { grade: "A", minScore: 88, note: "Textbook. The wheat towns noticed." },
  { grade: "B", minScore: 74, note: "A working arrival, honestly flown." },
  { grade: "C", minScore: 58, note: "Down and rolling. The gear felt that." },
  { grade: "D", minScore: 40, note: "A arrival the strip will remember." },
  { grade: "F", minScore: 0,  note: "The steppe caught you. Barely." },
];

// touchdown: { sinkMps, centrelineM, touchdownFrac (0 threshold..1 far end),
// speedKts, driftMps, bounces, onRunway }
export function gradeLanding(touchdown) {
  const notes = [];
  let score = 100;

  const sinkPenalty = Math.max(0, (touchdown.sinkMps - 0.6)) * 11;
  score -= sinkPenalty;
  if (touchdown.sinkMps < 0.6) notes.push("Greased on — barely a chirp from the tyres");
  else if (touchdown.sinkMps > 2.4) notes.push("Firm arrival; the gear took the argument");
  else notes.push("Positive touchdown, no float");

  const centrePenalty = Math.min(22, Math.abs(touchdown.centrelineM) * 1.6);
  score -= centrePenalty;
  if (Math.abs(touchdown.centrelineM) <= 3) notes.push("On the centreline, on the numbers");
  else if (Math.abs(touchdown.centrelineM) > 10) notes.push("Wide of the centreline — mind the markers");

  if (touchdown.touchdownFrac < 0.08) {
    score -= 6;
    notes.push("Short of the aiming point; brave over the fence");
  } else if (touchdown.touchdownFrac > 0.45) {
    score -= Math.min(20, (touchdown.touchdownFrac - 0.45) * 42);
    notes.push("Floated deep — the far fence was getting ideas");
  } else {
    notes.push("Touchdown in the first third, as briefed");
  }

  const fastBy = touchdown.speedKts - 68;
  if (fastBy > 8) {
    score -= Math.min(16, (fastBy - 8) * 0.9);
    notes.push("Carried extra speed over the fence");
  } else if (touchdown.speedKts < 56) {
    score -= 8;
    notes.push("Slow over the fence — the wing was nearly done");
  } else {
    notes.push("Speed disciplined all the way down");
  }

  if (Math.abs(touchdown.driftMps) > 2.5) {
    score -= Math.min(14, (Math.abs(touchdown.driftMps) - 2.5) * 3.4);
    notes.push("Drift at touchdown; straighten before you plant her");
  }
  if (touchdown.bounces > 0) {
    score -= touchdown.bounces * 7;
    notes.push(touchdown.bounces === 1 ? "One bounce, recovered cleanly" : `${touchdown.bounces} bounces — she wanted to keep flying`);
  }
  if (!touchdown.onRunway) {
    score = Math.min(score, 34);
    notes.push("Off the strip entirely — the steppe is not a runway");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const band = GRADE_BANDS.find((b) => score >= b.minScore);
  return {
    grade: band.grade,
    score,
    headline: band.note,
    notes,
    payMultiplier: 0.55 + score / 100, // an A pays half again the base
  };
}

// The report-card rows the debrief screen prints.
export function landingReportRows(touchdown, landingGrade) {
  return [
    ["Touchdown sink", `${touchdown.sinkMps.toFixed(1)} m/s`],
    ["Centreline offset", `${Math.abs(touchdown.centrelineM).toFixed(0)} m`],
    ["Touchdown point", `${Math.round(touchdown.touchdownFrac * 100)}% down the strip`],
    ["Speed over fence", `${Math.round(touchdown.speedKts)} kt`],
    ["Drift", `${Math.abs(touchdown.driftMps).toFixed(1)} m/s`],
    ["Bounces", String(touchdown.bounces)],
    ["Grade", `${landingGrade.grade} · ${landingGrade.score}/100`],
  ];
}
