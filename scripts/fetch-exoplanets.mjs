#!/usr/bin/env node
// Catálogo de exoplanetas confirmados — NASA Exoplanet Archive, tabela pscomppars (uma linha por planeta).
// https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html  (sem chave)
// Corre uma vez por dia. Uso: node scripts/fetch-exoplanets.mjs [--check]  (--check só valida, não grava)
import { runFeed, http } from './lib/feed.mjs';

const PC_LY = 3.26156;
// Planetas com página própria: escolhidos pelo interesse científico e educativo.
export const FEATURED = {
  'Proxima Cen b': 'O exoplaneta conhecido mais próximo do Sol, na zona habitável de Proxima Centauri, uma anã vermelha com erupções frequentes.',
  'TRAPPIST-1 e': 'Um dos sete planetas rochosos de TRAPPIST-1 e um dos melhores candidatos a ter água líquida. O James Webb está a estudar o sistema.',
  'TRAPPIST-1 b': 'O planeta mais interior de TRAPPIST-1. O James Webb mediu o calor emitido e não encontrou sinais de atmosfera espessa.',
  'Kepler-186 f': 'O primeiro planeta do tamanho da Terra encontrado na zona habitável de outra estrela (2014).',
  'Kepler-452 b': 'Um "primo" maior da Terra, numa órbita de 385 dias à volta de uma estrela parecida com o Sol.',
  'Kepler-22 b': 'O primeiro planeta confirmado pelo telescópio Kepler na zona habitável de uma estrela semelhante ao Sol.',
  '51 Peg b': 'O primeiro exoplaneta encontrado à volta de uma estrela como o Sol (1995), um "Júpiter quente" que valeu o Nobel da Física de 2019.',
  'HD 209458 b': 'O primeiro exoplaneta observado a transitar a estrela e o primeiro com atmosfera detetada.',
  'K2-18 b': 'Um subneptuno onde o James Webb detetou metano e dióxido de carbono. A possível deteção de outras moléculas continua muito debatida.',
  'WASP-39 b': 'O primeiro exoplaneta onde se detetou dióxido de carbono, com o James Webb, em 2022.',
  'LHS 1140 b': 'Uma super-Terra temperada a 49 anos-luz, possivelmente coberta de gelo ou de um oceano.',
  'TOI-700 d': 'Um planeta do tamanho da Terra na zona habitável de uma anã vermelha, encontrado pelo TESS.',
  'GJ 1214 b': 'Um subneptuno envolto em névoa espessa, um dos mais estudados para perceber esta classe de planetas.',
  '55 Cnc e': 'Uma super-Terra tão próxima da estrela que a superfície poderá ser de lava.',
  'HR 8799 b': 'Um de quatro planetas gigantes fotografados diretamente à volta da mesma estrela jovem.',
  'Kepler-16 b': 'Um planeta que orbita duas estrelas ao mesmo tempo, como Tatooine.',
  'Barnard b': 'Um pequeno planeta à volta da Estrela de Barnard, a segunda estrela mais próxima do Sol depois do sistema Alfa Centauri.',
};

const COLS = 'pl_name,hostname,sy_dist,pl_rade,pl_bmasse,pl_orbper,pl_eqt,discoverymethod,disc_year,disc_facility';
const url = `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${encodeURIComponent(`select ${COLS} from pscomppars`)}&format=json`;
const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const r2 = (v, d) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

async function run() {
  const rows = await http(url, { timeoutMs: 60000 });
  if (!Array.isArray(rows) || rows.length < 4000) throw new Error(`resposta inesperada (${Array.isArray(rows) ? rows.length : typeof rows} linhas)`);
  const planets = rows.map((r) => {
    const pc = num(r.sy_dist);
    return {
      name: String(r.pl_name).trim(), host: String(r.hostname).trim(),
      dist_pc: r2(pc, 3), dist_ly: pc == null ? null : r2(pc * PC_LY, 2),
      radius_e: r2(num(r.pl_rade), 3), mass_e: r2(num(r.pl_bmasse), 3), period_d: r2(num(r.pl_orbper), 4), teq_k: r2(num(r.pl_eqt), 0),
      method: r.discoverymethod, year: num(r.disc_year), facility: r.disc_facility || null,
      ...(FEATURED[String(r.pl_name).trim()] ? { featured: true, note: FEATURED[String(r.pl_name).trim()] } : {}),
    };
  }).filter((p) => p.name && p.host).sort((a, b) => (a.dist_ly ?? 1e9) - (b.dist_ly ?? 1e9));
  const missing = Object.keys(FEATURED).filter((n) => !planets.some((p) => p.name === n));
  if (missing.length) console.warn('[exoplanets] destaques não encontrados no arquivo:', missing.join(', '));
  const byMethod = {};
  planets.forEach((p) => { byMethod[p.method] = (byMethod[p.method] || 0) + 1; });
  return { total: planets.length, by_method: byMethod, planets };
}

if (process.argv.includes('--check')) {
  const p = await run();
  console.log(`[exoplanets] verificação ok: ${p.total} planetas; destaques encontrados: ${p.planets.filter((x) => x.featured).length}/${Object.keys(FEATURED).length}`);
} else {
  await runFeed({
    feed: 'exoplanets', file: 'exoplanets.json', label: 'Catálogo de exoplanetas',
    source: 'NASA Exoplanet Archive (pscomppars)', sourceUrl: 'https://exoplanetarchive.ipac.caltech.edu/', kind: 'periodico',
    count: (p) => p.total, run,
  });
}
