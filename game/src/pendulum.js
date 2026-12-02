// Pendulum clapper physics: a bronze weight on a chain, hung from a crane
// anchor the player slides along the top rail. Pump with the swing to build
// speed; brake to shorten the chain and shed energy.

export const RAIL_Y = 128;
export const ANCHOR_MIN = 170;
export const ANCHOR_MAX = 1110;
export const CLAPPER_R = 26;

export function makePendulum() {
  return {
    anchorX: 640, anchorV: 0,
    theta: -0.55, omega: 0,
    length: 260, baseLength: 260,
    x: 640, y: RAIL_Y + 260, vx: 0, vy: 0,
    braking: false, pumpFlash: 0,
  };
}

/** Advance the pendulum one fixed step. `wind` is a small lateral force. */
export function stepPendulum(p, dt, wind = 0) {
  const g = 1500;
  const damping = p.braking ? 0.85 : 0.12;
  const targetLen = p.braking ? p.baseLength - 35 : p.baseLength;
  p.length += (targetLen - p.length) * Math.min(1, dt * 6);
  const alpha = -(g / p.length) * Math.sin(p.theta) - damping * p.omega
    - (p.anchorV / p.length) * Math.cos(p.theta) * 0.35 + wind / p.length;
  p.omega += alpha * dt;
  p.theta += p.omega * dt;
  p.x = p.anchorX + Math.sin(p.theta) * p.length;
  p.y = RAIL_Y + Math.cos(p.theta) * p.length;
  p.vx = p.anchorV + Math.cos(p.theta) * p.omega * p.length;
  p.vy = -Math.sin(p.theta) * p.omega * p.length;
  p.pumpFlash = Math.max(0, p.pumpFlash - dt * 4);
}

/** Speed of the clapper head in px/s — what a bell feels on contact. */
export function impactSpeed(p) {
  return Math.hypot(p.vx, p.vy);
}

/** Pump: impulse along the current swing phase (against it, a brake). */
export function applyPump(p) {
  const dir = Math.sign(p.omega) || Math.sign(p.theta) || 1;
  p.omega += dir * 0.55;
  p.pumpFlash = 1;
}

export function applyBrake(p, on) {
  p.braking = on;
}

/** Move the crane anchor toward a target x (mouse) or by a velocity (keys). */
export function moveAnchor(p, targetX, dt) {
  const maxV = 620;
  const dx = targetX - p.anchorX;
  const v = Math.max(-maxV, Math.min(maxV, dx * 10));
  p.anchorV = v;
  p.anchorX = Math.max(ANCHOR_MIN, Math.min(ANCHOR_MAX, p.anchorX + v * dt));
}

/** 0..1 — how close the clapper is to the fastest part of its arc (the bottom). */
export function phaseQuality(p) {
  return Math.max(0, Math.cos(p.theta));
}
