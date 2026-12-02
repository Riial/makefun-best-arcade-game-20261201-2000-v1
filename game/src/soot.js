// The four soot kinds. Each has a silhouette, a behaviour and a stated
// intent: Sump dampens resonance, Skitter steals chain time, Muffle Moth
// hides target notes, Cinder Wisp heats the vent.

export const SOOT_KINDS = ['sump', 'skitter', 'moth', 'wisp'];
export const VENT = { x: 1150, y: 640 };

export function makeSoot(kind, rng) {
  const base = { kind, alive: true, grazed: false, hitFlash: 0, t: rng() * 10, stun: 0, bloomCd: 0 };
  if (kind === 'sump') return { ...base, x: rng() < 0.5 ? 60 : 1220, y: 600, r: 30, speed: 42, attached: null };
  if (kind === 'skitter') return { ...base, x: rng() < 0.5 ? 40 : 1240, y: 300 + rng() * 160, r: 24, speed: 210, dir: rng() < 0.5 ? 1 : -1, stealCd: 0 };
  if (kind === 'moth') return { ...base, x: 640, y: 180, r: 26, speed: 120, perch: null, perchT: 0 };
  return { ...base, x: 120 + rng() * 200, y: 620, r: 22, speed: 95 }; // wisp
}

export function spawnSoot(list, kind, rng) {
  const s = makeSoot(kind, rng);
  list.push(s);
  return s;
}

function moveToward(s, tx, ty, speed, dt) {
  const dx = tx - s.x, dy = ty - s.y;
  const d = Math.hypot(dx, dy) || 1;
  s.x += (dx / d) * speed * dt;
  s.y += (dy / d) * speed * dt;
  return d;
}

/** Sump: crawls to the nearest uncast bell and sticks, doubling its decay. */
export function updateSump(s, bells, dt) {
  if (s.stun > 0) { s.stun -= dt; s.attached = null; return 1; } // bloom-stunned: lets go
  if (s.attached && !s.attached.cast) {
    s.x = s.attached.x + s.attached.r * 0.55;
    s.y = s.attached.y + s.attached.r * 0.45;
    return 2; // damp factor for the attached bell
  }
  s.attached = null;
  let best = null, bd = Infinity;
  for (const b of bells) {
    if (b.cast) continue;
    const d = Math.hypot(b.x - s.x, b.y - s.y);
    if (d < bd) { bd = d; best = b; }
  }
  if (best) {
    moveToward(s, best.x + best.r * 0.55, best.y + best.r * 0.45, s.speed, dt);
    if (bd < best.r + s.r) s.attached = best;
  }
  return 1;
}

/** Skitter: darts horizontally through the clapper's arc. */
export function updateSkitter(s, dt) {
  s.stealCd = Math.max(0, s.stealCd - dt);
  s.x += s.dir * s.speed * dt;
  s.y += Math.sin(s.t * 9) * 26 * dt;
  if (s.x < 40) { s.x = 40; s.dir = 1; }
  if (s.x > 1240) { s.x = 1240; s.dir = -1; }
}

/** Muffle Moth: perches on the target bell and hides its note pips. */
export function updateMoth(s, targetBell, dt) {
  if (!targetBell || targetBell.cast) { s.perch = null; moveToward(s, 640, 200, s.speed, dt); return; }
  const d = moveToward(s, targetBell.x, targetBell.y - targetBell.r - 6, s.speed, dt);
  if (d < 12) {
    s.perch = targetBell;
    targetBell.mothCover = Math.max(targetBell.mothCover, 1.5);
  } else s.perch = null;
}

/** Cinder Wisp: drifts to the vent; arrival adds +12 heat. Returns true on arrival. */
export function updateWisp(s, dt) {
  const d = moveToward(s, VENT.x, VENT.y, s.speed, dt);
  s.y += Math.sin(s.t * 7) * 18 * dt;
  return d < 26;
}

export function updateSoot(list, bells, targetBell, dt) {
  let ventHits = 0;
  for (const s of list) {
    if (!s.alive) continue;
    s.t += dt;
    s.hitFlash = Math.max(0, s.hitFlash - dt * 4);
    if (s.kind === 'sump') updateSump(s, bells, dt);
    else if (s.kind === 'skitter') updateSkitter(s, dt);
    else if (s.kind === 'moth') updateMoth(s, targetBell, dt);
    else if (s.kind === 'wisp' && updateWisp(s, dt)) { s.alive = false; ventHits += 1; }
  }
  return ventHits;
}

/** Damp factor: attached Sumps ×2, a perched Moth ×1.5 — both = FULL MUFFLE ×3. */
export function dampFactorFor(bell, list) {
  let f = 1;
  for (const s of list) {
    if (!s.alive) continue;
    if (s.kind === 'sump' && s.attached === bell) f *= 2;
    if (s.kind === 'moth' && s.perch === bell) f *= 1.5;
  }
  return f;
}

export const BLOOM_RADIUS = 170;
export const BLOOM_RESONANCE_LOSS = 18;

/**
 * Soot chain reaction: a Cinder Wisp drifting into a Sump blooms — the wisp
 * is consumed, the Sump is stunned loose, and every bell inside the radius
 * loses resonance. Down the wisp before it reaches a Sump. Returns blooms.
 */
export function sootBloomCheck(list, bells, dt) {
  const blooms = [];
  for (const w of list) {
    if (!w.alive || w.kind !== 'wisp') continue;
    w.bloomCd = Math.max(0, w.bloomCd - dt);
    if (w.bloomCd > 0) continue;
    for (const s of list) {
      if (!s.alive || s.kind !== 'sump') continue;
      if (Math.hypot(w.x - s.x, w.y - s.y) < 90) {
        w.alive = false;
        s.stun = 2;
        s.attached = null;
        s.bloomCd = 3;
        let hit = 0;
        for (const b of bells) {
          if (Math.hypot(b.x - w.x, b.y - w.y) < BLOOM_RADIUS + b.r) {
            b.resonance = Math.max(0, b.resonance - BLOOM_RESONANCE_LOSS);
            b.plateRes = Math.max(0, b.plateRes - BLOOM_RESONANCE_LOSS);
            hit += 1;
          }
        }
        blooms.push({ x: w.x, y: w.y, bellsHit: hit });
        break;
      }
    }
  }
  return blooms;
}

export function sootCounts(list) {
  const c = { sump: 0, skitter: 0, moth: 0, wisp: 0, total: 0 };
  for (const s of list) if (s.alive) { c[s.kind] += 1; c.total += 1; }
  return c;
}
