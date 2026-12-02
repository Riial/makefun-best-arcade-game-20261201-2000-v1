// Input: mouse crane + click pump, A/D + Space pump, Shift brake,
// V vent (timing), R restart, P pause, M mute, S shake toggle, 1-3 draft picks.

export function makeInput() {
  return {
    mouseX: 640, mouseSeen: false, keyDir: 0,
    pumpQueued: false, ventQueued: false, brake: false,
    onRestart: null, onPause: null, onMute: null, onShake: null, onPick: null, onStart: null,
  };
}

function frameX(input, ev) {
  const frame = document.getElementById('frame');
  const rect = frame.getBoundingClientRect();
  return ((ev.clientX - rect.left) / rect.width) * 1280;
}

export function bindCraneInput(input, canvas) {
  canvas.addEventListener('mousemove', (ev) => {
    input.mouseX = frameX(input, ev);
    input.mouseSeen = true;
  });
  canvas.addEventListener('mousedown', (ev) => {
    input.mouseX = frameX(input, ev);
    input.mouseSeen = true;
    input.pumpQueued = true;
    if (input.onStart) input.onStart();
  });
  canvas.addEventListener('touchstart', (ev) => {
    const t = ev.touches[0];
    if (t) { input.mouseX = frameX(input, t); input.mouseSeen = true; input.pumpQueued = true; }
    ev.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (ev) => {
    const t = ev.touches[0];
    if (t) { input.mouseX = frameX(input, t); input.mouseSeen = true; }
    ev.preventDefault();
  }, { passive: false });
}

export function bindKeyboard(input) {
  const down = new Set();
  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (k === ' ' || k === 'spacebar') { input.pumpQueued = true; if (input.onStart) input.onStart(); ev.preventDefault(); }
    if (k === 'v') input.ventQueued = true;
    if (k === 'shift') input.brake = true;
    if (k === 'r' && input.onRestart) input.onRestart();
    if (k === 'p' && input.onPause) input.onPause();
    if (k === 'm' && input.onMute) input.onMute();
    if (k === 's' && input.onShake) input.onShake();
    if ((k === '1' || k === '2' || k === '3') && input.onPick) input.onPick(Number(k) - 1);
    if (k === 'enter' && input.onStart) input.onStart();
    down.add(k);
    input.keyDir = (down.has('d') || down.has('arrowright') ? 1 : 0) - (down.has('a') || down.has('arrowleft') ? 1 : 0);
  });
  window.addEventListener('keyup', (ev) => {
    const k = ev.key.toLowerCase();
    if (k === 'shift') input.brake = false;
    down.delete(k);
    input.keyDir = (down.has('d') || down.has('arrowright') ? 1 : 0) - (down.has('a') || down.has('arrowleft') ? 1 : 0);
  });
}
