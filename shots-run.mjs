// Screenshot runner via CDP: serves game/, waits for window.__shotReady,
// captures each staged scene at exactly 1280x720. Usage: node shots-run.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const chromePath = join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const shots = [
  ['1-bellmother-phase3.png', 'cover'],
  ['2-harmonic-chain.png', 'harmonic'],
  ['3-tool-draft.png', 'draft'],
  ['4-game-over.png', 'over'],
];
mkdirSync(join(here, 'screenshots'), { recursive: true });

const server = spawn('node', ['serve.ts'], { cwd: here, stdio: 'ignore' });
const chrome = spawn(chromePath, ['--headless', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9334', '--window-size=1280,720', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1600));
const list = await (await fetch('http://localhost:9334/json/list')).json();
const ws = new WebSocket(list[0].webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const i = ++id;
  pending.set(i, resolve);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

try {
  for (const [file, name] of shots) {
    await send('Page.navigate', { url: `http://localhost:8080/?shot=${name}&seed=7` });
    let ready = false;
    for (let i = 0; i < 80 && !ready; i++) {
      await new Promise((r) => setTimeout(r, 250));
      ready = (await evaluate('window.__shotReady === true')) === true;
    }
    if (!ready) throw new Error(`shot ${name} never became ready`);
    await new Promise((r) => setTimeout(r, 350)); // let the staged frame paint
    const shotRes = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(join(here, 'screenshots', file), Buffer.from(shotRes.result.data, 'base64'));
    console.log(file, 'ok');
  }
} finally {
  chrome.kill();
  server.kill();
}
