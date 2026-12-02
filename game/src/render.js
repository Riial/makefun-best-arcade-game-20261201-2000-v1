// Canvas rendering: foundry backdrop, crane + chain, bells with resonance
// rings and note pips, soot with intent glyphs, particles, screen shake.

import { RAIL_Y, CLAPPER_R } from './pendulum.js';
import { NOTE_NAMES } from './bells.js';
import { VENT } from './soot.js';
import { currentChord, requiredNotes } from './waves.js';
import { ventNeedle, ventZone } from './vent.js';

const COLORS = {
  brass: '#F2C14E', tealHi: '#35A99C', vermilion: '#E4572E',
  parchment: '#FFF3D6', ink: '#17211D',
};

export function makeFx() {
  return { particles: [], rings: [], floats: [], trail: [], trauma: 0, shakeOn: true, time: 0 };
}

export function burst(fx, x, y, n, color, speed = 220) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + fx.time;
    const v = speed * (0.4 + ((i * 37) % 10) / 14);
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.5, max: 0.5, color, r: 3 + (i % 3) });
  }
}

export function ring(fx, x, y, color, big = false) {
  fx.rings.push({ x, y, r: 20, max: big ? 340 : 170, life: 0.7, maxLife: 0.7, color, w: big ? 7 : 4 });
}

export function floatText(fx, x, y, main, sub = '', detail = '') {
  fx.floats.push({ x, y, main, sub, detail, life: 1.1, max: 1.1 });
}

export function addTrauma(fx, amount) {
  fx.trauma = Math.min(1, fx.trauma + amount);
}

export function stepFx(fx, dt, pendulum) {
  fx.time += dt;
  fx.trauma = Math.max(0, fx.trauma - dt * 1.4);
  for (const p of fx.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt; }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const r of fx.rings) { r.r += (r.max - r.r) * dt * 7; r.life -= dt; }
  fx.rings = fx.rings.filter((r) => r.life > 0);
  for (const f of fx.floats) { f.y -= 42 * dt; f.life -= dt; }
  fx.floats = fx.floats.filter((f) => f.life > 0);
  fx.trail.push({ x: pendulum.x, y: pendulum.y });
  if (fx.trail.length > 14) fx.trail.shift();
}

export function drawFoundry(ctx, images) {
  ctx.drawImage(images.bg, 0, 0, 1280, 720);
  // soften the middle so sprites own the frame
  const g = ctx.createRadialGradient(640, 400, 180, 640, 400, 760);
  g.addColorStop(0, 'rgba(8,12,10,0.06)');
  g.addColorStop(1, 'rgba(8,12,10,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  // vent (wisp target) bottom right — pulses gold while the needle is in zone
  ctx.save();
  ctx.fillStyle = '#2a1c12';
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(VENT.x - 34, VENT.y - 20, 68, 40, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.vermilion;
  ctx.font = '900 15px "Avenir Next","Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VENT', VENT.x, VENT.y + 5);
  ctx.restore();
}

export function drawVentPulse(ctx, state) {
  const z = ventZone(state.mods);
  const n = ventNeedle(state.vent);
  const inGold = n >= z.lo && n <= z.hi && state.heat >= 20 && state.vent.cooldown <= 0;
  if (!inGold && state.vent.flash <= 0) return;
  ctx.save();
  const a = inGold ? 0.55 + 0.3 * Math.sin(state.time * 10) : state.vent.flash * 0.6;
  ctx.strokeStyle = `rgba(242,193,78,${a})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(VENT.x - 40, VENT.y - 26, 80, 52, 10);
  ctx.stroke();
  if (inGold) {
    ctx.fillStyle = COLORS.brass;
    ctx.font = '900 16px "Avenir Next","Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VENT NOW [V]', VENT.x, VENT.y - 36);
  }
  ctx.restore();
}

export function drawCrane(ctx, p) {
  // wooden rail
  ctx.save();
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(120, RAIL_Y - 34, 1040, 16);
  ctx.fillStyle = '#54391d';
  ctx.fillRect(120, RAIL_Y - 34, 1040, 5);
  ctx.fillStyle = '#241809';
  for (let x = 150; x < 1150; x += 90) ctx.fillRect(x, RAIL_Y - 30, 6, 9);
  // trolley + pulley
  ctx.fillStyle = '#6e4a1f';
  ctx.beginPath(); ctx.roundRect(p.anchorX - 26, RAIL_Y - 40, 52, 30, 6); ctx.fill();
  ctx.fillStyle = COLORS.brass;
  ctx.beginPath(); ctx.arc(p.anchorX, RAIL_Y - 16, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5f14';
  ctx.beginPath(); ctx.arc(p.anchorX, RAIL_Y - 16, 4, 0, Math.PI * 2); ctx.fill();
  // chain links
  const dx = p.x - p.anchorX, dy = p.y - (RAIL_Y - 8);
  const len = Math.hypot(dx, dy);
  const links = Math.floor(len / 16);
  ctx.strokeStyle = '#c9a24a';
  ctx.lineWidth = 4;
  for (let i = 0; i < links; i++) {
    const t = (i + 0.5) / links;
    const lx = p.anchorX + dx * t, ly = (RAIL_Y - 8) + dy * t;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 5, 8, Math.atan2(dy, dx) + Math.PI / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawClapper(ctx, images, p, fx) {
  // motion ribbon
  if (fx.trail.length > 2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242,193,78,0.35)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx.trail[0].x, fx.trail[0].y);
    for (const t of fx.trail) ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.restore();
  }
  const img = images.clapper;
  const w = 110, h = 110 * (img.height / img.width);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.theta * 0.85);
  if (p.pumpFlash > 0) {
    ctx.shadowColor = COLORS.brass;
    ctx.shadowBlur = 26 * p.pumpFlash;
  }
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  // collision halo (subtle, teaches the hit radius)
  ctx.save();
  ctx.strokeStyle = 'rgba(255,243,214,0.20)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, CLAPPER_R, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** Chord strip, top-center under the score: the three chord tones, sounded
 *  ones checked, the required next tone in brass. Always visible — per-bell
 *  pips would hide behind the side panels. */
export function drawChordStrip(ctx, state) {
  const chord = currentChord(state);
  const required = requiredNotes(state);
  const target = state.targetBellRef;
  const y = 156;
  const w = chord.notes.length * 40;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,16,13,0.72)';
  ctx.beginPath(); ctx.roundRect(640 - w / 2 - 86, y - 22, w + 172, 44, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COLORS.brass;
  ctx.font = '900 16px "Avenir Next","Segoe UI",sans-serif';
  ctx.fillText(`CHORD ${chord.roman}`, 640 - w / 2 - 44, y + 6);
  for (let i = 0; i < chord.notes.length; i++) {
    const x = 640 - w / 2 + i * 40 + 20;
    const done = state.chordHits[i];
    const current = !done && required.includes(chord.notes[i]);
    ctx.beginPath();
    ctx.arc(x, y, current ? 16 : 13, 0, Math.PI * 2);
    ctx.fillStyle = done ? COLORS.tealHi : current ? COLORS.brass : 'rgba(255,243,214,0.30)';
    ctx.fill();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.font = `900 ${current ? 15 : 13}px "Avenir Next","Segoe UI",sans-serif`;
    ctx.fillText(done ? '✓' : NOTE_NAMES[chord.notes[i]], x, y + 5.5);
  }
  const strict = chord.strict || state.chordLoop > 0;
  ctx.fillStyle = strict ? COLORS.vermilion : COLORS.parchment;
  ctx.font = '900 16px "Avenir Next","Segoe UI",sans-serif';
  ctx.fillText(strict ? 'STRICT' : 'FREE', 640 + w / 2 + 44, y + 6);
  if (target && target.mothCover > 0) {
    ctx.fillStyle = 'rgba(36,26,32,0.88)';
    ctx.beginPath(); ctx.roundRect(640 - w / 2 - 8, y - 18, w + 16, 36, 10); ctx.fill();
    ctx.fillStyle = COLORS.parchment;
    ctx.font = '900 14px "Avenir Next","Segoe UI",sans-serif';
    ctx.fillText('MUFFLED', 640, y + 5);
  }
  ctx.restore();
}

function drawStrikeMarker(ctx, bell, state) {
  if (bell.mothCover > 0) return;
  const chord = currentChord(state);
  const strict = chord.strict || state.chordLoop > 0;
  ctx.save();
  ctx.fillStyle = COLORS.brass;
  ctx.font = '900 16px "Avenir Next","Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(strict ? '▼ STRIKE NEXT' : '▼ STRIKE', bell.x, bell.y - bell.r - 24);
  ctx.restore();
}

export function drawBell(ctx, images, bell, state, isTargetBell) {
  const img = bell.tier === 'mother' ? images.bellmother : images.bell;
  const w = bell.draw;
  const h = w * (img.height / img.width);
  const squash = 1 + bell.squash * 0.08;
  ctx.save();
  ctx.translate(bell.x, bell.y + Math.sin(state.time * 1.3 + bell.wobble) * 3);
  ctx.scale(squash, 2 - squash);
  if (bell.flash > 0) { ctx.shadowColor = COLORS.brass; ctx.shadowBlur = 30 * bell.flash; }
  if (bell.cast) ctx.globalAlpha = 0.92;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();

  // resonance arc meter
  const res = bell.tier === 'mother' ? bell.plateRes : bell.resonance;
  ctx.save();
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(255,243,214,0.22)';
  ctx.beginPath(); ctx.arc(bell.x, bell.y, bell.r + 14, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = bell.cast ? COLORS.tealHi : COLORS.brass;
  ctx.beginPath();
  ctx.arc(bell.x, bell.y, bell.r + 14, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * (res / 100));
  ctx.stroke();
  ctx.restore();

  if (bell.tier === 'mother') {
    // plate pips
    ctx.save();
    ctx.textAlign = 'center';
    for (let i = 0; i < bell.plates; i++) {
      const x = bell.x - 66 + i * 44;
      ctx.beginPath(); ctx.arc(x, bell.y + bell.r + 28, 11, 0, Math.PI * 2);
      ctx.fillStyle = i < bell.platesBroken ? COLORS.vermilion : COLORS.brass;
      ctx.fill(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = COLORS.parchment;
    ctx.font = '900 16px "Avenir Next","Segoe UI",sans-serif';
    ctx.fillText(`PLATES ${bell.platesBroken}/${bell.plates}`, bell.x, bell.y + bell.r + 54);
    ctx.restore();
  } else if (bell.cast) {
    ctx.save();
    ctx.fillStyle = COLORS.tealHi;
    ctx.font = '900 20px "Avenir Next","Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ CAST', bell.x, bell.y + bell.r + 30);
    ctx.restore();
  }

  // crack glow on the struck bell at high heat
  if (state.crackStage > 0 && state.lastStruck === bell) {
    ctx.save();
    ctx.strokeStyle = `rgba(228,87,46,${0.5 + 0.3 * Math.sin(state.time * 6)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bell.x - 20, bell.y - bell.r * 0.6);
    ctx.lineTo(bell.x - 6, bell.y - bell.r * 0.2);
    ctx.lineTo(bell.x - 18, bell.y + bell.r * 0.25);
    ctx.lineTo(bell.x - 2, bell.y + bell.r * 0.6);
    ctx.stroke();
    ctx.restore();
  }

  // the bell's tuned note — bells are chord tones, and retune per chord
  ctx.save();
  ctx.fillStyle = COLORS.brass;
  ctx.font = '900 16px "Avenir Next","Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  const noteY = bell.y + bell.r + (bell.tier === 'mother' ? 76 : bell.cast ? 54 : 32);
  ctx.fillText(NOTE_NAMES[bell.note], bell.x, noteY);
  ctx.restore();

  if (isTargetBell) drawStrikeMarker(ctx, bell, state);
}

function drawIntent(ctx, s) {
  ctx.save();
  ctx.fillStyle = COLORS.brass;
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 3;
  const y = s.y - s.r - 14;
  if (s.kind === 'sump') { // magnet
    ctx.beginPath(); ctx.arc(s.x, y, 8, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x - 8, y); ctx.lineTo(s.x - 8, y + 8); ctx.moveTo(s.x + 8, y); ctx.lineTo(s.x + 8, y + 8); ctx.stroke();
  } else if (s.kind === 'skitter') { // dashed path
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(s.x - 60 * s.dir, s.y); ctx.lineTo(s.x + 90 * s.dir, s.y); ctx.stroke();
    ctx.setLineDash([]);
  } else if (s.kind === 'moth') { // wing cover
    ctx.beginPath(); ctx.ellipse(s.x - 10, y, 12, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s.x + 10, y, 12, 6, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === 'wisp') { // arrow to vent
    const a = Math.atan2(VENT.y - s.y, VENT.x - s.x);
    ctx.beginPath();
    ctx.moveTo(s.x + Math.cos(a) * 30, s.y + Math.sin(a) * 30);
    ctx.lineTo(s.x + Math.cos(a + 2.6) * 14, s.y + Math.sin(a + 2.6) * 14);
    ctx.lineTo(s.x + Math.cos(a - 2.6) * 14, s.y + Math.sin(a - 2.6) * 14);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawSoot(ctx, images, s, time) {
  const img = images[s.kind];
  const w = s.r * 2.6;
  const h = w * (img.height / img.width);
  ctx.save();
  ctx.translate(s.x, s.y + Math.sin(time * 3 + s.t * 2) * 3);
  if (s.kind === 'skitter' && s.dir < 0) ctx.scale(-1, 1);
  if (s.hitFlash > 0) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 18 * s.hitFlash; }
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  drawIntent(ctx, s);
}

export function drawPickup(ctx, images, pk, time) {
  const img = images.bellows;
  const w = 74, h = w * (img.height / img.width);
  ctx.save();
  ctx.translate(pk.x, pk.y + Math.sin(time * 2.4) * 4);
  ctx.shadowColor = COLORS.tealHi; ctx.shadowBlur = 16;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.fillStyle = COLORS.tealHi;
  ctx.font = '900 14px "Avenir Next","Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COOL −25', 0, h / 2 + 16);
  ctx.restore();
}

export function drawFx(ctx, fx) {
  ctx.save();
  for (const r of fx.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.9;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.w;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of fx.floats) {
    ctx.globalAlpha = Math.min(1, f.life / 0.4);
    ctx.font = '900 34px "Avenir Next","Segoe UI",sans-serif';
    ctx.fillStyle = COLORS.parchment;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 5;
    const label = f.sub ? `${f.main} ${f.sub}` : f.main;
    ctx.strokeText(label, f.x, f.y);
    ctx.fillText(label, f.x, f.y);
    if (f.detail) { // transparent score arithmetic under the points
      ctx.font = '900 16px "Avenir Next","Segoe UI",sans-serif';
      ctx.fillStyle = COLORS.brass;
      ctx.lineWidth = 4;
      ctx.strokeText(f.detail, f.x, f.y + 22);
      ctx.fillText(f.detail, f.x, f.y + 22);
    }
  }
  ctx.restore();
}

/** Full frame render with trauma shake applied as a camera offset. */
export function renderFrame(ctx, images, state, fx) {
  ctx.clearRect(0, 0, 1280, 720);
  ctx.save();
  if (fx.shakeOn && fx.trauma > 0) {
    const sh = fx.trauma * fx.trauma;
    const t = fx.time * 30;
    ctx.translate(14 * sh * Math.sin(t * 1.7), 10 * sh * Math.sin(t * 2.3));
    ctx.rotate(0.008 * sh * Math.sin(t * 1.1));
  }
  drawFoundry(ctx, images);
  drawVentPulse(ctx, state);
  drawChordStrip(ctx, state);
  drawCrane(ctx, state.pendulum);
  for (const b of state.bells) drawBell(ctx, images, b, state, b === state.targetBellRef);
  for (const s of state.soot) if (s.alive) drawSoot(ctx, images, s, state.time);
  if (state.pickup) drawPickup(ctx, images, state.pickup, state.time);
  drawClapper(ctx, images, state.pendulum, fx);
  drawFx(ctx, fx);
  ctx.restore();
}
