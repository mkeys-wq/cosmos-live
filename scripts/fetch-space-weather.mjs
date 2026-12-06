#!/usr/bin/env node
// Clima espacial — NOAA Space Weather Prediction Center (SWPC). Dados públicos, sem chave.
// Índice Kp (atividade geomagnética, 0–9) e escalas NOAA G (tempestades geomagnéticas),
// S (radiação solar) e R (apagões de rádio).
import { runFeed, http } from './lib/feed.mjs';

const BASE = 'https://services.swpc.noaa.gov/products';

// Os produtos SWPC existem em dois formatos (lista de listas com cabeçalho, ou lista de objetos).
function rows(json) {
  if (!Array.isArray(json) || !json.length) return [];
  if (Array.isArray(json[0])) {
    const [head, ...rest] = json;
    return rest.map(r => Object.fromEntries(head.map((h, i) => [String(h).toLowerCase(), r[i]])));
  }
  return json.map(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v])));
}
const toIso = t => { const s = String(t).trim().replace(' ', 'T'); return new Date(/Z$|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z').toISOString(); };

await runFeed({
  feed: 'space-weather', file: 'space-weather.json', label: 'Clima espacial',
  source: 'NOAA · Space Weather Prediction Center', sourceUrl: 'https://www.swpc.noaa.gov/', kind: 'periodico',
  run: async () => {
    const kpRaw = rows(await http(`${BASE}/noaa-planetary-k-index.json`));
    const kp = kpRaw
      .map(r => ({ time: toIso(r.time_tag), kp: Number(r.kp ?? r.kp_index ?? r.estimated_kp) }))
      .filter(r => !isNaN(r.kp) && !isNaN(new Date(r.time)))
      .slice(-24);
    if (!kp.length) throw new Error('Kp sem dados');

    let forecast = [];
    try {
      forecast = rows(await http(`${BASE}/noaa-planetary-k-index-forecast.json`))
        .filter(r => String(r.observed || '').toLowerCase() === 'predicted')
        .map(r => ({ time: toIso(r.time_tag), kp: Number(r.kp) }))
        .filter(r => !isNaN(r.kp))
        .slice(0, 24);
    } catch { /* previsão opcional */ }

    let scales = null;
    try {
      const s = await http(`${BASE}/noaa-scales.json`);
      const pick = o => o ? { R: Number(o.R?.Scale ?? 0), S: Number(o.S?.Scale ?? 0), G: Number(o.G?.Scale ?? 0) } : null;
      scales = { current: pick(s['0']), next24h: pick(s['1']) };
    } catch { /* escalas opcionais */ }

    return { kp, forecast, scales };
  },
});
