#!/usr/bin/env node
// Contagem de satélites ativos por constelação — CelesTrak, catálogo "active".
// O CelesTrak pede que cada conjunto não seja descarregado mais do que uma vez a cada 2 horas.
import { runFeed, http } from './lib/feed.mjs';

const GRUPOS = [
  { key: 'starlink', name: 'Starlink', operator: 'SpaceX · EUA', re: /^STARLINK/ },
  { key: 'oneweb', name: 'OneWeb', operator: 'Eutelsat · Reino Unido/França', re: /^ONEWEB/ },
  { key: 'qianfan', name: 'Qianfan (Spacesail)', operator: 'Shanghai Spacesail · China', re: /^(QIANFAN|G60)/ },
  { key: 'guowang', name: 'Guowang', operator: 'China SatNet · China', re: /^(GUOWANG|HULIANWANG|SATNET)/ },
  { key: 'iridium', name: 'Iridium', operator: 'Iridium · EUA', re: /^IRIDIUM/ },
  { key: 'kuiper', name: 'Kuiper', operator: 'Amazon · EUA', re: /^KUIPER/ },
];

await runFeed({
  feed: 'satellites', file: 'satellites.json', label: 'Satélites ativos',
  source: 'CelesTrak · catálogo de satélites ativos', sourceUrl: 'https://celestrak.org/NORAD/elements/', kind: 'periodico',
  count: p => p.totals.active,
  run: async () => {
    const csv = await http('https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv', { as: 'text', timeoutMs: 60000 });
    const lines = csv.trim().split(/\r?\n/);
    const head = lines.shift().split(',');
    const iName = head.indexOf('OBJECT_NAME');
    if (iName < 0 || lines.length < 1000) throw new Error(`resposta inesperada (${lines.length} linhas)`);
    const names = lines.map(l => l.split(',')[iName].replace(/"/g, '').trim().toUpperCase());
    const constellations = GRUPOS.map(g => ({ key: g.key, name: g.name, operator: g.operator, count: names.filter(n => g.re.test(n)).length }));
    const grouped = constellations.reduce((s, c) => s + c.count, 0);
    constellations.push({ key: 'outros', name: 'Outros satélites ativos', operator: 'vários', count: names.length - grouped });
    const total = names.length;
    constellations.forEach(c => { c.pct = Math.round(c.count / total * 1000) / 10; });
    return { totals: { active: total }, constellations: constellations.filter(c => c.count > 0) };
  },
});
