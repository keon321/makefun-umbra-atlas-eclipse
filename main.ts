import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const source = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

for (const directory of ['game', 'screenshots']) {
  const offset = relative(join(source, directory), output);
  const outside = offset === '..' || offset.startsWith('..' + sep) || isAbsolute(offset);
  if (relative(source, output) === '' || !outside) {
    throw new Error('Choose a separate output directory.');
  }
}

const shots = readdirSync(join(source, 'screenshots')).filter(name => !name.startsWith('.'));
if (shots.length < 3 || shots.length > 4) throw new Error('Capture three or four real flight screenshots.');

function copyTree(from: string, into: string) {
  mkdirSync(into, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const input = join(from, entry.name);
    const destination = join(into, entry.name);
    if (entry.isDirectory()) copyTree(input, destination);
    else if (entry.isFile()) copyFileSync(input, destination);
    else throw new Error('Entry files must be regular files: ' + input);
  }
}

copyTree(join(source, 'game'), join(output, 'game'));
copyTree(join(source, 'screenshots'), join(output, 'screenshots'));
writeFileSync(join(output, 'dossier.json'), buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));
