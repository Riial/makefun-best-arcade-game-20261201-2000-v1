# BELLFOUNDRY: 12 Castings, 4 Soot Kinds, One Bellmother

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Riial/makefun-best-arcade-game-20261201-2000-v1/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Riial/makefun-best-arcade-game-20261201-2000-v1/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

Swing the bronze clapper. Sound the called chord. Build the chain —
and never let the heat crack the bell.

A pendulum-physics arcade game with a layered model:

- **Chord progressions:** every casting has a key (C, F, G, D…) and a
  progression (I–V–vi–IV). Strike the chord tones — free order early,
  strict root→third→fifth later. Perfect thirds, fifths and octaves pay
  harmony bonuses; completing a chord retunes the bells to the next chord.
- **Vent timing:** a needle sweeps the vent gauge. Vent in the gold zone
  to dump heat and freeze the chain timer; miss and the chain dies.
- **Soot chain reactions:** consecutive grazes build a SOOT COMBO; a Cinder
  Wisp drifting into a Sump blooms, stunning it and draining resonance.
- **Tool synergies:** drafted tools carry tags (HEAT/CHAIN/HARMONY/GUARD);
  synergy pairs change real numbers — perfect window, chain window, gold
  zone width, graze radius, crack reset.
- **Tiered casting orders:** bronze (cast all bells), silver (2 chords),
  gold (rotating feat) — each pays out on the clear.
- **Transparent scoring:** every strike prints its arithmetic
  (base × quality × chain + harmony), and game over shows the full
  breakdown by category.

Manage heat and the mould timer across 12 castings, fend off four kinds of
soot, and break the Bellmother's four plates.

**Controls:** mouse / A·D crane · click / SPACE pump · SHIFT brake · V vent in gold · R restart · P pause · M mute.

Play locally: `node serve.ts`, then open http://localhost:8080.
Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
