// BELLFOUNDRY hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into /output and writes
// /output/dossier.json with the kit's buildDossier, so the judge reads the
// screenshots plus the source outline. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game model (see game/src/): a pendulum clapper strikes bells tuned to
// a called chord progression (key per casting, free/strict order, perfect
// third/fifth/octave harmony bonuses, bells retune per chord); a vent
// timing gauge (gold = heat dump + chain freeze, miss = chain lost); soot
// chain reactions (graze combo, wisp+sump bloom); draftable tool upgrades
// with tags and synergies; tiered bronze/silver/gold casting orders; and a
// transparent score model whose every strike prints base × quality × chain
// + harmony, with a full breakdown on the game-over card.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: text_max_bytes shapes the dossier bytes; the rest refuse
// an entry the scorer would refuse (screenshot count/size, game file count,
// total bytes, path length).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  console.error(screenshotReport(join(out, 'screenshots')));
  process.exitCode = 1;
}

// On refusal, name each screenshot with its size so an over-cap shot is
// obvious in the local run (the grader keeps its own output from us).
import { readdirSync, statSync } from 'node:fs';

function screenshotReport(dir: string): string {
  try {
    const lines = readdirSync(dir)
      .sort()
      .map((name) => `  ${name}: ${statSync(join(dir, name)).size} bytes (cap ${caps.screenshots.max_bytes})`);
    return ['screenshots handed in:', ...lines].join('\n');
  } catch {
    return 'screenshots/: unreadable';
  }
}
