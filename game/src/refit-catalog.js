// The refit catalog: sixteen ways to spend harvest scrip between sorties.
// Each refit carries a real effect key the flight, damage and fuel systems
// read, so the shop is a set of decisions, not decoration.

import { REFITS } from "./data.js";

export const refitCatalog = REFITS;

export function refitById(id) {
  return REFITS.find((r) => r.id === id);
}

export function createHangar(startingScrip = 650) {
  return { scrip: startingScrip, owned: new Set(), spentScrip: 0 };
}

export function ownsRefit(hangar, id) {
  return hangar.owned.has(id);
}

export function canAfford(hangar, id) {
  const refit = refitById(id);
  return refit && !hangar.owned.has(id) && hangar.scrip >= refit.cost;
}

// Buy a refit. Returns the refit on success, null when the scrip or the
// slot says no. One refit per slot family stays fitted at a time for the
// engine line; the rest stack.
export function purchaseRefit(hangar, id) {
  const refit = refitById(id);
  if (!refit || hangar.owned.has(id) || hangar.scrip < refit.cost) return null;
  hangar.scrip -= refit.cost;
  hangar.spentScrip += refit.cost;
  hangar.owned.add(id);
  return refit;
}

export function earnScrip(hangar, amount, why = "") {
  hangar.scrip += amount;
  return { balance: hangar.scrip, amount, why };
}

// Fold every owned refit into the flat effect bag the systems read.
// Multiplicative keys multiply; flags latch on.
export function combinedEffects(hangar) {
  const effects = {};
  for (const id of hangar.owned) {
    const refit = refitById(id);
    if (!refit) continue;
    for (const [key, value] of Object.entries(refit.effect)) {
      if (typeof value === "number") {
        effects[key] = (effects[key] ?? 1) * value;
      } else {
        effects[key] = value;
      }
    }
  }
  return effects;
}

// Shop rows for the report screen: owned first, then affordable, then dear.
export function shopRows(hangar) {
  return REFITS.map((refit) => ({
    refit,
    owned: hangar.owned.has(refit.id),
    affordable: hangar.scrip >= refit.cost,
  })).sort((a, b) => {
    const rank = (r) => (r.owned ? 0 : r.affordable ? 1 : 2);
    return rank(a) - rank(b) || a.refit.cost - b.refit.cost;
  });
}
