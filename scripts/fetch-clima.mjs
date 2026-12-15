#!/usr/bin/env node
// Indicadores do clima com dados oficiais (domínio público, sem chave):
//  - CO₂ atmosférico mensal em Mauna Loa: NOAA Global Monitoring Laboratory
//    https://gml.noaa.gov/ccgg/trends/  (ficheiro co2_mm_mlo.csv)
//  - Anomalia da temperatura média global (terra + oceano), anual, em relação a 1951–1980: NASA GISTEMP v4
//    https://data.giss.nasa.gov/gistemp/  (ficheiro GLB.Ts+dSST.csv)
// Recolha diária (os ficheiros mudam uma vez por mês). --check valida sem escrever.
import { runFeed, http } from './lib/feed.mjs';

export function parseCO2(csv) {
  // colunas: year,month,decimal date,average,deseasonalized,ndays,sdev,unc ; linhas de comentário começam por '#'
  return csv.split('\n').filter((l) => l && !l.startsWith('#') && /^\d{4},/.test(l)).map((l) => l.split(','))
    .map((c) => [`${c[0]}-${String(c[1]).padStart(2, '0')}`, +(+c[3]).toFixed(2), +(+c[4]).toFixed(2)])
    .filter((r) => r[1] > 0);
}
export function parseGistemp(csv) {
  // primeira linha: título; segunda: Year,Jan,…,Dec,J-D,… ; '***' = em falta (ano corrente incompleto)
  const lines = csv.split('\n').map((l) => l.trim()).filter(Boolean);
  const h = lines.findIndex((l) => /^Year,/.test(l)); if (h < 0) return [];
  const cols = lines[h].split(','), jd = cols.indexOf('J-D');
  return lines.slice(h + 1).map((l) => l.split(',')).filter((c) => /^\d{4}$/.test(c[0]) && c[jd] && !c[jd].includes('*'))
    .map((c) => [+c[0], +(+c[jd]).toFixed(2)]);
}

async function collect() {
  const [co2txt, gtxt] = await Promise.all([
    http('https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv', { as: 'text', timeoutMs: 30000 }),
    http('https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv', { as: 'text', timeoutMs: 30000 }),
  ]);
  const co2 = parseCO2(co2txt), temp = parseGistemp(gtxt);
  if (co2.length < 600 || temp.length < 140) throw new Error(`dados incompletos (CO₂ ${co2.length} meses, temperatura ${temp.length} anos)`);
  return {
    co2: { source: 'NOAA GML, Mauna Loa (Havai)', url: 'https://gml.noaa.gov/ccgg/trends/', unit: 'ppm', fields: ['mês', 'média mensal', 'sem ciclo sazonal'], data: co2 },
    temp: { source: 'NASA GISS, GISTEMP v4', url: 'https://data.giss.nasa.gov/gistemp/', unit: '°C', baseline: '1951–1980', fields: ['ano', 'anomalia anual'], data: temp },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--check')) {
    const d = await collect();
    console.log(`[clima] CO₂: ${d.co2.data.length} meses, ${d.co2.data[0].join(' ')} → ${d.co2.data.at(-1).join(' ')} · temperatura: ${d.temp.data.length} anos, ${d.temp.data[0].join(' ')} → ${d.temp.data.at(-1).join(' ')}`);
  } else {
    await runFeed({ feed: 'clima', file: 'clima.json', label: 'Indicadores do clima', source: 'NOAA GML · NASA GISS', sourceUrl: 'https://gml.noaa.gov/ccgg/trends/', kind: 'periodico', count: (d) => d.co2.data.length, run: collect });
  }
}
