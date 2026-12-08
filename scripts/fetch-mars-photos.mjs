#!/usr/bin/env node
// Imagens mais recentes dos rovers em Marte.
// A API "Mars Rover Photos" (api.nasa.gov) foi retirada em 2025. Usamos os mesmos feeds de
// imagens em bruto que alimentam as páginas oficiais da NASA/JPL:
//   Perseverance: https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json
//   Curiosity:    https://mars.nasa.gov/api/v1/raw_image_items/?condition_1=msl:mission
// Cada rover é tratado em separado: se um falhar, mantém-se a última imagem válida desse rover.
import { runFeed, http, isUrl, readJson, DATA } from './lib/feed.mjs';
import { join } from 'node:path';

const PREF_PERS = ['MCZ_LEFT', 'MCZ_RIGHT', 'NAVCAM_LEFT', 'NAVCAM_RIGHT', 'FRONT_HAZCAM_LEFT_A'];
const PREF_MSL = ['MAST_LEFT', 'MAST_RIGHT', 'NAV_LEFT_B', 'NAV_RIGHT_B', 'NAV_LEFT_A', 'FHAZ_LEFT_B', 'RHAZ_LEFT_B', 'FHAZ_RIGHT_B', 'RHAZ_RIGHT_B'];
const CAM_PT = {
  MCZ_LEFT: 'Mastcam-Z (esquerda)', MCZ_RIGHT: 'Mastcam-Z (direita)', NAVCAM_LEFT: 'Câmara de navegação (esquerda)', NAVCAM_RIGHT: 'Câmara de navegação (direita)',
  FRONT_HAZCAM_LEFT_A: 'Câmara de perigo frontal', RHAZ_LEFT_B: 'Câmara de perigo traseira', RHAZ_RIGHT_B: 'Câmara de perigo traseira', FHAZ_RIGHT_B: 'Câmara de perigo frontal', MAST_LEFT: 'Mastcam (esquerda)', MAST_RIGHT: 'Mastcam (direita)',
  NAV_LEFT_B: 'Câmara de navegação (esquerda)', NAV_RIGHT_B: 'Câmara de navegação (direita)', NAV_LEFT_A: 'Câmara de navegação (esquerda)', FHAZ_LEFT_B: 'Câmara de perigo frontal',
};

async function perseverance() {
  const r = await http('https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=100&page=0&order=sol+desc');
  const imgs = (r.images || []).filter(i => String(i.sample_type).toLowerCase() === 'full' && isUrl(i.image_files?.large || i.image_files?.medium));
  imgs.sort((a, b) => b.sol - a.sol);
  const pick = imgs.find(i => PREF_PERS.includes(i.camera?.instrument)) || imgs[0];
  if (!pick) throw new Error('sem imagens');
  const inst = pick.camera?.instrument;
  return {
    image: pick.image_files.large || pick.image_files.medium, sol: pick.sol,
    taken_utc: pick.date_taken_utc || pick.date_received || null, camera: CAM_PT[inst] || inst,
    page: 'https://science.nasa.gov/mission/mars-2020-perseverance/raw-images/', // o 'link' antigo (mars.nasa.gov) dá 404
    credit: 'NASA/JPL-Caltech/ASU',
  };
}

async function curiosity() {
  const r = await http('https://mars.nasa.gov/api/v1/raw_image_items/?order=sol%20desc,date_taken%20desc&per_page=200&page=0&condition_1=msl:mission');
  const items = (r.items || []).filter(i => (i.extended?.sample_type || '').toLowerCase() === 'full' && isUrl(i.https_url || i.url));
  items.sort((a, b) => b.sol - a.sol);
  const pick = items.find(i => PREF_MSL.includes(i.instrument)) || items[0];
  if (!pick) throw new Error('sem imagens');
  return {
    image: pick.https_url || pick.url, sol: pick.sol, taken_utc: pick.date_taken || null,
    camera: CAM_PT[pick.instrument] || pick.instrument,
    page: 'https://science.nasa.gov/mission/msl-curiosity/raw-images/',
    credit: 'NASA/JPL-Caltech/MSSS',
  };
}

await runFeed({
  feed: 'mars', file: 'mars-photos.json', label: 'Imagens recentes dos rovers em Marte',
  source: 'NASA/JPL · imagens em bruto dos rovers', sourceUrl: 'https://science.nasa.gov/mars/', kind: 'periodico',
  run: async () => {
    const prev = await readJson(join(DATA, 'mars-photos.json'), {});
    const out = { perseverance: prev.perseverance || null, curiosity: prev.curiosity || null };
    const errs = [];
    for (const [k, f] of [['perseverance', perseverance], ['curiosity', curiosity]]) {
      try { out[k] = { ...(await f()), fetched_at: new Date().toISOString() }; }
      catch (e) { errs.push(`${k}: ${e.message}`); }
    }
    if (errs.length === 2) throw new Error(errs.join(' | '));
    if (errs.length) console.warn('[mars]', errs.join(' | '));
    return out;
  },
});
