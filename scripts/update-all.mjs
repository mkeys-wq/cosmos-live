#!/usr/bin/env node
// Corre toda a pipeline de dados, por ordem. Cada passo é independente:
// uma fonte em baixo não impede as outras de atualizar.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const only = process.argv.slice(2);
const PASSOS = [
  'fetch-apod.mjs', 'fetch-launches.mjs', 'fetch-news.mjs', 'fetch-space-weather.mjs',
  'fetch-close-approaches.mjs', 'fetch-tle.mjs', 'fetch-probes.mjs', 'fetch-trajectories.mjs', 'fetch-clima.mjs', 'fetch-mars-photos.mjs',
  'fetch-mission-images.mjs', 'fetch-satellites.mjs', 'fetch-ipma.mjs', 'fetch-openmeteo.mjs', 'fetch-gibs.mjs',
  'fetch-exoplanets.mjs', 'fetch-small-bodies.mjs',
  'compute-sky.mjs', // por último: usa launches.json e close-approaches.json
];

let falhas = 0;
for (const p of PASSOS) {
  if (only.length && !only.some(o => p.includes(o))) continue;
  console.log(`\n▶ ${p}`);
  const r = spawnSync('node', [join(here, p)], { stdio: 'inherit', env: process.env, timeout: 180000 });
  if (r.status !== 0) { falhas++; console.warn(`✖ ${p} terminou com código ${r.status}`); }
}
console.log(`\nPipeline concluída · ${falhas} passo(s) com erro de execução (falhas de rede ficam registadas em data/status.json)`);
process.exit(0);
