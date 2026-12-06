#!/usr/bin/env node
// Asteroides e cometas que passam perto da Terra — NASA/JPL SBDB Close-Approach Data API.
// https://ssd-api.jpl.nasa.gov/doc/cad.html  (sem chave)
// Filtro: próximos ~3 anos, a menos de 0,05 UA (~19,5 distâncias lunares), H ≤ 24 (≳ 30–70 m).
import { runFeed, http } from './lib/feed.mjs';

const AU_KM = 149597870.7, LD_KM = 384400;
const MES = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
function cdToIso(cd) { // "2027-Jan-05 12:34"
  const m = cd.match(/^(\d{4})-([A-Za-z]{3})-(\d{2})\s+(\d{2}):(\d{2})/);
  return m ? new Date(Date.UTC(+m[1], MES[m[2]], +m[3], +m[4], +m[5])).toISOString() : null;
}
// Diâmetro a partir de H, para albedo entre 0,25 (pequeno) e 0,05 (grande).
function diameter(h) {
  const d = p => 1329 / Math.sqrt(p) * Math.pow(10, -h / 5) * 1000; // metros
  const lo = d(0.25), hi = d(0.05);
  const fmt = m => m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`;
  return { min_m: Math.round(lo), max_m: Math.round(hi), label: `${fmt(lo)}–${fmt(hi)}` };
}

await runFeed({
  feed: 'close-approaches', file: 'close-approaches.json', label: 'Asteroides próximos da Terra',
  source: 'NASA/JPL · Small-Body Database', sourceUrl: 'https://cneos.jpl.nasa.gov/ca/', kind: 'previsao',
  count: p => p.approaches.length,
  run: async () => {
    const url = 'https://ssd-api.jpl.nasa.gov/cad.api?date-min=now&date-max=%2B1200&dist-max=0.05&h-max=24&sort=date&body=Earth';
    const r = await http(url);
    const idx = Object.fromEntries((r.fields || []).map((f, i) => [f, i]));
    const approaches = (r.data || []).map(row => {
      const h = Number(row[idx.h]);
      const dist = Number(row[idx.dist]) * AU_KM;
      const dia = diameter(h);
      return {
        designation: String(row[idx.des]).trim(),
        date: cdToIso(row[idx.cd]),
        dist_km: Math.round(dist),
        dist_ld: Math.round(dist / LD_KM * 100) / 100,
        v_rel_kms: Number(row[idx.v_rel]),
        h, diameter_min_m: dia.min_m, diameter_max_m: dia.max_m, diameter_label: dia.label,
      };
    }).filter(a => a.date);
    if (!Array.isArray(r.data)) throw new Error('resposta CAD sem dados');
    return { criteria: 'distância < 0,05 UA, H ≤ 24, próximos ~1200 dias', approaches };
  },
});
