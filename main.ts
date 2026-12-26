// STARFALL FRONTIER hand-in (Node 22+, standard library only).
// The game itself is the static site in game/. Running this file copies
// game/ and screenshots/ into the output folder and writes dossier.json
// through the vendored make.fun library.
// Local try: MAKEFUN_OUTPUT_DIR=/tmp/starfall-out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const dest = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

if (!existsSync(join(root, 'game', 'index.html'))) {
  console.error('game/index.html missing; cannot pack STARFALL FRONTIER');
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
cpSync(join(root, 'game'), join(dest, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(dest, 'screenshots'), { recursive: true });
}
try {
  const dossier = buildDossier(dest, limits);
  writeFileSync(join(dest, 'dossier.json'), JSON.stringify(dossier, null, 2));
  console.log(`STARFALL FRONTIER packed into ${dest} with dossier.json`);
} catch (err) {
  if (err instanceof DossierError) console.error(`dossier refused: ${err.message}`);
  else throw err;
  process.exit(1);
}
