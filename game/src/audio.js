// Synthesized bell audio (WebAudio partials, no files). M mutes.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

const NOTE_HZ = (note) => 261.63 * Math.pow(2, note / 12);

/** Ring a bell: fundamental + inharmonic partials, gain by strike quality. */
export function ringBell(note, quality) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const f = NOTE_HZ(note) * (quality === 'soft' ? 2 : 1);
  const gain = { soft: 0.08, clean: 0.22, perfect: 0.3, hard: 0.34 }[quality] || 0.2;
  const partials = [[1, 1], [2.02, 0.55], [2.94, 0.32], [4.2, 0.18], [5.43, 0.09]];
  const now = ac.currentTime;
  for (const [mult, amp] of partials) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.value = f * mult;
    g.gain.setValueAtTime(gain * amp, now);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 1.6 / mult);
    osc.connect(g).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 1.7 / mult);
  }
}

export function playCrack() {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const len = Math.floor(ac.sampleRate * 0.22);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.5, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  src.connect(g).connect(ac.destination);
  src.start(now);
}

export function playTick() {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 880;
  g.gain.setValueAtTime(0.06, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  osc.connect(g).connect(ac.destination);
  osc.start(now);
  osc.stop(now + 0.08);
}
