// CDP console capture: node cdp-debug.mjs <url>
import { spawn } from 'node:child_process';

const url = process.argv[2] || 'http://localhost:8080/?shot=cover&seed=7';
const chromePath = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const chrome = spawn(chromePath, ['--headless', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9333', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const list = await (await fetch('http://localhost:9333/json/list')).json();
const ws = new WebSocket(list[0].webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.consoleAPICalled') {
    console.log('[console]', m.params.type, m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    console.log('[exception]', d.text, d.exception?.description || '');
  }
  if (m.method === 'Log.entryAdded') console.log('[log]', m.params.entry.level, m.params.entry.text);
});
send('Runtime.enable');
send('Log.enable');
send('Page.enable');
await new Promise((r) => setTimeout(r, 300));
send('Page.navigate', { url });
await new Promise((r) => setTimeout(r, 6000));
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.result?.result?.value) console.log('[eval]', m.result.result.value);
});
send('Runtime.evaluate', { expression: 'window.__dbg', returnByValue: true });
await new Promise((r) => setTimeout(r, 1000));
chrome.kill();
process.exit(0);
