#!/usr/bin/env node
// Pequenos corpos: risco de impacto (NASA/JPL Sentry) e elementos orbitais (SBDB) dos asteroides
// que passam perto da Terra (data/close-approaches.json). Sem chave. Corre uma vez por dia.
// https://ssd-api.jpl.nasa.gov/doc/sentry.html · https://ssd-api.jpl.nasa.gov/doc/sbdb.html
import { join } from 'node:path';
import { runFeed, http, readJson, DATA } from './lib/feed.mjs';

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const CHECK = process.argv.includes('--check');

async function run() {
  const s = await http('https://ssd-api.jpl.nasa.gov/sentry.api', { timeoutMs: 45000 });
  if (!Array.isArray(s.data)) throw new Error('Sentry sem dados');
  const sentry = s.data.map((o) => ({
    des: o.des, name: o.fullname?.trim() || o.des, ip: num(o.ip), ps_cum: num(o.ps_cum), ps_max: num(o.ps_max), ts_max: num(o.ts_max),
    n_imp: num(o.n_imp), range: o.range, diameter_km: num(o.diameter), h: num(o.h), v_inf: num(o.v_inf), last_obs: o.last_obs,
  })).sort((a, b) => (b.ps_cum ?? -99) - (a.ps_cum ?? -99));

  const ca = await readJson(join(DATA, 'close-approaches.json'), { approaches: [] });
  const names = [...new Set((ca.approaches || []).map((a) => a.designation))].slice(0, CHECK ? 3 : 40);
  const orbits = {};
  for (const des of names) {
    try {
      const r = await http(`https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=${encodeURIComponent(des)}&phys-par=1`, { timeoutMs: 20000 });
      const el = Object.fromEntries((r.orbit?.elements || []).map((e) => [e.name, num(e.value)]));
      if (el.a == null || el.e == null) continue;
      orbits[des] = {
        fullname: r.object?.fullname || des, kind: r.object?.orbit_class?.name || null, class_code: r.object?.orbit_class?.code || null,
        neo: !!r.object?.neo, pha: !!r.object?.pha,
        a: el.a, e: el.e, i: el.i, om: el.om, w: el.w, q: el.q, ad: el.ad, per_d: el.per,
        moid_au: num(r.orbit?.moid), condition_code: r.orbit?.condition_code ?? null,
      };
      await new Promise((res) => setTimeout(res, 250)); // educado com a API
    } catch (e) { console.warn(`[small-bodies] ${des}: ${e.message}`); }
  }
  if (!Object.keys(orbits).length && names.length) throw new Error('nenhuma órbita obtida');
  return { sentry_count: sentry.length, sentry: sentry.slice(0, 60), orbits };
}

if (CHECK) {
  const p = await run();
  console.log(`[small-bodies] verificação ok: Sentry ${p.sentry_count} objetos; órbitas ${Object.keys(p.orbits).length}`);
} else {
  await runFeed({
    feed: 'small-bodies', file: 'small-bodies.json', label: 'Risco de impacto e órbitas de asteroides',
    source: 'NASA/JPL CNEOS · Sentry e Small-Body Database', sourceUrl: 'https://cneos.jpl.nasa.gov/sentry/', kind: 'previsao',
    count: (p) => p.sentry_count, run,
  });
}
