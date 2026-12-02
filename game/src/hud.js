// HUD (DOM): score block, chord line, tiered casting orders, soot panel with
// combo meter, resources with the vent timing gauge, draft cards with tool
// tags + synergies, and a game-over score breakdown. Text is typeset,
// never baked into sprite art.

import { chainMult, finalScore } from './scoring.js';
import { sootCounts } from './soot.js';
import { castsDone, currentChord, chordLabel, keyName } from './waves.js';
import { motherPhase } from './bells.js';
import { ventNeedle, ventZone } from './vent.js';
import { synergyFor } from './synergy.js';
import { goldProgress } from './main.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('en-US');

export function bindSootIcons(images) {
  $('sootImgSump').src = images.sump.src;
  $('sootImgSkitter').src = images.skitter.src;
  $('sootImgMoth').src = images.moth.src;
  $('sootImgWisp').src = images.wisp.src;
}

export function renderScore(state) {
  const s = state.score;
  $('score').textContent = fmt(s.score);
  $('best').textContent = `BEST ${fmt(s.best)}`;
  $('chain').textContent = `CHAIN ×${chainMult(s)}`;
  $('chainTimerFill').style.width = `${Math.max(0, (s.chainTimer / state.mods.chainWindow) * 100)}%`;
  $('chainTimer').classList.toggle('frozen', state.vent.freeze > 0);
}

export function renderChord(state) {
  const chord = currentChord(state);
  const strict = chord.strict || state.chordLoop > 0;
  const hits = state.chordHits.filter(Boolean).length;
  $('chordLine').innerHTML =
    `KEY ${keyName(state.keyRoot)} · CHORD ${chordLabel(chord)} · ` +
    (strict ? '<span class="strict">STRICT ORDER</span>' : '<span class="free">FREE ORDER</span>') +
    ` · ${hits}/3`;
}

export function popScore() {
  const el = $('score');
  el.classList.add('pop');
  setTimeout(() => el.classList.remove('pop'), 130);
}

export function renderProgression(state) {
  $('castNow').textContent = state.wave;
  const mother = state.bells.find((b) => b.tier === 'mother');
  $('phaseLbl').textContent = mother
    ? `BELLMOTHER ${motherPhase(mother)}/3`
    : state.plan.phase;
  const bells = '🔔'.repeat(Math.max(0, state.lives)) + '<span class="lost">' + '🔔'.repeat(Math.max(0, 3 - state.lives)) + '</span>';
  $('lifeBells').innerHTML = bells;
}

function setObj(id, tickId, nId, done, text) {
  $(nId).textContent = text;
  $(tickId).textContent = done ? '✓' : '';
  $(id).classList.toggle('done', done);
}

export function renderObjectives(state) {
  const casts = castsDone(state);
  const need = state.bells.filter((b) => b.tier !== 'mother').length;
  setObj('objCast', 'objCastTick', 'objCastN', casts >= need, `${casts}/${need}`);
  setObj('objChord', 'objChordTick', 'objChordN',
    state.waveChords >= state.orders.silver.need, `${Math.min(state.waveChords, state.orders.silver.need)}/${state.orders.silver.need}`);
  const gp = goldProgress(state);
  $('objGoldLbl').textContent = state.orders.gold.label;
  setObj('objGold', 'objGoldTick', 'objGoldN', gp >= state.orders.gold.need, `${Math.min(gp, state.orders.gold.need)}/${state.orders.gold.need}`);
  $('objRewards').textContent =
    `REWARDS ${fmt(state.orders.bronze.reward)} · ${fmt(state.orders.silver.reward)} · ${fmt(state.orders.gold.reward)}`;
  const mother = state.bells.find((b) => b.tier === 'mother');
  if (mother) {
    setObj('objPlate', 'objPlateTick', 'objPlateN',
      mother.platesBroken >= mother.plates, `${mother.platesBroken}/${mother.plates}`);
  } else {
    $('objPlateN').textContent = '—';
    $('objPlateTick').textContent = '';
    $('objPlate').classList.remove('done');
  }
}

export function renderSootPanel(state) {
  const c = sootCounts(state.soot);
  $('sootTotal').textContent = c.total;
  $('sootSump').textContent = `×${c.sump}`;
  $('sootSkitter').textContent = `×${c.skitter}`;
  $('sootMoth').textContent = `×${c.moth}`;
  $('sootWisp').textContent = `×${c.wisp}`;
  const combo = state.score.sootCombo;
  $('sootCombo').innerHTML = combo >= 2
    ? `SOOT COMBO ×${combo} <span class="dim">graze pays ${25 * combo}</span>`
    : 'SOOT COMBO <span class="dim">graze soot in a row</span>';
}

export function renderResources(state) {
  const heat = Math.round(state.heat);
  $('heatPct').textContent = `${heat}%`;
  $('heatFill').style.width = `${heat}%`;
  const t = Math.max(0, state.mouldLeft);
  $('mouldTime').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  $('mouldFill').style.width = `${(t / state.plan.mould) * 100}%`;
  // vent timing gauge: needle sweeps, gold zone is the skill window
  const z = ventZone(state.mods);
  const n = ventNeedle(state.vent);
  $('ventGold').style.left = `${z.lo * 100}%`;
  $('ventGold').style.width = `${(z.hi - z.lo) * 100}%`;
  $('ventNeedle').style.left = `calc(${n * 100}% - 2px)`;
  const inGold = n >= z.lo && n <= z.hi;
  $('ventGauge').classList.toggle('hot', inGold && state.heat >= 20);
  $('ventState').textContent = state.vent.freeze > 0
    ? 'CHAIN FROZEN'
    : state.vent.cooldown > 0 ? 'cooling…'
    : state.heat < 20 ? 'heat <20'
    : inGold ? 'VENT NOW!' : 'wait for gold…';
  $('toolsList').textContent = state.toolsHeld.length ? state.toolsHeld.join(' · ') : 'none yet';
}

let eventTimer = null;
export function showEvent(text, ms = 1600) {
  const el = $('event');
  el.textContent = text;
  el.style.opacity = '1';
  if (eventTimer) clearTimeout(eventTimer);
  if (ms > 0) eventTimer = setTimeout(() => { el.style.opacity = '0'; }, ms);
}

export function renderHud(state) {
  renderScore(state);
  renderChord(state);
  renderProgression(state);
  renderObjectives(state);
  renderSootPanel(state);
  renderResources(state);
}

export function showOverlay(id) {
  for (const o of ['startOverlay', 'draftOverlay', 'overOverlay', 'pauseOverlay']) {
    $(o).classList.toggle('show', o === id);
  }
}

export function hideOverlays() { showOverlay(null); }

function statHtml(v, k) { return `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`; }

export function renderDraft(state, offers, onPick) {
  $('draftSub').textContent = `CASTING ${state.wave} COMPLETE · THE FOUNDRY OFFERS`;
  const f = finalScore(state.score);
  $('draftStats').innerHTML =
    statHtml(fmt(f.score), 'SCORE') + statHtml(`×${f.maxChain}`, 'MAX CHAIN') +
    statHtml(`${f.chordsDone}`, 'CHORDS DONE') + statHtml(`${state.lives}`, 'BELLS LEFT');
  const row = $('toolRow');
  row.innerHTML = '';
  offers.forEach((tool, i) => {
    const card = document.createElement('div');
    card.className = 'toolCard';
    const syn = synergyFor(tool, state.tools);
    card.innerHTML =
      `<div class="tn">${tool.name}</div><span class="tag">${tool.tag}</span>` +
      `<div class="td">${tool.desc}</div>` +
      (syn ? `<div class="syn"><b>SYNERGY ${syn.name}</b> with ${syn.partnerName}: ${syn.effect}</div>` : '') +
      `<div class="tk">PRESS ${i + 1} OR CLICK</div>`;
    card.addEventListener('click', () => onPick(i));
    row.appendChild(card);
  });
  showOverlay('draftOverlay');
}

export function renderGameOver(state, reason, won) {
  const f = finalScore(state.score);
  $('overTitle').innerHTML = won
    ? 'THE BELLMOTHER <span style="color:var(--brass)">SINGS</span>'
    : reason === 'cold' ? 'THE MOULD WENT <span class="accent">COLD</span>' : 'THIRD <span class="accent">CRACK</span>';
  $('overSub').textContent = won
    ? 'ALL 12 CASTINGS COMPLETE · THE FOUNDRY RESTS'
    : reason === 'cold' ? 'THE METAL SET BEFORE THE BELLS WERE CAST' : 'THE BELL COULD TAKE NO MORE';
  $('overStats').innerHTML =
    statHtml(fmt(f.score), 'FINAL SCORE') + statHtml(fmt(f.best), 'BEST') +
    statHtml(`${Math.min(12, state.wave)}/12`, 'CASTINGS') + statHtml(`×${f.maxChain}`, 'MAX CHAIN') +
    statHtml(`${f.accuracy}%`, 'CLEAN STRIKES') + statHtml(`${f.heatPeak}%`, 'HEAT PEAK');
  const p = f.parts;
  const row = (k, v) => `<div class="bdRow"><span>${k}</span><span class="v">${fmt(v)}</span></div>`;
  $('overBreakdown').innerHTML =
    row('STRIKES (base × quality × chain)', p.strikes) +
    row(`HARMONY (${f.perfectIntervals} perfect intervals)`, p.harmony) +
    row(`CHORDS COMPLETED ×${f.chordsDone}`, p.chords) +
    row(`GRAZE + SOOT (best combo ×${f.sootComboMax})`, p.grazeSoot) +
    row(`GOLD VENTS ×${f.goldVents}`, p.vent) +
    row('CASTING ORDERS (bronze/silver/gold)', p.orders) +
    `<div class="bdRow total"><span>FINAL SCORE</span><span class="v">${fmt(f.score)}</span></div>`;
  showOverlay('overOverlay');
  $('status').textContent = `Game over. Final score ${f.score}.`;
}
