// Play-test via CDP: start the game, pump the swing, verify strikes land
// and the state machine advances. Usage: node playtest.mjs
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const chromePath = join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const server = spawn('node', ['serve.ts'], { cwd: new URL('.', import.meta.url).pathname, stdio: 'ignore' });
const chrome = spawn(chromePath, ['--headless', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9335', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1600));
const list = await (await fetch('http://localhost:9335/json/list')).json();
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

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: 'http://localhost:8080/?seed=11' });
await new Promise((r) => setTimeout(r, 2500));
console.log('mode before start:', await evaluate('window.__bellfoundry && window.__bellfoundry.mode'));
await evaluate('document.getElementById("startBtn").click()');
await new Promise((r) => setTimeout(r, 400));
console.log('mode after start:', await evaluate('window.__bellfoundry.mode'));
// steer the crane toward the bell and pump rhythmically for ~14 seconds
for (let i = 0; i < 28; i++) {
  await evaluate(`(() => { const s = window.__bellfoundry; const b = s.targetBellRef || s.bells[0]; const c = document.getElementById('game'); const r = c.getBoundingClientRect(); const ev = new MouseEvent('mousemove', { clientX: r.left + (b.x / 1280) * r.width, clientY: r.top + 300, bubbles: true }); c.dispatchEvent(ev); })()`);
  await evaluate('window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }))');
  await new Promise((r) => setTimeout(r, 500));
}
const report = await evaluate(`(() => { const s = window.__bellfoundry; return JSON.stringify({ mode: s.mode, score: s.score.score, strikes: s.score.strikes, clean: s.score.cleanHits, wave: s.wave, lives: s.lives, heat: Math.round(s.heat), chain: s.score.chain, casts: s.bells.filter(b => b.cast).length }); })()`);
console.log('after 14s play:', report);
await evaluate('window.dispatchEvent(new KeyboardEvent("keydown", { key: "r" }))');
await new Promise((r) => setTimeout(r, 600));
console.log('after R restart:', await evaluate('window.__bellfoundry.mode + " score=" + window.__bellfoundry.score.score'));
console.log('exceptions:', errors.length ? errors : 'none');
chrome.kill();
server.kill();
process.exit(0);
