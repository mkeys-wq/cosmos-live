#!/usr/bin/env node
// Elementos orbitais (TLE) da ISS, da estação chinesa Tiangong e do Hubble.
// Com estes elementos o site CALCULA a posição real em cada segundo (SGP4, satellite.js),
// sem depender de uma API externa no browser. Fonte primária: CelesTrak (dados NORAD/18 SDS).
import { runFeed, http } from './lib/feed.mjs';

const OBJETOS = [
  { id: 25544, key: 'iss', name: 'Estação Espacial Internacional', short: 'ISS' },
  { id: 48274, key: 'css', name: 'Estação Espacial Tiangong', short: 'Tiangong' },
  { id: 20580, key: 'hst', name: 'Telescópio Espacial Hubble', short: 'Hubble' },
];

function checksum(line) {
  let s = 0;
  for (const ch of line.slice(0, 68)) s += ch === '-' ? 1 : /\d/.test(ch) ? +ch : 0;
  return s % 10 === +line[68];
}
function epochIso(l1) {
  const yy = +l1.slice(18, 20), doy = +l1.slice(20, 32);
  const y = yy < 57 ? 2000 + yy : 1900 + yy;
  return new Date(Date.UTC(y, 0, 1) + (doy - 1) * 86400e3).toISOString();
}

async function tleFor(id) {
  try {
    const txt = await http(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${id}&FORMAT=TLE`, { as: 'text' });
    const lines = txt.trim().split(/\r?\n/).map(s => s.trimEnd());
    const l1 = lines.find(l => l.startsWith('1 ')), l2 = lines.find(l => l.startsWith('2 '));
    if (l1 && l2 && checksum(l1) && checksum(l2)) return { line1: l1, line2: l2, provider: 'CelesTrak' };
  } catch { /* tenta alternativa */ }
  const j = await http(`https://tle.ivanstanojevic.me/api/tle/${id}`);
  if (j.line1 && j.line2 && checksum(j.line1) && checksum(j.line2)) return { line1: j.line1, line2: j.line2, provider: 'TLE API (ivanstanojevic.me)' };
  throw new Error(`TLE inválido para ${id}`);
}

await runFeed({
  feed: 'tle', file: 'tle.json', label: 'Órbitas de estações e telescópios',
  source: 'CelesTrak (NORAD)', sourceUrl: 'https://celestrak.org/', kind: 'periodico',
  count: p => p.objects.length,
  run: async () => {
    const objects = [];
    for (const o of OBJETOS) {
      try { const t = await tleFor(o.id); objects.push({ ...o, ...t, epoch: epochIso(t.line1) }); }
      catch (e) { console.warn(`[tle] ${o.short}: ${e.message}`); }
    }
    if (!objects.find(o => o.key === 'iss')) throw new Error('sem TLE da ISS');
    return { objects };
  },
});
