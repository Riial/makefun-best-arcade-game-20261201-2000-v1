// Scoring, made transparent: every point lands in a named bucket
// (strikes / harmony / chords / graze+soot / vent / orders) and the strike
// float prints its own arithmetic — base × quality × chain + harmony.
// The harmonic chain multiplies strikes; intervals pay harmony bonuses;
// consecutive grazes build a soot combo.

export const CHAIN_MULTS = [1, 2, 3, 5, 7, 9];
export const CHAIN_WINDOW = 2.2;
export const SOOT_COMBO_WINDOW = 2.5;

export function makeScore() {
  return {
    score: 0, best: 0, chain: 0, chainTimer: 0, maxChain: 1,
    strikes: 0, cleanHits: 0, perfectFifths: 0, perfectIntervals: 0,
    grazes: 0, sootDown: 0, sootCombo: 0, sootComboTimer: 0, sootComboMax: 0,
    chordsDone: 0, goldVents: 0, blooms: 0,
    lastNote: null, heatPeak: 0,
    parts: { strikes: 0, harmony: 0, chords: 0, grazeSoot: 0, vent: 0, orders: 0 },
  };
}

export function chainMult(s) {
  return CHAIN_MULTS[Math.min(s.chain, CHAIN_MULTS.length - 1)];
}

function addPart(s, part, pts) {
  s.parts[part] += pts;
  s.score += pts;
  return pts;
}

/**
 * Score one bell strike. `interval` is 'unison'|'third'|'fifth'|null,
 * `harmonyPts` is the interval/chord bonus computed by the harmony model,
 * `chainWindow` is the effective window (tool synergies can widen it).
 * Returns the full arithmetic so the float can print it.
 */
export function scoreStrike(s, bell, quality, interval, harmonyPts, tools, chainWindow = CHAIN_WINDOW) {
  s.strikes += 1;
  let broke = false;
  if (s.lastNote !== null && interval === null && quality !== 'soft') {
    s.chain = 0; broke = true;
  } else if (interval !== null || s.lastNote === null) {
    if (quality !== 'soft') s.chain = Math.min(s.chain + 1, CHAIN_MULTS.length - 1);
  }
  s.lastNote = bell.note;
  s.chainTimer = chainWindow;
  const mult = chainMult(s);
  s.maxChain = Math.max(s.maxChain, mult);
  const qMult = { soft: 0.3, clean: 1, perfect: 1.5, hard: tools.hotHands ? 1.9 : 1.6 }[quality];
  let basePts = Math.round(bell.base * qMult * mult);
  if (tools.wideBell) basePts = Math.round(basePts * 0.9);
  let perfectPts = 0;
  if (quality === 'perfect') {
    perfectPts = 150;
    s.chainTimer += 0.6;
    s.perfectIntervals += 1;
    if (interval === 'fifth') s.perfectFifths += 1;
  }
  if (quality === 'clean' || quality === 'perfect') s.cleanHits += 1;
  addPart(s, 'strikes', basePts + perfectPts);
  if (harmonyPts) addPart(s, 'harmony', harmonyPts);
  return {
    pts: basePts + perfectPts + harmonyPts, base: bell.base, qMult, mult,
    harmonyPts, perfectPts, broke,
  };
}

export function addChordBonus(s, pts) {
  s.chordsDone += 1;
  return addPart(s, 'chords', pts);
}

/** Consecutive grazes inside the window build SOOT COMBO ×N (25 × N each). */
export function addGraze(s) {
  s.grazes += 1;
  s.sootCombo = s.sootComboTimer > 0 ? Math.min(9, s.sootCombo + 1) : 1;
  s.sootComboTimer = SOOT_COMBO_WINDOW;
  s.sootComboMax = Math.max(s.sootComboMax, s.sootCombo);
  s.chainTimer = Math.min(CHAIN_WINDOW, s.chainTimer + 0.15);
  const pts = 25 * s.sootCombo;
  addPart(s, 'grazeSoot', pts);
  return { pts, combo: s.sootCombo };
}

export function addSootDown(s) {
  s.sootDown += 1;
  s.sootComboTimer = SOOT_COMBO_WINDOW; // downing soot keeps the combo alive
  const pts = 40 * chainMult(s);
  addPart(s, 'grazeSoot', pts);
  return pts;
}

export function addVentBonus(s, pts, isGold = false) {
  if (isGold) s.goldVents += 1;
  return addPart(s, 'vent', pts);
}

export function addOrderBonus(s, pts) {
  return addPart(s, 'orders', pts);
}

export function breakChain(s) {
  s.chain = 0;
  s.chainTimer = 0;
}

export function tickChain(s, dt, frozen = false) {
  if (s.sootComboTimer > 0) {
    s.sootComboTimer -= dt;
    if (s.sootComboTimer <= 0) s.sootCombo = 0;
  }
  if (frozen) return; // gold vent freezes the chain timer
  if (s.chainTimer > 0) {
    s.chainTimer -= dt;
    if (s.chainTimer <= 0) s.chain = 0;
  }
}

export function finalScore(s) {
  return {
    score: s.score,
    best: Math.max(s.best, s.score),
    maxChain: s.maxChain,
    accuracy: s.strikes ? Math.round((s.cleanHits / s.strikes) * 100) : 0,
    perfectFifths: s.perfectFifths,
    perfectIntervals: s.perfectIntervals,
    grazes: s.grazes,
    sootComboMax: s.sootComboMax,
    chordsDone: s.chordsDone,
    goldVents: s.goldVents,
    heatPeak: Math.round(s.heatPeak),
    parts: { ...s.parts },
  };
}
