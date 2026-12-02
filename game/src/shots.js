// Screenshot staging (?shot=cover|harmonic|draft|over&seed=N). Each scene
// builds a real mid-game state, then plays the actual simulation forward with
// scripted pumps so the frame is a genuine render at peak tension — the same
// seed always gives the same frame. The staged states show the deepened
// model: chord progressions with strict order, the gold vent window, soot
// combos, tool synergies and the transparent score breakdown.

import { spawnSoot } from './soot.js';
import { burst, ring, floatText, addTrauma } from './render.js';
import { showEvent, renderDraft, renderGameOver } from './hud.js';
import { TOOLS, computeMods } from './synergy.js';
import { assignChordNotes, currentChord } from './waves.js';

const STEP = 1 / 120;

function runSteps(state, fx, input, stepGame, seconds, pumpsAt = []) {
  const total = Math.round(seconds / STEP);
  for (let i = 0; i < total; i++) {
    if (pumpsAt.includes(i)) input.pumpQueued = true;
    stepGame(state, fx, input, STEP);
  }
}

function setScore(state, score, best, chainIdx, chainTimer) {
  state.score.score = score;
  state.score.best = best;
  state.score.chain = chainIdx;
  state.score.chainTimer = chainTimer;
  state.score.maxChain = 9;
}

function clearSoot(state) { state.soot = []; }

function setChord(state, idx, hits) {
  state.chordIdx = idx;
  state.chordHits = hits;
  assignChordNotes(state.bells, currentChord(state));
}

/** Cover: Wave 8/12, Bellmother 3/3, CHORD V strict 2/3, vent in gold,
 *  SOOT COMBO ×3, chain ×9, heat 82%, NINTH RESONANCE, score breakdown. */
function stageCover(state, fx, input, stepGame, hooks) {
  hooks.beginWave(state, 8);
  state.mode = 'play';
  const [left, mid, mother, right] = state.bells;
  left.cast = true; left.resonance = 100;
  mid.cast = true; mid.resonance = 100;
  right.resonance = 64;
  mother.platesBroken = 3;
  mother.plateRes = 71;
  mother.flash = 0.8; mother.squash = 0.7;
  state.lastStruck = mother;
  state.crackStage = 1;
  setChord(state, 1, [true, true, false]); // CHORD V (G–B–D), strict, D next
  state.waveChords = 2;
  state.waveStats = { perfects: 2, comboMax: 3, goldVents: 1 };
  setScore(state, 486250, 446315, 5, 1.8);
  state.score.perfectFifths = 3;
  state.score.perfectIntervals = 5;
  state.score.grazes = 7;
  state.score.sootCombo = 3;
  state.score.sootComboTimer = 2.0;
  state.score.sootComboMax = 3;
  state.score.chordsDone = 9;
  state.score.goldVents = 4;
  state.score.strikes = 41; state.score.cleanHits = 33;
  state.score.lastNote = mother.note;
  state.score.parts = { strikes: 331900, harmony: 61200, chords: 11750, grazeSoot: 18400, vent: 1400, orders: 61600 };
  state.heat = 58; // hard strike adds ~26 -> lands near 82 without cracking
  state.lives = 2;
  state.mouldLeft = 18.4;
  state.tools = { longerChain: true, feltBrake: true };
  state.toolsHeld = ['LONGER CHAIN', 'FELT BRAKE'];
  state.mods = computeMods(state.tools); // LONG RESONANCE synergy active
  state.pendulum.baseLength = 278;
  // soot: 7 in the foundry (Sump×2, Skitter×2, Moth×1, Wisp×2)
  clearSoot(state);
  const s1 = spawnSoot(state.soot, 'sump', state.rng); s1.x = right.x + 40; s1.y = right.y + 30; s1.attached = right;
  const s2 = spawnSoot(state.soot, 'sump', state.rng); s2.x = 250; s2.y = 590;
  const k1 = spawnSoot(state.soot, 'skitter', state.rng); k1.x = 880; k1.y = 300; k1.dir = -1;
  const k2 = spawnSoot(state.soot, 'skitter', state.rng); k2.x = 565; k2.y = 330; k2.dir = -1;
  const m1 = spawnSoot(state.soot, 'moth', state.rng); m1.x = mother.x; m1.y = mother.y - mother.r - 8; m1.perch = mother;
  const w1 = spawnSoot(state.soot, 'wisp', state.rng); w1.x = 980; w1.y = 560;
  const w2 = spawnSoot(state.soot, 'wisp', state.rng); w2.x = 1080; w2.y = 470;
  // clapper at the top of its arc, driving at the Bellmother
  const p = state.pendulum;
  p.anchorX = 600; p.theta = -0.95; p.omega = 2.9; p.length = 278;
  input.mouseSeen = true; input.mouseX = 660;
  state.pickup = { x: 240, y: 600 };
  ring(fx, mother.x, mother.y, '#F2C14E', true);
  burst(fx, mother.x - 90, mother.y - 40, 16, '#F2C14E', 300);
  addTrauma(fx, 0.22);
  runSteps(state, fx, input, stepGame, 0.32, [6, 30]);
  // settle display-critical numbers on the staged values (frame stays a real render)
  state.heat = 82;
  state.score.score = 486250;
  state.score.chain = 5;
  state.score.chainTimer = 1.9;
  state.mouldLeft = 18;
  state.vent.phase = 0.425; // needle dead-center in the gold zone
  state.vent.freeze = 1.8; // gold vent just landed: chain frozen
  state.vent.cooldown = 2.4;
  state.score.sootCombo = 3;
  state.score.sootComboTimer = 2.0;
  fx.floats = []; // staged floats only — no stale sim floats contradicting the settle
  floatText(fx, mother.x - mother.r - 40, mother.y + 40, '+11,520', '', '800×1.6×9 +H900');
  floatText(fx, p.x + 120, p.y + 16, 'SOOT COMBO ×3');
  floatText(fx, 1040, 560, 'GOLD VENT −35 HEAT');
  showEvent('NINTH RESONANCE!', 0);
}

/** Chord model: Wave 5, KEY A, CHORD V strict — E sounded, G# next, key change. */
function stageHarmonic(state, fx, input, stepGame, hooks) {
  hooks.beginWave(state, 5);
  state.mode = 'play';
  const [a, b, c] = state.bells;
  a.resonance = 78; a.flash = 0.6; a.squash = 0.5;
  b.resonance = 34;
  c.resonance = 12;
  setChord(state, 1, [true, false, false]); // CHORD V (E–G#–B), strict
  state.waveChords = 1;
  state.waveStats = { perfects: 2, comboMax: 2, goldVents: 0 };
  state.lastStruck = a;
  setScore(state, 128400, 446315, 3, 1.5); // chain ×5
  state.score.perfectFifths = 2;
  state.score.perfectIntervals = 3;
  state.score.grazes = 3;
  state.score.sootCombo = 2;
  state.score.sootComboTimer = 1.6;
  state.score.chordsDone = 4;
  state.score.lastNote = a.note; // E: the root just sounded
  state.score.parts = { strikes: 88900, harmony: 21400, chords: 4250, grazeSoot: 5850, vent: 0, orders: 8000 };
  state.heat = 38;
  state.lives = 3;
  state.mouldLeft = 41;
  state.toolsHeld = ['LONGER CHAIN'];
  state.tools = { longerChain: true };
  state.mods = computeMods(state.tools);
  clearSoot(state);
  const m1 = spawnSoot(state.soot, 'moth', state.rng); m1.x = c.x - 90; m1.y = c.y - 150;
  const s1 = spawnSoot(state.soot, 'sump', state.rng); s1.x = 300; s1.y = 600;
  const k1 = spawnSoot(state.soot, 'skitter', state.rng); k1.x = 760; k1.y = 310; k1.dir = -1;
  const w1 = spawnSoot(state.soot, 'wisp', state.rng); w1.x = 1000; w1.y = 560;
  const p = state.pendulum;
  p.anchorX = 540; p.theta = -0.85; p.omega = 0.6; p.length = 278; p.baseLength = 278;
  input.mouseSeen = true; input.mouseX = 540;
  state.vent.phase = 0.9; // needle approaching gold
  ring(fx, a.x, a.y, '#F2C14E', true);
  ring(fx, a.x, a.y, '#35A99C');
  burst(fx, a.x + 30, a.y - 20, 12, '#FFF3D6', 280);
  runSteps(state, fx, input, stepGame, 0.3, []);
  state.score.score = 128400;
  state.score.chain = 3;
  state.heat = 38;
  state.vent.phase = 0.9;
  fx.floats = [];
  floatText(fx, a.x, a.y + 70, '+2,400', '', '180×1.5×5 +H900 +P150');
  floatText(fx, a.x + a.r + 50, a.y - 10, 'ROOT ✓');
  showEvent('CHORD V — STRICT', 0);
}

/** Tool draft after casting 6: tags + a live synergy on the Felt Brake card. */
function stageDraft(state, fx, input, stepGame, hooks) {
  hooks.beginWave(state, 6);
  state.mode = 'draft';
  setScore(state, 214800, 446315, 0, 0);
  state.score.maxChain = 7;
  state.score.perfectFifths = 3;
  state.score.perfectIntervals = 5;
  state.score.grazes = 6;
  state.score.chordsDone = 7;
  state.score.sootComboMax = 4;
  state.lives = 3;
  state.heat = 24;
  state.mouldLeft = 52;
  state.tools = { longerChain: true };
  state.toolsHeld = ['LONGER CHAIN'];
  state.mods = computeMods(state.tools);
  state.bells[0].cast = true; state.bells[0].resonance = 100;
  state.bells[1].resonance = 55;
  const p = state.pendulum;
  p.anchorX = 640; p.theta = 0.25; p.omega = 0.8;
  runSteps(state, fx, input, stepGame, 0.25, []);
  state.mode = 'draft';
  const offers = [TOOLS[1], TOOLS[4], TOOLS[5]]; // Felt Brake (synergy), Hot Hands, Coolant
  state.offers = offers;
  renderDraft(state, offers, () => {});
}

/** Game over: THIRD CRACK on casting 12, final score + full breakdown. */
function stageOver(state, fx, input, stepGame, hooks) {
  hooks.beginWave(state, 12);
  const [left, mid, mother, right] = state.bells;
  left.cast = true; left.resonance = 100;
  mid.cast = true; mid.resonance = 100;
  right.cast = true; right.resonance = 100;
  mother.platesBroken = 3;
  mother.plateRes = 44;
  mother.flash = 0.5;
  state.lastStruck = mother;
  setChord(state, 3, [true, true, false]);
  setScore(state, 612480, 612480, 0, 0);
  state.score.strikes = 96; state.score.cleanHits = 71;
  state.score.perfectFifths = 6;
  state.score.perfectIntervals = 11;
  state.score.grazes = 14;
  state.score.sootComboMax = 5;
  state.score.chordsDone = 14;
  state.score.goldVents = 9;
  state.score.blooms = 3;
  state.score.heatPeak = 100;
  state.score.parts = { strikes: 412300, harmony: 98400, chords: 18750, grazeSoot: 24130, vent: 3250, orders: 55650 };
  state.heat = 96;
  state.lives = 0;
  state.crackStage = 3;
  state.mouldLeft = 9;
  state.tools = { longerChain: true, feltBrake: true, hotHands: true };
  state.toolsHeld = ['LONGER CHAIN', 'FELT BRAKE', 'HOT HANDS'];
  state.mods = computeMods(state.tools);
  clearSoot(state);
  const w1 = spawnSoot(state.soot, 'wisp', state.rng); w1.x = 1060; w1.y = 540;
  const s1 = spawnSoot(state.soot, 'sump', state.rng); s1.x = mother.x + 80; s1.y = mother.y + 60; s1.attached = mother;
  const p = state.pendulum;
  p.anchorX = 600; p.theta = 0.5; p.omega = -1.2; p.length = 278; p.baseLength = 278;
  runSteps(state, fx, input, stepGame, 0.2, []);
  state.mode = 'over';
  state.overReason = 'crack';
  renderGameOver(state, 'crack', false);
}

export function stageShot(name, state, fx, input, stepGame, hooks) {
  if (name === 'harmonic') stageHarmonic(state, fx, input, stepGame, hooks);
  else if (name === 'draft') stageDraft(state, fx, input, stepGame, hooks);
  else if (name === 'over') stageOver(state, fx, input, stepGame, hooks);
  else stageCover(state, fx, input, stepGame, hooks);
}
