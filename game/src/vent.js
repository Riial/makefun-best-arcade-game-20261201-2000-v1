// The vent is a timing skill, not a free button. A needle sweeps the gauge;
// venting inside the GOLD zone dumps heat and freezes the chain timer,
// venting near it helps a little, venting far from it breaks the chain.
// Press V (or click the VENT box) when the needle crosses gold.

export const VENT_MIN_HEAT = 20;
export const VENT_COOLDOWN = 3;

export function makeVent() {
  return { phase: 0, cooldown: 0, freeze: 0, lastResult: null, flash: 0 };
}

/** Needle position 0..1: a triangle sweep, one full pass every ~1.7s. */
export function ventNeedle(vent) {
  const t = (vent.phase % 1.7) / 1.7;
  return t < 0.5 ? t * 2 : 2 - t * 2;
}

export function ventZone(mods) {
  const half = mods ? mods.ventGoldHalf : 0.08;
  return { lo: 0.5 - half, hi: 0.5 + half, nearLo: 0.5 - half - 0.14, nearHi: 0.5 + half + 0.14 };
}

export function stepVent(vent, dt) {
  vent.phase += dt;
  vent.cooldown = Math.max(0, vent.cooldown - dt);
  vent.freeze = Math.max(0, vent.freeze - dt);
  vent.flash = Math.max(0, vent.flash - dt * 2);
}

/**
 * Attempt a vent. Returns {result:'gold'|'near'|'miss'|'empty'|'cooling',
 * heatDelta, pts, freeze}. The caller applies heat/chain consequences.
 */
export function tryVent(state) {
  const vent = state.vent;
  if (vent.cooldown > 0) return { result: 'cooling', heatDelta: 0, pts: 0, freeze: 0 };
  if (state.heat < VENT_MIN_HEAT) return { result: 'empty', heatDelta: 0, pts: 0, freeze: 0 };
  vent.cooldown = VENT_COOLDOWN;
  vent.flash = 1;
  const n = ventNeedle(vent);
  const z = ventZone(state.mods);
  if (n >= z.lo && n <= z.hi) {
    vent.freeze = 2.5;
    vent.lastResult = 'gold';
    return { result: 'gold', heatDelta: -35, pts: 250, freeze: 2.5 };
  }
  if (n >= z.nearLo && n <= z.nearHi) {
    vent.lastResult = 'near';
    return { result: 'near', heatDelta: -12, pts: 50, freeze: 0 };
  }
  vent.lastResult = 'miss';
  return { result: 'miss', heatDelta: 5, pts: 0, freeze: 0 };
}
