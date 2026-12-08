#!/usr/bin/env node
// Previsão hora a hora (tempo) e modelo oceânico (marés, correntes) via Open-Meteo.
// Dados sob licença CC BY 4.0: é obrigatório indicar "Open-Meteo.com" e os modelos de origem.
// ATENÇÃO: a API gratuita só pode ser usada sem fins comerciais (sem subscrições nem publicidade).
// Antes de ativar o COSMOS Plus ou publicidade, é preciso uma licença comercial do Open-Meteo.
//
// data/openmeteo.json
//   cities[]: 48 h de previsão horária (temperatura, chuva, nuvens, vento, rajadas, UV, estado do tempo)
//   coast[]:  72 h de nível do mar (inclui maré), correntes e temperatura da água ao largo de 15 pontos,
//             com as preia-mares e baixa-mares estimadas a partir dos máximos e mínimos do nível do mar.
import { runFeed, http } from './lib/feed.mjs';

const CIDADES = [
  ['Lisboa', 38.7223, -9.1393], ['Porto', 41.1496, -8.6110], ['Coimbra', 40.2033, -8.4103], ['Bragança', 41.8061, -6.7567],
  ['Faro', 37.0194, -7.9322], ['Évora', 38.5714, -7.9135], ['Viseu', 40.6566, -7.9125], ['Funchal', 32.6669, -16.9241],
  ['Ponta Delgada', 37.7412, -25.6756], ['Angra do Heroísmo', 38.6551, -27.2207],
];
// Pontos ligeiramente ao largo, para caírem numa célula de mar do modelo.
const COSTA = [
  ['Viana do Castelo', 41.69, -8.90], ['Porto', 41.18, -8.76], ['Aveiro', 40.64, -8.80], ['Figueira da Foz', 40.15, -8.93],
  ['Nazaré', 39.60, -9.13], ['Peniche', 39.36, -9.45], ['Lisboa', 38.66, -9.45], ['Setúbal', 38.44, -8.95],
  ['Sines', 37.93, -8.93], ['Sagres', 36.97, -8.98], ['Lagos', 37.05, -8.66], ['Faro', 36.94, -7.90],
  ['Funchal', 32.62, -16.92], ['Ponta Delgada', 37.71, -25.67], ['Horta', 38.52, -28.60],
];
const WMO = { 0: 'Céu limpo', 1: 'Pouco nublado', 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Nevoeiro', 48: 'Nevoeiro com geada',
  51: 'Chuvisco fraco', 53: 'Chuvisco', 55: 'Chuvisco forte', 56: 'Chuvisco gelado', 57: 'Chuvisco gelado forte',
  61: 'Chuva fraca', 63: 'Chuva', 65: 'Chuva forte', 66: 'Chuva gelada', 67: 'Chuva gelada forte',
  71: 'Neve fraca', 73: 'Neve', 75: 'Neve forte', 77: 'Grãos de neve', 80: 'Aguaceiros fracos', 81: 'Aguaceiros', 82: 'Aguaceiros fortes',
  85: 'Aguaceiros de neve', 86: 'Aguaceiros de neve fortes', 95: 'Trovoada', 96: 'Trovoada com granizo', 99: 'Trovoada com granizo forte' };

// Máximos e mínimos locais de uma série horária, refinados por interpolação parabólica (precisão ~10–20 min).
export function tideExtremes(times, levels) {
  const out = [];
  for (let i = 1; i < levels.length - 1; i++) {
    const [a, b, c] = [levels[i - 1], levels[i], levels[i + 1]];
    if (a == null || b == null || c == null) continue;
    const isMax = b > a && b >= c, isMin = b < a && b <= c;
    if (!isMax && !isMin) continue;
    const den = a - 2 * b + c;
    const off = den === 0 ? 0 : 0.5 * (a - c) / den; // em horas, entre -0,5 e 0,5
    const h = b - 0.25 * (a - c) * off;
    const t = new Date(new Date(times[i]).getTime() + off * 3600e3);
    out.push({ time: t.toISOString(), type: isMax ? 'preia-mar' : 'baixa-mar', height_m: Math.round(h * 100) / 100 });
  }
  // descartar oscilações pequenas que não são marés (diferença < 10 cm para o extremo anterior)
  return out.filter((e, i, arr) => i === 0 || Math.abs(e.height_m - arr[i - 1].height_m) >= 0.1);
}

const iso = t => (t.endsWith('Z') ? t : `${t}:00Z`.replace(/:00:00Z$/, ':00Z'));

if (import.meta.url === `file://${process.argv[1]}`) {
  await runFeed({
    feed: 'openmeteo', file: 'openmeteo.json', label: 'Previsão horária e modelo oceânico',
    source: 'Open-Meteo.com (CC BY 4.0)', sourceUrl: 'https://open-meteo.com/', kind: 'previsao',
    count: p => p.cities.length + p.coast.length,
    run: async () => {
      const cities = [];
      for (const [name, lat, lon] of CIDADES) {
        const q = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'GMT', forecast_hours: 48,
          hourly: 'temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index' });
        try {
          const r = await http(`https://api.open-meteo.com/v1/forecast?${q}`);
          const H = r.hourly;
          cities.push({ name, lat, lon, hourly: H.time.map((t, i) => ({
            t: iso(t), temp: H.temperature_2m?.[i], rh: H.relative_humidity_2m?.[i], pop: H.precipitation_probability?.[i],
            precip: H.precipitation?.[i], code: H.weather_code?.[i], weather: WMO[H.weather_code?.[i]] ?? null, cloud: H.cloud_cover?.[i],
            wind: H.wind_speed_10m?.[i], wdir: H.wind_direction_10m?.[i], gust: H.wind_gusts_10m?.[i], uv: H.uv_index?.[i] })) });
        } catch (e) { console.warn(`  · ${name}: ${e.message}`); }
      }
      const coast = [];
      for (const [name, lat, lon] of COSTA) {
        const q = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'GMT', forecast_days: 3,
          hourly: 'sea_level_height_msl,ocean_current_velocity,ocean_current_direction,sea_surface_temperature,wave_height' });
        try {
          const r = await http(`https://marine-api.open-meteo.com/v1/marine?${q}`);
          const H = r.hourly, times = H.time.map(iso);
          const levels = H.sea_level_height_msl || [];
          coast.push({ name, lat, lon, model_lat: r.latitude, model_lon: r.longitude,
            tides: levels.some(v => v != null) ? tideExtremes(times, levels) : [],
            hourly: times.map((t, i) => ({ t, level: levels[i] ?? null, cur: H.ocean_current_velocity?.[i] ?? null, cdir: H.ocean_current_direction?.[i] ?? null,
              sst: H.sea_surface_temperature?.[i] ?? null, wave: H.wave_height?.[i] ?? null })) });
        } catch (e) { console.warn(`  · ${name} (mar): ${e.message}`); }
      }
      if (cities.length < 5) throw new Error('previsão horária incompleta');
      return {
        licence: 'Dados meteorológicos e oceânicos: Open-Meteo.com, licença CC BY 4.0. Modelos de origem: serviços meteorológicos nacionais, ECMWF e Copernicus Marine.',
        commercial_note: 'API gratuita apenas para uso não comercial.',
        tide_note: 'Marés estimadas por um modelo oceânico global; não servem para navegação. Tabelas oficiais: Instituto Hidrográfico.',
        cities, coast,
      };
    },
  });
}
