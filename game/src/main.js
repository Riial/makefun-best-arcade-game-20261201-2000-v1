// BELLFOUNDRY boot + game state machine: title -> play -> draft -> over.
// Fixed-step simulation; hit-stop and trauma shake from the game-feel tiers.

import { makeRng } from './random.js';
import { loadAssets } from './assets.js';
import { makePendulum, stepPendulum, impactSpeed, applyPump, applyBrake, moveAnchor, phaseQuality, CLAPPER_R } from './pendulum.js';
import { strikeBell, decayResonance, harmonicInterval, intervalBonus } from './bells.js';
import { spawnSoot, updateSoot, dampFactorFor, sootBloomCheck, VENT } from './soot.js';
import { startCasting, targetBell, waveCleared, advanceWave, currentChord, requiredNotes, assignChordNotes, chordLabel, keyName } from './waves.js';
import { makeScore, scoreStrike, addGraze, addSootDown, addChordBonus, addVentBonus, addOrderBonus, breakChain, tickChain, chainMult } from './scoring.js';
import { TOOLS, computeMods } from './synergy.js';
import { makeVent, stepVent, tryVent } from './vent.js';
import { makeFx, burst, ring, floatText, addTrauma, stepFx, renderFrame } from './render.js';
import { bindSootIcons, renderHud, showEvent, popScore, showOverlay, hideOverlays, renderDraft, renderGameOver } from './hud.js';
import { makeInput, bindCraneInput, bindKeyboard } from './input.js';
import { ringBell, playCrack, playTick, setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';

export { TOOLS };

const STEP = 1 / 120;

export function makeState(seed) {
  const rng = makeRng(seed);
  const state = {
    rng, seed, mode: 'title', time: 0,
    pendulum: makePendulum(), score: makeScore(),
    wave: 1, bells: [], soot: [], plan: null, targetBellRef: null,
    keyRoot: 0, chordProg: [], chordIdx: 0, chordHits: [false, false, false], chordLoop: 0,
    waveChords: 0, waveStats: { perfects: 0, comboMax: 0, goldVents: 0 }, orders: null,
    vent: makeVent(), mods: computeMods({}),
    heat: 0, lives: 3, crackStage: 0, lastStruck: null, mouldLeft: 75,
    tools: {}, toolsHeld: [], pickup: null, pickupTimer: 14,
    hitStop: 0, hitStopId: 0, bellCooldown: new Map(), windPhase: 0,
    offers: [], overReason: null, won: false,
  };
  state.score.best = Number(localStorage.getItem('bellfoundry-best') || 0);
  beginWave(state, 1);
  return state;
}

const GOLD_ORDERS = [
  { kind: 'perfects', need: 3, label: '3 PERFECT INTERVALS' },
  { kind: 'combo', need: 3, label: 'REACH SOOT COMBO 3' },
  { kind: 'vent', need: 2, label: '2 GOLD VENTS' },
];

export function goldProgress(state) {
  if (!state.orders) return 0;
  const k = state.orders.gold.kind;
  if (k === 'perfects') return state.waveStats.perfects;
  if (k === 'combo') return state.waveStats.comboMax;
  return state.waveStats.goldVents;
}

export function beginWave(state, wave) {
  state.wave = wave;
  const c = startCasting(wave, state.rng);
  state.plan = c.plan;
  state.bells = c.bells;
  state.keyRoot = c.keyRoot;
  state.chordProg = c.chordProg;
  state.chordIdx = 0;
  state.chordHits = [false, false, false];
  state.chordLoop = 0;
  state.waveChords = 0;
  state.waveStats = { perfects: 0, comboMax: 0, goldVents: 0 };
  state.orders = {
    bronze: { label: 'CAST ALL BELLS', reward: 500 * wave },
    silver: { label: 'COMPLETE 2 CHORDS', need: 2, reward: 1500 },
    gold: { ...GOLD_ORDERS[(wave - 1) % GOLD_ORDERS.length], reward: 3000 },
  };
  state.soot = [];
  for (const kind of c.plan.soot) spawnSoot(state.soot, kind, state.rng);
  state.mouldLeft = c.plan.mould;
  state.heat = Math.min(state.heat, 30);
  state.pickup = null;
  state.pickupTimer = 12 + state.rng() * 8;
  state.bellCooldown.clear();
  state.targetBellRef = targetBell(state);
}

function applyTool(state, tool) {
  state.tools[tool.id] = true;
  state.toolsHeld.push(tool.name);
  state.mods = computeMods(state.tools); // synergies change real model numbers
  if (tool.id === 'longerChain') state.pendulum.baseLength += 18;
  if (tool.id === 'brassHeart') state.lives = Math.min(5, state.lives + 1);
}

function offerTools(state) {
  const pool = TOOLS.filter((t) => !state.tools[t.id]);
  const offers = [];
  const copy = [...pool];
  while (offers.length < 3 && copy.length) {
    const i = Math.floor(state.rng() * copy.length);
    offers.push(copy.splice(i, 1)[0]);
  }
  return offers;
}

function loseLife(state, fx, reason) {
  state.lives -= 1;
  state.crackStage += 1;
  breakChain(state.score);
  addTrauma(fx, 0.75);
  hitStop(state, 0.12);
  playCrack();
  if (state.lives <= 0) {
    state.mode = 'over';
    state.overReason = reason;
    state.won = false;
    persistBest(state);
    renderGameOver(state, reason, false);
    return;
  }
  if (reason === 'cold') {
    showEvent('MOULD COLD — RECAST!');
    beginWave(state, state.wave);
    state.mouldLeft = Math.max(30, state.plan.mould - 10);
  } else {
    showEvent(`CRACK ${state.crackStage}/3`);
    state.heat = state.mods.crackResetHeat;
  }
}

function persistBest(state) {
  const best = Math.max(state.score.best, state.score.score);
  state.score.best = best;
  try { localStorage.setItem('bellfoundry-best', String(best)); } catch { /* private mode */ }
}

function hitStop(state, dur) {
  state.hitStopId += 1;
  state.hitStop = dur;
}

/** Vent timing: gold dumps heat + freezes the chain; a miss breaks it. */
function doVent(state, fx) {
  const r = tryVent(state);
  if (r.result === 'cooling') return;
  if (r.result === 'empty') { floatText(fx, VENT.x, VENT.y - 60, 'VENT EMPTY'); return; }
  state.heat = Math.max(0, state.heat + r.heatDelta);
  if (r.result === 'gold') {
    addVentBonus(state.score, r.pts, true);
    state.waveStats.goldVents += 1;
    ring(fx, VENT.x, VENT.y, '#F2C14E', true);
    burst(fx, VENT.x, VENT.y, 18, '#35A99C', 280);
    floatText(fx, VENT.x, VENT.y - 70, `GOLD VENT −35 HEAT +${r.pts}`);
    showEvent('GOLD VENT · CHAIN FROZEN', 1100);
  } else if (r.result === 'near') {
    addVentBonus(state.score, r.pts, false);
    state.score.chainTimer = Math.max(0, state.score.chainTimer - 0.3);
    floatText(fx, VENT.x, VENT.y - 70, 'VENT −12 HEAT');
  } else {
    breakChain(state.score);
    addTrauma(fx, 0.25);
    floatText(fx, VENT.x, VENT.y - 70, 'VENT MISS');
    showEvent('VENT MISS — CHAIN LOST', 1000);
  }
  popScore();
}

function onStrike(state, fx, bell) {
  const p = state.pendulum;
  const speed = impactSpeed(p);
  const chord = currentChord(state);
  const noteIdx = chord.notes.indexOf(bell.note);
  const strict = chord.strict || state.chordLoop > 0;
  const isRequired = requiredNotes(state).includes(bell.note);
  const phaseRaw = phaseQuality(p) * (state.tools.feltBrake ? 1.2 : 1);
  const phase = phaseRaw >= state.mods.perfectNeed ? 1 : Math.min(0.84, phaseRaw);
  const interval = state.score.lastNote === null ? null : harmonicInterval(state.score.lastNote, bell.note);
  const res = strikeBell(bell, speed, phase, isRequired, state.tools);
  state.lastStruck = bell;
  ringBell(bell.note, res.quality);

  // --- chord model: sound the chord tones (strict order when called) ---
  let chordHit = false;
  let wrongOrder = false;
  if (noteIdx >= 0 && res.quality !== 'soft') {
    if (strict) {
      const nextIdx = state.chordHits.findIndex((h) => !h);
      if (noteIdx === nextIdx) { state.chordHits[noteIdx] = true; chordHit = true; }
      else if (!state.chordHits[noteIdx]) wrongOrder = true;
    } else if (!state.chordHits[noteIdx]) {
      state.chordHits[noteIdx] = true; chordHit = true;
    }
  }
  let harmInterval = harmonicInterval(chord.root, bell.note);
  if (bell.note === chord.root && res.quality === 'hard') harmInterval = 'octave';
  const harmonyPts = chordHit ? intervalBonus(harmInterval, res.quality) : 0;
  const effInterval = wrongOrder ? null : interval;
  const sc = scoreStrike(state.score, bell, res.quality, effInterval, harmonyPts, state.tools, state.mods.chainWindow);
  if (res.quality === 'perfect') state.waveStats.perfects += 1;

  // --- chord complete: bonus, retune the bells, key/chord change ---
  let chordDoneNow = false;
  if (chordHit && state.chordHits.every(Boolean)) {
    chordDoneNow = true;
    const bonus = 1000 + 250 * state.chordIdx;
    addChordBonus(state.score, bonus);
    state.waveChords += 1;
    const doneRoman = chord.roman;
    state.chordIdx += 1;
    if (state.chordIdx >= state.chordProg.length) { state.chordIdx = 0; state.chordLoop += 1; }
    state.chordHits = [false, false, false];
    const next = currentChord(state);
    assignChordNotes(state.bells, next); // tuning pegs turn: bell notes change
    showEvent(`CHORD ${doneRoman} COMPLETE +${bonus.toLocaleString('en-US')}`);
    ring(fx, bell.x, bell.y, '#35A99C', true);
    floatText(fx, 640, 210, `NEXT: CHORD ${chordLabel(next)}${next.strict || state.chordLoop > 0 ? ' · STRICT' : ' · FREE'}`);
  }
  state.targetBellRef = targetBell(state);

  const label = res.quality === 'perfect' ? 'PERFECT' : res.quality === 'hard' ? 'HARD' : res.quality === 'soft' ? 'tick' : '';
  const detail = `${sc.base}×${sc.qMult}×${sc.mult}${sc.harmonyPts ? ` +H${sc.harmonyPts}` : ''}${sc.perfectPts ? ` +P${sc.perfectPts}` : ''}`;
  floatText(fx, bell.x - bell.r - 30, bell.y + 36, `+${sc.pts.toLocaleString('en-US')}`, '', detail);
  if (label) floatText(fx, bell.x - bell.r - 30, bell.y, label);
  if (wrongOrder) floatText(fx, bell.x - bell.r - 30, bell.y - 34, 'WRONG ORDER');
  if (chordHit && !chordDoneNow) {
    const names = { unison: 'ROOT', third: 'THIRD', fifth: 'FIFTH', octave: 'OCTAVE' };
    floatText(fx, bell.x + bell.r + 30, bell.y, `${names[harmInterval] || 'CHORD'} ✓`);
  }

  if (res.quality === 'soft') {
    state.heat = Math.max(0, state.heat - 4);
    burst(fx, p.x, p.y, 4, '#cfe8dd', 120);
  } else if (res.quality === 'clean') {
    hitStop(state, 0.04);
    burst(fx, p.x, p.y, 10, '#F2C14E', 240);
    ring(fx, bell.x, bell.y, '#35A99C');
  } else if (res.quality === 'perfect') {
    hitStop(state, 0.07);
    burst(fx, p.x, p.y, 14, '#FFF3D6', 300);
    ring(fx, bell.x, bell.y, '#F2C14E', true);
    if (harmInterval === 'fifth') showEvent('PERFECT FIFTH');
    else if (harmInterval === 'third') showEvent('PERFECT THIRD');
    else if (harmInterval === 'octave') showEvent('PERFECT OCTAVE');
  } else if (res.quality === 'hard') {
    hitStop(state, 0.05);
    addTrauma(fx, 0.35);
    burst(fx, p.x, p.y, 16, '#E4572E', 320);
    ring(fx, bell.x, bell.y, '#E4572E');
    const gain = ((speed - 620) / 18) * (state.tools.hotHands ? 1.2 : 1);
    state.heat += Math.max(2, gain);
    if (speed > 760 && state.heat > 75) state.crackStage = Math.min(3, state.crackStage + 0); // visual only; crack lands at heat 100
  }
  if (sc.broke) showEvent('CHAIN BROKEN', 900);
  if (chainMult(state.score) >= 9) {
    showEvent('NINTH RESONANCE!');
    ring(fx, bell.x, bell.y, '#F2C14E', true);
  }
  popScore();

  if (res.plateBroken) {
    showEvent(`PLATE ${bell.platesBroken}/4 BROKEN`);
    addTrauma(fx, 0.5);
    burst(fx, bell.x, bell.y, 26, '#B7792B', 360);
  }
  if (res.cast) {
    showEvent(bell.tier === 'mother' ? 'BELLMOTHER CAST!' : 'BELL CAST ✓');
    ring(fx, bell.x, bell.y, '#35A99C', true);
    burst(fx, bell.x, bell.y, 24, '#35A99C', 300);
  }
  if (waveCleared(state)) onWaveCleared(state, fx);
}

function onWaveCleared(state, fx) {
  // tiered casting orders pay out here: bronze always, silver/gold if earned
  let orderPts = addOrderBonus(state.score, state.orders.bronze.reward);
  if (state.waveChords >= state.orders.silver.need) orderPts += addOrderBonus(state.score, state.orders.silver.reward);
  if (goldProgress(state) >= state.orders.gold.need) orderPts += addOrderBonus(state.score, state.orders.gold.reward);
  showEvent(`CASTING ${state.wave} COMPLETE · ORDERS +${orderPts.toLocaleString('en-US')}`);
  if (advanceWave(state)) {
    state.mode = 'over';
    state.won = true;
    persistBest(state);
    renderGameOver(state, null, true);
    return;
  }
  if ((state.wave - 1) % 3 === 0 && state.wave > 1) {
    state.mode = 'draft';
    state.offers = offerTools(state);
    renderDraft(state, state.offers, (i) => pickTool(state, i));
  } else {
    beginWave(state, state.wave);
  }
}

function pickTool(state, i) {
  const tool = state.offers[i];
  if (!tool) return;
  applyTool(state, tool);
  hideOverlays();
  state.mode = 'play';
  beginWave(state, state.wave);
  showEvent(tool.name, 1200);
}

function stepGame(state, fx, input, dt) {
  const p = state.pendulum;
  state.time += dt;
  state.windPhase += dt;
  const wind = state.plan.wind * Math.sin(state.windPhase * 0.35);

  if (input.keyDir !== 0) {
    moveAnchor(p, p.anchorX + input.keyDir * 300, dt);
    input.mouseSeen = false;
  } else if (input.mouseSeen) {
    moveAnchor(p, input.mouseX, dt);
  } else {
    p.anchorV *= 0.8;
  }
  applyBrake(p, input.brake);
  if (input.pumpQueued) { applyPump(p); input.pumpQueued = false; playTick(); }
  if (input.ventQueued) { input.ventQueued = false; doVent(state, fx); }
  stepPendulum(p, dt, wind);
  stepVent(state.vent, dt);

  tickChain(state.score, dt, state.vent.freeze > 0);
  state.heat = Math.max(0, state.heat - (6 + (state.tools.coolant ? 2 : 0)) * dt);
  state.score.heatPeak = Math.max(state.score.heatPeak, state.heat);
  state.mouldLeft -= dt;
  if (state.mouldLeft <= 0 && state.mode === 'play') loseLife(state, fx, 'cold');
  if (state.heat >= 100 && state.mode === 'play') loseLife(state, fx, 'crack');

  for (const b of state.bells) decayResonance(b, dt, dampFactorFor(b, state.soot));
  const ventHits = updateSoot(state.soot, state.bells, state.targetBellRef, dt);
  if (ventHits) {
    state.heat += 12 * ventHits;
    state.vent.phase += 0.35 * ventHits; // a heated vent kicks the needle
    showEvent('VENT HEATED +12', 900);
  }
  // soot chain reaction: wisp + sump = bloom
  for (const bl of sootBloomCheck(state.soot, state.bells, dt)) {
    state.score.blooms += 1;
    state.heat += 6;
    ring(fx, bl.x, bl.y, '#E4572E', true);
    burst(fx, bl.x, bl.y, 22, '#E4572E', 340);
    addTrauma(fx, 0.3);
    floatText(fx, bl.x, bl.y - 60, 'SOOT BLOOM −18 RES');
    showEvent('SOOT BLOOM!', 900);
  }
  state.targetBellRef = targetBell(state);

  // clapper vs bells (cast bells still sing for the chord model)
  for (const b of state.bells) {
    const cd = state.bellCooldown.get(b) || 0;
    if (cd > 0) { state.bellCooldown.set(b, cd - dt); continue; }
    const rr = b.r + (state.tools.wideBell ? 8 : 0) + CLAPPER_R;
    if (Math.hypot(p.x - b.x, p.y - b.y) < rr) {
      state.bellCooldown.set(b, 0.3);
      onStrike(state, fx, b);
      p.omega *= -0.35; // bounce off the bronze
    }
  }
  // clapper vs soot: contact downs it, a near pass grazes
  for (const s of state.soot) {
    if (!s.alive) continue;
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    if (d < CLAPPER_R + s.r) {
      s.alive = false;
      const pts = addSootDown(state.score);
      floatText(fx, s.x, s.y - 40, `+${pts}`);
      burst(fx, s.x, s.y, 12, '#F2C14E', 260);
      if (s.kind === 'skitter' && s.stealCd <= 0) { /* downed before it steals */ }
    } else if (d < CLAPPER_R + s.r + state.mods.grazeRadius && !s.grazed) {
      s.grazed = true;
      const g = addGraze(state.score);
      state.waveStats.comboMax = Math.max(state.waveStats.comboMax, g.combo);
      floatText(fx, s.x, s.y - 78, `GRAZE +${g.pts}`);
      if (g.combo >= 3) showEvent(`SOOT COMBO ×${g.combo}`, 1000);
      else if (g.combo === 2) floatText(fx, s.x, s.y - 112, 'SOOT COMBO ×2');
    }
    if (s.kind === 'skitter' && d < CLAPPER_R + s.r + 6 && s.stealCd <= 0 && s.alive) {
      s.stealCd = 1.2;
      state.score.chainTimer = Math.max(0, state.score.chainTimer - 0.4);
      floatText(fx, s.x, s.y - 112, '−0.4s');
    }
  }
  // bellows pickup
  state.pickupTimer -= dt;
  if (!state.pickup && state.pickupTimer <= 0) {
    state.pickup = { x: 200 + state.rng() * 880, y: 560 + state.rng() * 60 };
    state.pickupTimer = 16 + state.rng() * 10;
  }
  if (state.pickup && Math.hypot(p.x - state.pickup.x, p.y - state.pickup.y) < CLAPPER_R + 34) {
    state.heat = Math.max(0, state.heat - 25);
    floatText(fx, state.pickup.x, state.pickup.y - 50, 'COOL −25');
    burst(fx, state.pickup.x, state.pickup.y, 10, '#35A99C', 200);
    state.pickup = null;
  }
  stepFx(fx, dt, p);
}

function fitFrame() {
  const frame = document.getElementById('frame');
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  frame.style.transform = `scale(${scale})`;
}

async function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const images = await loadAssets();
  bindSootIcons(images);
  const fx = makeFx();
  const input = makeInput();
  bindCraneInput(input, canvas);
  bindKeyboard(input);
  fitFrame();
  window.addEventListener('resize', fitFrame);

  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || 7);
  let state = makeState(seed);

  const shot = params.get('shot');
  if (shot) {
    stageShot(shot, state, fx, input, stepGame, { pickTool, beginWave });
    renderHud(state);
    renderFrame(ctx, images, state, fx);
    window.__dbg = JSON.stringify({
      chain: state.score.chain, chainTimer: state.score.chainTimer, score: state.score.score,
      heat: state.heat, strikes: state.score.strikes, lastNote: state.score.lastNote,
      chord: chordLabel(currentChord(state)), chordHits: state.chordHits, key: keyName(state.keyRoot),
      sootCombo: state.score.sootCombo, ventFreeze: state.vent.freeze, mods: state.mods,
      floats: fx.floats.map((f) => f.main), mode: state.mode, wave: state.wave,
    });
    window.__shotReady = true;
    document.title = `shot:${shot}:ready`;
    return;
  }

  input.onStart = () => {
    if (state.mode === 'title') { state.mode = 'play'; hideOverlays(); showEvent('CASTING 1 — SOUND THE CHORD'); }
  };
  input.onRestart = () => {
    const best = state.score.best;
    state = makeState(seed + Math.floor(Math.random() * 1e6));
    state.score.best = best;
    state.mode = 'play';
    window.__bellfoundry = state;
    hideOverlays();
    showEvent('CASTING 1 — SOUND THE CHORD');
  };
  input.onPause = () => {
    if (state.mode === 'play') { state.mode = 'pause'; showOverlay('pauseOverlay'); }
    else if (state.mode === 'pause') { state.mode = 'play'; hideOverlays(); }
  };
  input.onMute = () => setMuted(!isMuted());
  input.onShake = () => { fx.shakeOn = !fx.shakeOn; };
  input.onPick = (i) => { if (state.mode === 'draft') pickTool(state, i); };
  document.getElementById('startBtn').addEventListener('click', () => input.onStart());
  document.getElementById('restartBtn').addEventListener('click', () => input.onRestart());
  document.getElementById('resumeBtn').addEventListener('click', () => input.onPause());
  document.getElementById('ventBtn').addEventListener('click', () => { input.ventQueued = true; });

  showOverlay('startOverlay');
  window.__bellfoundry = state; // play-test hook (read-only state peek)
  window.__bellfoundryMods = computeMods; // play-test hook: synergy numbers
  window.__bellfoundrySpawnSoot = (kind) => spawnSoot(state.soot, kind, state.rng);
  window.__bellfoundryStrike = (i) => onStrike(state, fx, state.bells[i]);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.mode === 'play') {
      if (state.hitStop > 0) {
        state.hitStop -= dt; // real-time restore, newest stop owns it
        dt *= 0.05;
      }
      acc += dt;
      while (acc >= STEP) { stepGame(state, fx, input, STEP); acc -= STEP; }
    } else {
      stepFx(fx, dt, state.pendulum);
    }
    renderHud(state);
    renderFrame(ctx, images, state, fx);
  }
  requestAnimationFrame(frame);
}

boot();
