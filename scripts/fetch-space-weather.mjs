#!/usr/bin/env node
// Clima espacial — NOAA Space Weather Prediction Center (SWPC). Dados públicos, sem chave.
// Índice Kp (atividade geomagnética, 0–9) e escalas NOAA G (tempestades geomagnéticas),
// S (radiação solar) e R (apagões de rádio).
import { join } from 'node:path';
import { runFeed, http, writeJson, DATA } from './lib/feed.mjs';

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

    // Vento solar (DSCOVR/ACE, últimas 24 h, médias de 30 min para ficar leve)
    let wind = null;
    try {
      // Produtos clássicos; se tiverem mudado de sítio, o serviço RTSW (Real-Time Solar Wind) da NOAA.
      const get2 = async (a, b) => { try { return rows(await http(a)); } catch { return rows(await http(b)); } };
      const since = Date.now() - 26 * 3600e3;
      const keep = (list) => list.filter(r => (r.active === undefined || r.active === true || r.active === 'true') && new Date(toIso(r.time_tag)).getTime() >= since);
      const pl = keep(await get2('https://services.swpc.noaa.gov/products/solar-wind/plasma-1-day.json', 'https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json'))
        .map(r => ({ ...r, speed: r.speed ?? r.proton_speed, density: r.density ?? r.proton_density }));
      const mg = keep(await get2('https://services.swpc.noaa.gov/products/solar-wind/mag-1-day.json', 'https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json'));
      const bucket = (list, f) => { const m = new Map(); for (const r of list) { const t = new Date(toIso(r.time_tag)); if (isNaN(t)) continue; t.setUTCMinutes(Math.floor(t.getUTCMinutes() / 30) * 30, 0, 0); const k = t.toISOString(); const v = f(r); if (v.some(x => x == null || isNaN(x))) continue; const a = m.get(k) || []; a.push(v); m.set(k, a); } return m; };
      const P = bucket(pl, r => [Number(r.speed), Number(r.density)]), M = bucket(mg, r => [Number(r.bz_gsm), Number(r.bt)]);
      const avg = (a, i) => a.reduce((s, x) => s + x[i], 0) / a.length;
      const keys = [...new Set([...P.keys(), ...M.keys()])].sort();
      wind = keys.map(k => ({ time: k, speed: P.get(k) ? Math.round(avg(P.get(k), 0)) : null, density: P.get(k) ? +avg(P.get(k), 1).toFixed(2) : null, bz: M.get(k) ? +avg(M.get(k), 0).toFixed(2) : null, bt: M.get(k) ? +avg(M.get(k), 1).toFixed(2) : null }));
      if (!wind.length) wind = null;
    } catch (e) { console.warn('[space-weather] vento solar indisponível:', e.message); }

    // Raios X (GOES): fluxo 0,1–0,8 nm de hora a hora e erupções dos últimos 7 dias
    let xray = null, flares = null;
    try {
      const xr = (await http('https://services.swpc.noaa.gov/json/goes/primary/xrays-1-day.json')).filter(r => r.energy === '0.1-0.8nm');
      const hourly = new Map(); for (const r of xr) { const t = new Date(r.time_tag); if (isNaN(t) || !(r.flux > 0)) continue; t.setUTCMinutes(0, 0, 0); const k = t.toISOString(); hourly.set(k, Math.max(hourly.get(k) || 0, r.flux)); }
      xray = [...hourly].sort().map(([time, flux]) => ({ time, flux }));
    } catch (e) { console.warn('[space-weather] raios X indisponíveis:', e.message); }
    try {
      const fl = await http('https://services.swpc.noaa.gov/json/goes/primary/xray-flares-7-day.json');
      flares = (Array.isArray(fl) ? fl : []).filter(f => f.max_class).map(f => ({ begin: f.begin_time, max: f.max_time, end: f.end_time, cls: f.max_class })).sort((a, b) => String(b.max).localeCompare(String(a.max))).slice(0, 40);
    } catch (e) { console.warn('[space-weather] erupções indisponíveis:', e.message); }

    // Ejeções de massa coronal (NASA DONKI, últimos 10 dias)
    let cmes = null;
    try {
      const start = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10);
      const list = await http(`https://api.nasa.gov/DONKI/CME?startDate=${start}&api_key=${process.env.NASA_API_KEY || 'DEMO_KEY'}`, { timeoutMs: 30000 });
      cmes = (Array.isArray(list) ? list : []).map(c => { const an = (c.cmeAnalyses || []).find(a => a.isMostAccurate) || (c.cmeAnalyses || [])[0]; return { id: c.activityID, start: c.startTime, source: c.sourceLocation || null, speed: an?.speed ?? null, type: an?.type ?? null, half_angle: an?.halfAngle ?? null, earth: (c.cmeAnalyses || []).some(a => (a.enlilList || []).some(e => e.isEarthGB || e.estimatedShockArrivalTime)), note: (c.note || '').slice(0, 300), link: c.link || null }; }).reverse().slice(0, 20);
    } catch (e) { console.warn('[space-weather] DONKI indisponível:', e.message); }

    // Previsão de auroras (NOAA OVATION, 30 a 90 min). Guarda só os pontos com probabilidade ≥ 3 %.
    let aurora = null;
    try {
      const ov = await http('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json', { timeoutMs: 30000 });
      const pts = (ov.coordinates || []).filter(c => c[2] >= 3).map(c => [c[0] > 180 ? c[0] - 360 : c[0], c[1], c[2]]);
      const eu = pts.filter(c => c[1] > 0 && c[0] >= -15 && c[0] <= 5 && c[2] >= 10);
      aurora = { observation: ov['Observation Time'] || null, forecast: ov['Forecast Time'] || null, south_edge_eu_lat: eu.length ? Math.min(...eu.map(c => c[1])) : null, points_file: 'aurora.json', points_count: pts.length };
      // A grelha (milhares de pontos) só é precisa no monitor solar: fica num ficheiro à parte para não pesar na página inicial.
      await writeJson(join(DATA, 'aurora.json'), { _meta: { source: 'NOAA SWPC · OVATION', fetched_at: new Date().toISOString(), observation: aurora.observation, forecast: aurora.forecast }, points: pts });
    } catch (e) { console.warn('[space-weather] OVATION indisponível:', e.message); }

    return { kp, forecast, scales, wind, xray, flares, cmes, aurora };
  },
});
