// main.ts — hands in "Duel Senja di Atap" (best two-player fighting game).
// Node 22, standard library only. It mirrors this repo's game/ and
// screenshots/ into the output directory and writes dossier.json with
// the kit's vendored buildDossier, so the gate can compare the dossier
// byte for byte. Run twice: both runs must write identical bytes.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error('main.ts: ' + message);
  process.exit(1);
}

// 1. Copy the static game into the output directory.
mkdirSync(outDir, { recursive: true });
const gameSrc = join(repoRoot, 'game');
if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
  fail('game/ is missing — nothing to hand in.');
}
if (!existsSync(join(gameSrc, 'index.html'))) {
  fail('game/index.html is missing — the page a browser opens.');
}
cpSync(gameSrc, join(outDir, 'game'), { recursive: true });

// 2. Copy the screenshots (the cover is the first by name).
const shotsSrc = join(repoRoot, 'screenshots');
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsSrc)) {
  cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });
}
const shots = existsSync(join(outDir, 'screenshots'))
  ? readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
  : [];
if (shots.length < 3 || shots.length > 4) {
  fail(`screenshots/ holds ${shots.length} images; the gate wants 3 or 4.`);
}

// 3. Write the dossier exactly as the kit library writes it.
let dossier: Uint8Array;
try {
  dossier = buildDossier(outDir, caps);
} catch (err) {
  if (err instanceof DossierError) fail('dossier refused: ' + err.message);
  throw err;
}
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`main.ts: wrote ${shots.length} screenshots + dossier.json (${dossier.length} bytes) to ${outDir}`);
