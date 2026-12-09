#!/usr/bin/env node
// Atmosfera e mar a partir dos dados abertos do IPMA (api.ipma.pt, sem chave).
//
// data/atmosfera.json
//   - observações horárias da estação mais próxima de cada cidade (últimas 24 h)
//   - previsão diária a 5 dias, índice UV, avisos meteorológicos em vigor
// data/oceanos.json
//   - previsão do estado do mar a 3 dias (ondulação, período, direção, temperatura da água)
//
// Os horários do IPMA estão em UTC. Valores -99 significam "sem dado" e são descartados.
// Se uma parte falhar, as outras continuam; se a parte essencial falhar, mantém-se o último ficheiro válido.
import { runFeed, http } from './lib/feed.mjs';

const API = 'https://api.ipma.pt/open-data';
const CIDADES = ['Lisboa', 'Porto', 'Coimbra', 'Bragança', 'Faro', 'Évora', 'Viseu', 'Funchal', 'Ponta Delgada', 'Angra do Heroísmo'];
const MAR = ['Viana do Castelo', 'Porto', 'Aveiro', 'Figueira da Foz', 'Nazaré', 'Peniche', 'Lisboa', 'Setúbal', 'Sines', 'Sagres', 'Lagos', 'Faro', 'Funchal', 'Ponta Delgada', 'Horta'];
// Áreas de aviso do IPMA (idAreaAviso).
const AREAS = {
  AVR: 'Aveiro', BJA: 'Beja', BRG: 'Braga', BGC: 'Bragança', CBO: 'Castelo Branco', CBR: 'Coimbra', EVR: 'Évora',
  FAR: 'Faro', GDA: 'Guarda', LRA: 'Leiria', LSB: 'Lisboa', PTG: 'Portalegre', PTO: 'Porto', STM: 'Santarém',
  STB: 'Setúbal', VCT: 'Viana do Castelo', VRL: 'Vila Real', VIS: 'Viseu', MCN: 'Madeira · costa norte',
  MCS: 'Madeira · costa sul', MRM: 'Madeira · regiões montanhosas', MPS: 'Porto Santo',
  AOR: 'Açores · grupo oriental', ACE: 'Açores · grupo central', AOC: 'Açores · grupo ocidental',
};
const DIR_OBS = { 0: null, 1: 'N', 2: 'NE', 3: 'E', 4: 'SE', 5: 'S', 6: 'SO', 7: 'O', 8: 'NO', 9: 'N' };
const DIR_PREV = { N: 'N', NE: 'NE', E: 'E', SE: 'SE', S: 'S', SW: 'SO', W: 'O', NW: 'NO' };

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const val = v => (v == null || Number(v) <= -99 ? null : Number(v));
const km = (a, b, c, d) => { // distância aproximada (km) entre (lat a, lon b) e (lat c, lon d)
  const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r;
  return Math.sqrt(x * x + y * y) * 6371;
};
async function opt(url) { try { return await http(url); } catch (e) { console.warn(`  · ${url} → ${e.message}`); return null; } }

function locais(lista, nomes) {
  const out = [];
  for (const n of nomes) {
    const l = lista.find(x => norm(x.local) === norm(n));
    if (l) out.push(l); else console.warn(`  · local não encontrado no IPMA: ${n}`);
  }
  return out;
}

await runFeed({
  feed: 'atmosfera', file: 'atmosfera.json', label: 'Tempo em Portugal',
  source: 'IPMA · dados abertos', sourceUrl: 'https://api.ipma.pt/', kind: 'periodico',
  count: p => p.cities.length,
  run: async () => {
    const [dist, tipos, ventos, stations, obs, avisos, uv] = await Promise.all([
      http(`${API}/distrits-islands.json`),
      opt(`${API}/weather-type-classe.json`),
      opt(`${API}/wind-speed-daily-classe.json`),
      opt(`${API}/observation/meteorology/stations/stations.json`),
      opt(`${API}/observation/meteorology/stations/observations.json`),
      opt(`${API}/forecast/warnings/warnings_www.json`),
      opt(`${API}/forecast/meteorology/uv/uv.json`),
    ]);
    const tipo = Object.fromEntries((tipos?.data || []).map(t => [String(t.idWeatherType), t.descWeatherTypePT]));
    const vento = Object.fromEntries((ventos?.data || []).map(t => [String(t.classWindSpeed), t.descClassWindSpeedDailyPT]));
    const cidades = locais(dist?.data || [], CIDADES);
    if (cidades.length < 5) throw new Error('lista de locais do IPMA incompleta');

    // Estações: escolher a mais próxima de cada cidade que tenha observações recentes.
    const est = (stations || []).map(f => ({ id: String(f.properties?.idEstacao), nome: f.properties?.localEstacao, lat: f.geometry?.coordinates?.[1], lon: f.geometry?.coordinates?.[0] }))
      .filter(s => s.id && s.lat != null);
    const horas = Object.keys(obs || {}).sort();

    const cities = [];
    for (const c of cidades) {
      const lat = Number(c.latitude), lon = Number(c.longitude);
      const prev = await opt(`${API}/forecast/meteorology/cities/daily/${c.globalIdLocal}.json`);
      const daily = (prev?.data || []).map(d => ({
        date: d.forecastDate, tmin: val(d.tMin), tmax: val(d.tMax), rain_prob: val(d.precipitaProb),
        weather: tipo[String(d.idWeatherType)] || null, weather_id: d.idWeatherType,
        wind_dir: DIR_PREV[d.predWindDir] || d.predWindDir || null, wind_class: vento[String(d.classWindSpeed)] || null,
      }));
      // observação mais recente da estação válida mais próxima (até 40 km)
      let obsOut = null;
      const perto = est.map(s => ({ ...s, d: km(lat, lon, s.lat, s.lon) })).filter(s => s.d < 40).sort((a, b) => a.d - b.d);
      for (const s of perto) {
        const serie = horas.map(h => ({ t: h, o: obs[h]?.[s.id] })).filter(x => x.o && val(x.o.temperatura) != null);
        if (!serie.length) continue;
        const last = serie.at(-1);
        obsOut = {
          station: s.nome, station_id: s.id, distance_km: Math.round(s.d),
          time: `${last.t}:00Z`,
          temperature_c: val(last.o.temperatura), humidity_pct: val(last.o.humidade), pressure_hpa: val(last.o.pressao),
          wind_kmh: val(last.o.intensidadeVentoKM) ?? (val(last.o.intensidadeVento) != null ? Math.round(val(last.o.intensidadeVento) * 3.6 * 10) / 10 : null),
          wind_dir: DIR_OBS[last.o.idDireccVento] ?? null, precip_mm: val(last.o.precAcumulada), radiation_kjm2: val(last.o.radiacao),
          series_24h: serie.map(x => ({ t: `${x.t}:00Z`, temp: val(x.o.temperatura), precip: val(x.o.precAcumulada) })),
        };
        break;
      }
      const uvHoje = (uv || []).filter(u => String(u.globalIdLocal) === String(c.globalIdLocal)).sort((a, b) => String(a.data).localeCompare(String(b.data)));
      cities.push({
        name: c.local, id: c.globalIdLocal, lat, lon, area: c.idAreaAviso,
        forecast_updated: prev?.dataUpdate || null, daily, observation: obsOut,
        uv: uvHoje.map(u => ({ date: u.data, index: val(u.iUv), period: u.intervaloHora || null })),
      });
    }
    if (!cities.some(c => c.daily.length)) throw new Error('sem previsões válidas');

    const agora = Date.now();
    const warnings = (avisos || [])
      .filter(a => a.awarenessLevelID && a.awarenessLevelID !== 'green' && new Date(a.endTime).getTime() > agora)
      .map(a => ({ area: AREAS[a.idAreaAviso] || a.idAreaAviso, area_id: a.idAreaAviso, type: a.awarenessTypeName, level: a.awarenessLevelID, start: a.startTime, end: a.endTime, text: a.text || '' }))
      .sort((a, b) => ({ red: 0, orange: 1, yellow: 2 }[a.level] ?? 3) - ({ red: 0, orange: 1, yellow: 2 }[b.level] ?? 3) || String(a.start).localeCompare(String(b.start)));

    return {
      timezone_note: 'Horas do IPMA em UTC; o site converte para a hora local de cada região.',
      parts: { observations: !!obs, warnings: !!avisos, uv: !!uv },
      warnings_source_url: 'https://www.ipma.pt/pt/otempo/prev-sam/',
      cities, warnings,
    };
  },
});

await runFeed({
  feed: 'oceanos', file: 'oceanos.json', label: 'Estado do mar',
  source: 'IPMA · previsão do estado do mar', sourceUrl: 'https://www.ipma.pt/pt/maritima/', kind: 'previsao',
  count: p => p.locations.length,
  run: async () => {
    const [lista, dist] = await Promise.all([opt(`${API}/sea-locations.json`), opt(`${API}/distrits-islands.json`)]);
    const dias = await Promise.all([0, 1, 2].map(d => opt(`${API}/forecast/oceanography/daily/hp-daily-sea-forecast-day${d}.json`)));
    if (!dias[0]?.data?.length) throw new Error('sem previsão do mar para hoje');
    // O formato da lista de locais costeiros não está documentado: aceitar vários nomes de campo
    // e, se faltar o nome, usar a cidade mais próxima (até 40 km) da lista de distritos e ilhas.
    const arr = Array.isArray(lista) ? lista : lista?.data || [];
    if (arr[0]) console.log('  · sea-locations: campos', Object.keys(arr[0]).join(', '));
    const nomeDe = x => x?.local ?? x?.name ?? x?.nome ?? x?.locale ?? x?.localidade ?? null;
    const porId = Object.fromEntries(arr.map(x => [String(x.globalIdLocal ?? x.id), x]));
    const cidades = (dist?.data || []).map(c => ({ n: c.local, lat: +c.latitude, lon: +c.longitude }));
    const perto = (lat, lon) => { const c = cidades.map(x => ({ ...x, d: km(lat, lon, x.lat, x.lon) })).sort((a, b) => a.d - b.d)[0]; return c && c.d < 40 ? c.n : null; };
    const todos = dias[0].data.map(r => {
      const ref = porId[String(r.globalIdLocal)] || {};
      const lat = +(r.latitude ?? ref.latitude), lon = +(r.longitude ?? ref.longitude);
      return { local: nomeDe(ref) || perto(lat, lon) || `${lat.toFixed(2)}, ${lon.toFixed(2)}`, globalIdLocal: r.globalIdLocal, latitude: lat, longitude: lon };
    });
    let sel = locais(todos, MAR);
    if (sel.length < 5) { console.warn(`  · só ${sel.length} locais com nome conhecido; a usar todos os ${todos.length} pontos`); sel = todos; }
    if (sel.length < 5) throw new Error('lista de locais costeiros incompleta');
    const locations = sel.map(l => ({
      name: l.local, id: l.globalIdLocal, lat: Number(l.latitude), lon: Number(l.longitude),
      days: dias.map(d => {
        const x = d?.data?.find(r => String(r.globalIdLocal) === String(l.globalIdLocal));
        return x ? {
          date: d.forecastDate,
          wave_min_m: val(x.waveHighMin), wave_max_m: val(x.waveHighMax),
          period_min_s: val(x.wavePeriodMin), period_max_s: val(x.wavePeriodMax),
          wave_dir: DIR_PREV[x.predWaveDir] || x.predWaveDir || null,
          sst_min_c: val(x.sstMin), sst_max_c: val(x.sstMax),
          total_sea_min_m: val(x.totalSeaMin), total_sea_max_m: val(x.totalSeaMax),
        } : null;
      }).filter(Boolean),
    })).filter(l => l.days.length).filter((l, i, a) => a.findIndex(x => x.name === l.name) === i);
    if (locations.length < 5) throw new Error('previsão do mar incompleta');
    return { model_note: 'Previsão numérica do IPMA (ondulação e temperatura da água à superfície).', updated: dias[0].dataUpdate || null, locations };
  },
});
