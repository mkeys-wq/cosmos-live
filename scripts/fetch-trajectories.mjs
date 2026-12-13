#!/usr/bin/env node
// Trajetórias REAIS das sondas, em coordenadas heliocêntricas eclípticas (UA), via NASA/JPL Horizons (sem chave).
// https://ssd-api.jpl.nasa.gov/doc/horizons.html — EPHEM_TYPE=VECTORS, CENTER=500@10 (Sol), REF_PLANE=ECLIPTIC.
// Para cada sonda: percurso desde o lançamento até hoje e, para as que ainda vão a caminho, a trajetória
// prevista pelo JPL (quando o Horizons a tem). Usado pelo explorador do Sistema Solar e pela página das missões.
// Recolha diária (as trajetórias mudam pouco); --check só valida, sem escrever.
import { runFeed } from './lib/feed.mjs';

const CHECK = process.argv.includes('--check');
const DAY = 86400e3;
// step: intervalo entre pontos; future: anos de trajetória prevista a pedir (0 = nenhuma)
export const SONDAS = [
  { id: '-31', key: 'voyager1', name: 'Voyager 1', mission: 'voyager-1', start: '1977-09-08', step: '60d', future: 0 },
  { id: '-32', key: 'voyager2', name: 'Voyager 2', mission: 'voyager-2', start: '1977-08-23', step: '60d', future: 0 },
  { id: '-98', key: 'newhorizons', name: 'New Horizons', mission: 'new-horizons', start: '2006-01-21', step: '30d', future: 0 },
  { id: '-61', key: 'juno', name: 'Juno', mission: 'juno', start: '2011-08-07', step: '10d', future: 0 },
  { id: '-159', key: 'europaclipper', name: 'Europa Clipper', mission: 'europa-clipper', start: '2024-10-16', step: '5d', future: 4 },
  { id: '-28', key: 'juice', name: 'JUICE', mission: 'juice', start: '2023-04-16', step: '5d', future: 5 },
  { id: '-255', key: 'psyche', name: 'Psyche', mission: 'psyche', start: '2023-10-15', step: '5d', future: 3 },
  { id: '-121', key: 'bepicolombo', name: 'BepiColombo', mission: 'bepicolombo', start: '2018-10-22', step: '5d', future: 0 },
  { id: '-96', key: 'parker', name: 'Parker Solar Probe', mission: 'parker', start: '2018-08-14', step: '2d', future: 0, recentDays: 365 },
];

const fmt = (d) => d.toISOString().slice(0, 10);

// CSV do Horizons (VEC_TABLE=1): "JDTDB, Calendar Date (TDB), X, Y, Z,"
export function parseVectors(txt) {
  const block = txt.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!block) return [];
  return block.trim().split('\n').map((l) => l.split(',').map((x) => x.trim())).filter((p) => p.length >= 5).map((p) => {
    const jd = Number(p[0]);
    const t = new Date((jd - 2440587.5) * DAY);
    return [fmt(t), +Number(p[2]).toFixed(4), +Number(p[3]).toFixed(4), +Number(p[4]).toFixed(4)];
  }).filter((p) => p.slice(1).every(Number.isFinite));
}

async function vectors(id, start, stop, step) {
  const q = new URLSearchParams({
    format: 'json', COMMAND: `'${id}'`, OBJ_DATA: "'NO'", MAKE_EPHEM: "'YES'", EPHEM_TYPE: "'VECTORS'",
    CENTER: "'500@10'", REF_PLANE: "'ECLIPTIC'", START_TIME: `'${start}'`, STOP_TIME: `'${stop}'`, STEP_SIZE: `'${step}'`,
    VEC_TABLE: "'1'", OUT_UNITS: "'AU-D'", CSV_FORMAT: "'YES'",
  });
  // pedido direto (e não http()) para ler a mensagem do Horizons mesmo quando responde com erro HTTP 400
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 45000);
  let r;
  try { const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}`, { signal: ctrl.signal, headers: { 'User-Agent': 'COSMOS (cosmos-mzht.onrender.com)' } }); r = await res.json().catch(() => ({})); r.result ||= r.error || ''; } finally { clearTimeout(tm); }
  const pts = parseVectors(r.result || '');
  if (!pts.length) {
    // O Horizons diz até onde tem efemérides ("No ephemeris for target ... after A.D. 2030-...") — tenta-se até lá.
    const m = /(?:after|prior to)\s+A\.D\.\s+(\d{4}-[A-Z][a-z]{2}-\d{2})/.exec(r.result || '');
    const err = new Error((r.result || r.error || 'sem efeméride').split('\n').find((l) => /ephemeris|error|No /i.test(l)) || 'sem efeméride');
    err.limit = m ? new Date(m[1] + 'T00:00:00Z') : null;
    throw err;
  }
  return pts;
}

async function trajectory(s) {
  const now = new Date();
  const start = s.recentDays ? fmt(new Date(now - s.recentDays * DAY)) : s.start;
  let past;
  try { past = await vectors(s.id, start, fmt(now), s.step); } catch (e) {
    if (!e.limit) throw e;
    past = await vectors(s.id, fmt(new Date(e.limit.getTime() + 2 * DAY)), fmt(now), s.step);
  }
  // o passo grosso (60 dias nas Voyager) pode deixar o último ponto semanas atrás: junta-se a posição de hoje
  if (past.length && fmt(now) > past.at(-1)[0]) {
    try { const today = await vectors(s.id, fmt(now), fmt(new Date(now.getTime() + DAY)), '1d'); if (today[0] && today[0][0] > past.at(-1)[0]) past.push(today[0]); } catch { /* fica o último ponto */ }
  }
  let future = [];
  if (s.future) {
    const stop = new Date(now.getTime() + s.future * 365.25 * DAY);
    try { future = await vectors(s.id, fmt(new Date(now.getTime() + DAY)), fmt(stop), s.step); } catch (e) {
      if (e.limit && e.limit > now) { try { future = await vectors(s.id, fmt(new Date(now.getTime() + DAY)), fmt(new Date(e.limit.getTime() - DAY)), s.step); } catch { future = []; } }
    }
  }
  return { key: s.key, name: s.name, mission: s.mission, horizons_id: s.id, partial: !!s.recentDays, past, future };
}

async function collect() {
  const probes = [];
  for (const s of SONDAS) {
    try { probes.push(await trajectory(s)); } catch (e) { console.warn(`[trajectories] ${s.name}: ${e.message}`); }
    await new Promise((r) => setTimeout(r, 500)); // gentileza com o servidor do JPL
  }
  if (probes.length < 5) throw new Error(`apenas ${probes.length} trajetórias`);
  return { frame: 'heliocêntrico, eclíptica J2000, unidades astronómicas', probes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (CHECK) {
    const d = await collect();
    for (const p of d.probes) console.log(`[trajectories] ${p.name}: ${p.past.length} pontos (${p.past[0]?.[0]} → ${p.past.at(-1)?.[0]}), previstos ${p.future.length}`);
  } else {
    await runFeed({
      feed: 'trajectories', file: 'trajectories.json', label: 'Trajetórias das sondas',
      source: 'NASA/JPL · Horizons', sourceUrl: 'https://ssd.jpl.nasa.gov/horizons/', kind: 'periodico',
      count: (d) => d.probes.length, run: collect,
    });
  }
}
