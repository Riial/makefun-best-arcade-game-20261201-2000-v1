// Bells: resonance that decays, harmonic intervals, casting. A bell is cast
// when its resonance reaches 100; the Bellmother instead sheds plates.

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const BELL_TIERS = {
  small: { r: 54, base: 100, tau: 6, draw: 118 },
  medium: { r: 70, base: 180, tau: 9, draw: 150 },
  large: { r: 92, base: 300, tau: 13, draw: 196 },
  mother: { r: 150, base: 800, tau: 20, draw: 330 },
};

export function makeBell(tier, x, y, note, rng) {
  const t = BELL_TIERS[tier];
  return {
    tier, x, y, note, r: t.r, base: t.base, tau: t.tau, draw: t.draw,
    resonance: 0, cast: false, squash: 0, flash: 0, wobble: rng() * 6.28,
    plates: tier === 'mother' ? 4 : 0, platesBroken: 0, plateRes: 0,
    lastHitAt: -9, mothCover: 0,
  };
}

/** Interval class between two pitch classes: unison, third, fifth, octave. */
export function harmonicInterval(fromNote, toNote) {
  const d = ((toNote - fromNote) % 12 + 12) % 12;
  if (d === 0) return 'unison';
  if (d === 3 || d === 4) return 'third';
  if (d === 7) return 'fifth';
  return null; // anything else is dissonance and breaks the chain
}

/** Harmony points an interval pays on top of the strike value. */
export const INTERVAL_BONUS = { unison: 150, third: 300, fifth: 450, octave: 600 };

export function intervalBonus(interval, quality) {
  if (!interval) return 0;
  const base = INTERVAL_BONUS[interval] || 0;
  return quality === 'perfect' ? base * 2 : base;
}

export function decayResonance(bell, dt, dampFactor = 1) {
  if (bell.cast) return;
  const k = Math.exp(-dt / (bell.tau / dampFactor));
  bell.resonance *= k;
  bell.plateRes *= k;
  bell.squash = Math.max(0, bell.squash - dt * 5);
  bell.flash = Math.max(0, bell.flash - dt * 3.5);
  bell.mothCover = Math.max(0, bell.mothCover - dt);
}

/**
 * Register a clapper strike. Returns {quality, resGain, cast, plateBroken}.
 * quality: 'soft' | 'clean' | 'perfect' | 'hard'.
 */
export function strikeBell(bell, speed, phase, isTarget, tools) {
  let quality = 'clean';
  if (speed < 260) quality = 'soft';
  else if (speed > 620) quality = 'hard';
  else if (phase >= 0.85 && isTarget) quality = 'perfect';
  const gains = { soft: 8, clean: 22, perfect: 30, hard: 26 };
  // A cast bell still sings for the chord model, but gains no resonance.
  let resGain = bell.cast ? 0 : gains[quality];
  if (tools.wideBell) resGain *= 1.0;
  let cast = false;
  let plateBroken = false;
  if (bell.tier === 'mother') {
    bell.plateRes += resGain;
    if (bell.plateRes >= 100 && bell.platesBroken < bell.plates) {
      bell.platesBroken += 1;
      bell.plateRes = 0;
      plateBroken = true;
      if (bell.platesBroken >= bell.plates) { bell.cast = true; cast = true; }
    }
  } else {
    bell.resonance = Math.min(100, bell.resonance + resGain);
    if (bell.resonance >= 100 && !bell.cast) { bell.cast = true; cast = true; }
  }
  bell.squash = 1;
  bell.flash = 1;
  return { quality, resGain, cast, plateBroken };
}

/** Bellmother phase 1..3 from plates broken (cover: 3 plates -> phase 3/3). */
export function motherPhase(bell) {
  if (!bell || bell.tier !== 'mother') return 0;
  if (bell.platesBroken >= 3) return 3;
  if (bell.platesBroken >= 2) return 2;
  return 1;
}
