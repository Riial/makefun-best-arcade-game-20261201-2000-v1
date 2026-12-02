// The 12 castings: bell layouts, soot pressure, mould timer, wind — and the
// harmonic model: every casting has a KEY, a chord progression (I–V–vi–IV…),
// and bells tuned to the current chord. Completing a chord turns the tuning
// pegs: bell notes retune to the next chord, visibly.

import { makeBell, NOTE_NAMES } from './bells.js';

const LAYOUTS = {
  trio: [
    { tier: 'small', x: 360, y: 440 }, { tier: 'medium', x: 640, y: 500 }, { tier: 'small', x: 920, y: 440 },
  ],
  wide: [
    { tier: 'medium', x: 400, y: 460 }, { tier: 'small', x: 640, y: 430 }, { tier: 'large', x: 890, y: 470 },
  ],
  mother: [
    { tier: 'small', x: 330, y: 460 }, { tier: 'small', x: 500, y: 470 },
    { tier: 'mother', x: 760, y: 430 }, { tier: 'small', x: 1060, y: 460 },
  ],
};

export function wavePlan(wave) {
  const plans = {
    1: { layout: 'trio', soot: ['sump'], mould: 75, chords: 3, wind: 0, phase: 'FIRST POUR' },
    2: { layout: 'trio', soot: ['sump', 'sump'], mould: 72, chords: 3, wind: 0, phase: 'FIRST POUR' },
    3: { layout: 'wide', soot: ['sump', 'sump'], mould: 72, chords: 3, wind: 0, phase: 'FIRST POUR' },
    4: { layout: 'wide', soot: ['sump', 'skitter'], mould: 70, chords: 4, wind: 26, phase: 'CROSSWIND' },
    5: { layout: 'wide', soot: ['sump', 'skitter', 'moth'], mould: 70, chords: 4, wind: 26, phase: 'CROSSWIND' },
    6: { layout: 'trio', soot: ['sump', 'skitter', 'moth'], mould: 68, chords: 4, wind: 30, phase: 'TWO BELLS SING' },
    7: { layout: 'trio', soot: ['sump', 'skitter', 'moth', 'wisp'], mould: 66, chords: 4, wind: 30, phase: 'THE VENT OPENS' },
    8: { layout: 'mother', soot: ['sump', 'sump', 'skitter', 'moth', 'wisp'], mould: 70, chords: 4, wind: 34, phase: 'BELLMOTHER' },
    9: { layout: 'trio', soot: ['sump', 'skitter', 'skitter', 'moth', 'wisp'], mould: 62, chords: 5, wind: 40, phase: 'DEEP FOUNDRY' },
    10: { layout: 'wide', soot: ['sump', 'sump', 'skitter', 'moth', 'wisp', 'wisp'], mould: 60, chords: 5, wind: 44, phase: 'DEEP FOUNDRY' },
    11: { layout: 'trio', soot: ['sump', 'skitter', 'skitter', 'moth', 'moth', 'wisp'], mould: 58, chords: 5, wind: 48, phase: 'DEEP FOUNDRY' },
    12: { layout: 'mother', soot: ['sump', 'sump', 'skitter', 'skitter', 'moth', 'wisp', 'wisp'], mould: 64, chords: 5, wind: 52, phase: 'BELLMOTHER' },
  };
  return plans[Math.max(1, Math.min(12, wave))];
}

// One key per casting: the transposition is printed in the HUD (KEY F, KEY G…).
const KEY_ROOTS = [0, 5, 7, 2, 9, 4, 11, 0, 5, 7, 2, 9]; // C F G D A E B C F G D A

// Chord progression inside a casting: root offsets + quality, I–V–vi–IV–V.
const PROGRESSION = [
  { off: 0, quality: 'maj', roman: 'I' },
  { off: 7, quality: 'maj', roman: 'V' },
  { off: 9, quality: 'min', roman: 'vi' },
  { off: 5, quality: 'maj', roman: 'IV' },
  { off: 7, quality: 'maj', roman: 'V' },
];

export function makeChord(keyRoot, step, wave, chordIdx) {
  const root = (keyRoot + step.off) % 12;
  const third = (root + (step.quality === 'min' ? 3 : 4)) % 12;
  const fifth = (root + 7) % 12;
  // Free order early; strict order (root→third→fifth) from casting 5 on odd
  // chords, and on every chord from casting 9.
  const strict = wave >= 9 || (wave >= 5 && chordIdx % 2 === 1);
  return { root, quality: step.quality, roman: step.roman, notes: [root, third, fifth], strict };
}

export function chordLabel(chord) {
  return `${chord.roman} ${chord.notes.map((n) => NOTE_NAMES[n]).join('–')}`;
}

export function keyName(keyRoot) {
  return NOTE_NAMES[keyRoot];
}

/** Tune every bell to a chord tone: small bells cycle the chord, mother = root. */
export function assignChordNotes(bells, chord) {
  let i = 0;
  for (const b of bells) {
    if (b.tier === 'mother') b.note = chord.notes[0];
    else { b.note = chord.notes[i % chord.notes.length]; i += 1; }
  }
}

/** Build the bells for a wave, its key, and its chord progression. */
export function startCasting(wave, rng) {
  const plan = wavePlan(wave);
  const keyRoot = KEY_ROOTS[wave - 1];
  const chordProg = [];
  for (let i = 0; i < plan.chords; i++) {
    chordProg.push(makeChord(keyRoot, PROGRESSION[i % PROGRESSION.length], wave, i));
  }
  const bells = LAYOUTS[plan.layout].map((slot) => makeBell(slot.tier, slot.x, slot.y, keyRoot, rng));
  assignChordNotes(bells, chordProg[0]);
  return { plan, bells, keyRoot, chordProg };
}

export function currentChord(state) {
  return state.chordProg[Math.min(state.chordIdx, state.chordProg.length - 1)];
}

/** The next chord tone that must sound (strict: first unhit; free: any unhit). */
export function requiredNotes(state) {
  const chord = currentChord(state);
  const unhit = chord.notes.filter((_, i) => !state.chordHits[i]);
  if (!unhit.length) return chord.notes;
  return chord.strict ? [unhit[0]] : unhit;
}

/** The bell to strike next: nearest bell carrying a required chord tone. */
export function targetBell(state) {
  const want = requiredNotes(state);
  let best = null, bd = Infinity;
  for (const b of state.bells) {
    if (!want.includes(b.note)) continue;
    const d = Math.hypot(b.x - state.pendulum.x, b.y - state.pendulum.y);
    if (d < bd) { bd = d; best = b; }
  }
  if (!best) for (const b of state.bells) if (!b.cast) { best = b; break; }
  return best;
}

export function castsDone(state) {
  return state.bells.filter((b) => b.cast && b.tier !== 'mother').length;
}

export function waveCleared(state) {
  const mother = state.bells.find((b) => b.tier === 'mother');
  const castsOk = castsDone(state) >= state.bells.filter((b) => b.tier !== 'mother').length;
  const platesOk = !mother || mother.platesBroken >= mother.plates;
  return castsOk && platesOk;
}

export function advanceWave(state) {
  state.wave += 1;
  return state.wave > 12;
}
