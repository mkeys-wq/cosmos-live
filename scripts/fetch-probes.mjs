#!/usr/bin/env node
// Onde estão as sondas — distância REAL à Terra e velocidade radial, via NASA/JPL Horizons.
// https://ssd-api.jpl.nasa.gov/doc/horizons.html  (sem chave)
// QUANTITIES=20 → delta (distância observador–alvo, UA) e deldot (velocidade radial, km/s).
import { runFeed, http } from './lib/feed.mjs';

const AU_KM = 149597870.7, C_KMS = 299792.458;
const SONDAS = [
  { id: '-31', key: 'voyager1', name: 'Voyager 1', agency: 'NASA', launched: '1977-09-05' },
  { id: '-32', key: 'voyager2', name: 'Voyager 2', agency: 'NASA', launched: '1977-08-20' },
  { id: '-98', key: 'newhorizons', name: 'New Horizons', agency: 'NASA', launched: '2006-01-19' },
  { id: '-61', key: 'juno', name: 'Juno', agency: 'NASA', launched: '2011-08-05' },
  { id: '-159', key: 'europaclipper', name: 'Europa Clipper', agency: 'NASA', launched: '2024-10-14' },
  { id: '-28', key: 'juice', name: 'JUICE', agency: 'ESA', launched: '2023-04-14' },
  { id: '-255', key: 'psyche', name: 'Psyche', agency: 'NASA', launched: '2023-10-13' },
  { id: '-49', key: 'lucy', name: 'Lucy', agency: 'NASA', launched: '2021-10-16' },
  { id: '-121', key: 'bepicolombo', name: 'BepiColombo', agency: 'ESA · JAXA', launched: '2018-10-20' },
  { id: '-96', key: 'parker', name: 'Parker Solar Probe', agency: 'NASA', launched: '2018-08-12' },
  { id: '-170', key: 'jwst', name: 'James Webb', agency: 'NASA · ESA · CSA', launched: '2021-12-25' },
];

async function horizons(id) {
  const now = new Date();
  const start = now.toISOString().slice(0, 16).replace('T', ' ');
  const stop = new Date(now.getTime() + 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  const q = new URLSearchParams({
    format: 'json', COMMAND: `'${id}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'OBSERVER'",
    CENTER: "'500@399'", START_TIME: `'${start}'`, STOP_TIME: `'${stop}'`, STEP_SIZE: "'1h'", QUANTITIES: "'20'",
  });
  const r = await http(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { timeoutMs: 30000 });
  const txt = r.result || '';
  const block = txt.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!block) throw new Error('sem efeméride');
  const line = block.trim().split('\n')[0];
  // Linha típica: " 2026-Dec-06 22:00     169.123456789  17.0123456" (pode ter marcadores * C N A entre data e números)
  const nums = (line.match(/-?\d+\.\d+(?:E[+-]\d+)?/gi) || []).map(Number);
  const [delta, deldot] = nums.slice(-2);
  if (!(delta > 0)) throw new Error('distância inválida');
  return { delta_au: delta, range_rate_kms: deldot };
}

await runFeed({
  feed: 'probes', file: 'probes.json', label: 'Distância das sondas à Terra',
  source: 'NASA/JPL · Horizons', sourceUrl: 'https://ssd.jpl.nasa.gov/horizons/', kind: 'periodico',
  count: p => p.probes.length,
  run: async () => {
    const probes = [];
    for (const s of SONDAS) {
      try {
        const h = await horizons(s.id);
        const km = h.delta_au * AU_KM;
        probes.push({ ...s, distance_au: Math.round(h.delta_au * 1e4) / 1e4, distance_km: Math.round(km), light_time_s: Math.round(km / C_KMS), range_rate_kms: h.range_rate_kms, epoch: new Date().toISOString() });
      } catch (e) { console.warn(`[probes] ${s.name}: ${e.message}`); }
      await new Promise(r => setTimeout(r, 400)); // gentileza com o servidor do JPL
    }
    if (probes.length < 3) throw new Error(`apenas ${probes.length} sondas com dados`);
    return { probes };
  },
});
