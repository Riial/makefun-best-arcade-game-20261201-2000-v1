// Model play-test via CDP: verifies the deepened systems actually fire —
// chord hits/completion, gold vent timing, soot combo, soot bloom, and
// tool-synergy modifiers. Usage: node playtest-model.mjs
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const chromePath = join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const server = spawn('node', ['serve.ts'], { cwd: new URL('.', import.meta.url).pathname, stdio: 'ignore' });
const chrome = spawn(chromePath, ['--headless', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9336', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1600));
const list = await (await fetch('http://localhost:9336/json/list')).json();
const ws = new WebSocket(list[0].webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
});
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail) => { results.push(`${ok ? 'PASS' : 'FAIL'} ${name} — ${detail}`); };

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:8080/?seed=11' });
await sleep(2500);
await evaluate('document.getElementById("startBtn").click()');
await sleep(400);

// 1) real play: steer to target bell + pump; chord tones must register
for (let i = 0; i < 30; i++) {
  await evaluate(`(() => { const s = window.__bellfoundry; const b = s.targetBellRef || s.bells[0]; const c = document.getElementById('game'); const r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('mousemove', { clientX: r.left + (b.x / 1280) * r.width, clientY: r.top + 300, bubbles: true })); })()`);
  await evaluate('window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }))');
  await sleep(500);
}
const play = JSON.parse(await evaluate(`(() => { const s = window.__bellfoundry; return JSON.stringify({ strikes: s.score.strikes, score: s.score.score, chordsDone: s.score.chordsDone, chordHits: s.chordHits, harmony: s.score.parts.harmony, wave: s.wave }); })()`));
check('strikes land', play.strikes > 0, `strikes=${play.strikes} score=${play.score}`);
check('chord model registers', play.chordsDone > 0 || play.chordHits.some(Boolean), `chordsDone=${play.chordsDone} hits=${JSON.stringify(play.chordHits)} harmonyPts=${play.harmony}`);

// 2) gold vent: raise heat, wait for the needle to enter gold, press V
await evaluate('window.__bellfoundry.heat = 80');
let vented = false;
for (let i = 0; i < 60 && !vented; i++) {
  const inGold = await evaluate(`(() => { const s = window.__bellfoundry; const t = (s.vent.phase % 1.7) / 1.7; const n = t < 0.5 ? t * 2 : 2 - t * 2; return n >= 0.44 && n <= 0.56 && s.vent.cooldown <= 0; })()`);
  if (inGold) { await evaluate('window.dispatchEvent(new KeyboardEvent("keydown", { key: "v" }))'); vented = true; }
  await sleep(60);
}
await sleep(500);
const vent = JSON.parse(await evaluate(`(() => { const s = window.__bellfoundry; return JSON.stringify({ goldVents: s.score.goldVents, freeze: s.vent.freeze, heat: Math.round(s.heat), ventPts: s.score.parts.vent }); })()`));
check('gold vent fires', vent.goldVents >= 1 && vent.freeze > 0, JSON.stringify(vent));

// 2b) chord completion: sound the last chord tone through the real strike path
const chordTest = JSON.parse(await evaluate(`(() => { const s = window.__bellfoundry; const before = s.score.chordsDone; const notesBefore = s.bells.map(b => b.note).join(','); s.chordHits = [true, true, false]; const chord = s.chordProg[s.chordIdx]; const idx = s.bells.findIndex(b => b.note === chord.notes[2]); s.pendulum.omega = 2.2; window.__bellfoundryStrike(idx); return JSON.stringify({ before, after: s.score.chordsDone, notesBefore, notesAfter: s.bells.map(b => b.note).join(','), chordPts: s.score.parts.chords }); })()`));
check('chord completes + bells retune', chordTest.after === chordTest.before + 1 && chordTest.notesBefore !== chordTest.notesAfter, JSON.stringify(chordTest));

// 3) soot bloom: park a wisp on a sump and let the sim react
await evaluate(`(() => { const s = window.__bellfoundry; const w = window.__bellfoundrySpawnSoot('wisp'); const u = window.__bellfoundrySpawnSoot('sump'); w.x = u.x + 20; w.y = u.y; w.bloomCd = 0; u.x = 640; u.y = 600; w.x = 660; w.y = 600; })()`);
await sleep(1200);
const bloom = JSON.parse(await evaluate(`(() => { const s = window.__bellfoundry; return JSON.stringify({ blooms: s.score.blooms, stunned: s.soot.some(x => x.kind === 'sump' && x.stun > 0) }); })()`));
check('soot bloom triggers', bloom.blooms >= 1, JSON.stringify(bloom));

// 4) soot combo: graze three different soot inside the combo window
await evaluate(`(() => { const s = window.__bellfoundry; s.score.sootCombo = 0; s.score.sootComboTimer = 0; s.score.sootComboMax = 0; s.score.grazes = 0; })()`);
for (let i = 0; i < 3; i++) {
  await evaluate(`(() => { const s = window.__bellfoundry; const p = s.pendulum; const x = window.__bellfoundrySpawnSoot('skitter'); x.x = p.x + 60; x.y = p.y; x.dir = 0; x.speed = 0; })()`);
  await sleep(300);
}
const combo = JSON.parse(await evaluate(`(() => { const s = window.__bellfoundry; return JSON.stringify({ grazes: s.score.grazes, comboMax: s.score.sootComboMax, grazePts: s.score.parts.grazeSoot }); })()`));
check('soot combo builds', combo.comboMax >= 2, JSON.stringify(combo));

// 5) synergy modifiers change real model numbers
const syn = JSON.parse(await evaluate(`(() => { const m = window.__bellfoundryMods; return JSON.stringify({ base: m({}).perfectNeed, furnace: m({ feltBrake: true, hotHands: true }).perfectNeed, resonance: m({ longerChain: true, feltBrake: true }).chainWindow, gold: m({ hotHands: true, coolant: true }).ventGoldHalf }); })()`));
check('synergy STEADY FURNACE', syn.furnace === 0.75 && syn.base === 0.85, JSON.stringify(syn));
check('synergy LONG RESONANCE + WIDE GOLD', Math.abs(syn.resonance - 2.8) < 1e-9 && syn.gold === 0.12, JSON.stringify(syn));

await evaluate('window.dispatchEvent(new KeyboardEvent("keydown", { key: "r" }))');
await sleep(400);
const syn2 = JSON.parse(await evaluate(`(() => { const s = window.__bellfoundry; return JSON.stringify({ mode: s.mode, score: s.score.score }); })()`));
check('restart clean', syn2.mode === 'play' && syn2.score === 0, JSON.stringify(syn2));

console.log(results.join('\n'));
console.log('exceptions:', errors.length ? errors : 'none');
chrome.kill();
server.kill();
process.exit(results.some((r) => r.startsWith('FAIL')) || errors.length ? 1 : 0);
