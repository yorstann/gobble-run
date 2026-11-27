// Gobble Run — the hand-in program (Node 22, standard library only).
//
// The game lives in game/ as plain static files: game/index.html plus its ES
// modules, drawn entirely on canvas, with synthesized WebAudio and no network
// request anywhere. This program copies game/ and screenshots/ beside it into
// the output directory and writes dossier.json there with the vendored
// make.fun library, so the judge can read exactly what was handed in.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts the output directory: never remove the directory itself,
// only clear what is inside it (deleting the mount throws EBUSY and fails
// the whole run).
mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) {
  rmSync(join(out, name), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Pre-flight: refuse to hand in a broken entry rather than letting the
// scorer refuse it — the entrypoint and every screenshot must exist, and
// each screenshot must fit the scorer's 256 KiB cap.
const entrypoint = join(here, 'game', 'index.html');
if (!existsSync(entrypoint)) throw new Error(`missing entrypoint: ${entrypoint}`);
const shotDir = join(here, 'screenshots');
if (existsSync(shotDir)) {
  const shots = readdirSync(shotDir).filter((n) => /\.(png|jpe?g)$/i.test(n)).sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`expected 3 or 4 screenshots, found ${shots.length}`);
  }
  for (const name of shots) {
    const file = join(shotDir, name);
    const size = statSync(file).size;
    if (size > 262144) throw new Error(`screenshot over 256 KiB: ${name} (${size} bytes)`);
  }
  console.log(`gobble-run: ${shots.length} screenshots checked`);
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the rest refuse an entry the scorer would refuse — more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files in all, or a path under game/ over 1000 bytes.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`gobble-run: wrote ${out}/dossier.json`);
