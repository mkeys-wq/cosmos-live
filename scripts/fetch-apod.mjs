#!/usr/bin/env node
// APOD — Astronomy Picture of the Day.
// Desde outubro de 2026 a API api.nasa.gov devolve por vezes "NASA Science" com o logótipo
// da NASA (a APOD mudou-se para science.nasa.gov/apod). Por isso:
//   1) tenta a API oficial e VALIDA a resposta;
//   2) se falhar, lê o bloco principal da página science.nasa.gov/apod/ (estrutura verificada em dez 2026);
//   3) se tudo falhar, mantém a última imagem válida (runFeed não escreve).
import { runFeed, http, isUrl, readJson, DATA } from './lib/feed.mjs';
import { join } from 'node:path';

const KEY = process.env.NASA_API_KEY || 'DEMO_KEY';

function valid(a) {
  return a && a.title && (isUrl(a.url) || isUrl(a.video_url))
    && !/nasa-logo|wp-content\/themes|\/logo/i.test(a.url)
    && !/^NASA Science$/i.test(a.title.trim());
}

const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&#8217;/g, '’').replace(/&#8211;/g, '–').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

async function fromApi() {
  const a = await http(`https://api.nasa.gov/planetary/apod?api_key=${KEY}&thumbs=true`);
  if (!valid(a)) throw new Error(`API devolveu dados inválidos ("${a?.title}")`);
  return {
    date: a.date, title: a.title.trim(), explanation: a.explanation, media_type: a.media_type,
    url: a.media_type === 'video' ? (a.thumbnail_url || a.url) : a.url,
    hdurl: a.hdurl || a.url, video_url: a.media_type === 'video' ? a.url : null,
    copyright: a.copyright ? a.copyright.replace(/\s+/g, ' ').trim() : null,
    page_url: `https://apod.nasa.gov/apod/ap${a.date.slice(2).replace(/-/g, '')}.html`,
    tier: 'api.nasa.gov',
  };
}

const MESES_EN = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };

async function fromSciencePage() {
  // Estrutura verificada em 6 dez 2026 (dia com vídeo e dia com imagem):
  //  - bloco principal: elemento com class="hds-media-detail-hero ..."
  //  - título: primeiro <h1>/<h2> do bloco
  //  - imagem (<img>) ou vídeo (<source>/<iframe>) dentro de "media-detail-hero__media"
  //  - texto: <p class="... media-detail-hero__description"> <strong>Explanation:</strong> ...
  //  - "Date: December 4, 2026 Credit: ... License: ..." a seguir à descrição
  // O og:image desta página é uma imagem genérica — NÃO usar.
  const page = 'https://science.nasa.gov/apod/';
  const html = await http(page, { as: 'text' });
  // Tags em linha (<a>, <em>…) são removidas sem espaço para não partir palavras ("cosmic ray s").
  const strip = t => decode(t.replace(/<\/?(?:a|em|i|b|strong|span|sup|sub)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+([,.;:!?)])/g, '$1').trim());
  const heroAt = html.indexOf('class="hds-media-detail-hero');
  if (heroAt < 0) throw new Error('estrutura da página mudou (sem hds-media-detail-hero)');
  const hero = html.slice(heroAt, heroAt + 40000);
  const title = strip((hero.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/) || [])[1] || '');
  const mediaAt = hero.indexOf('media-detail-hero__media');
  const descAt = hero.indexOf('media-detail-hero__description');
  const media = mediaAt >= 0 ? hero.slice(mediaAt, descAt > mediaAt ? descAt : mediaAt + 15000) : '';
  const img = (media.match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1];
  const video = (media.match(/<source[^>]+src=["']([^"']+)["']/i) || media.match(/<iframe[^>]+src=["']([^"']+)["']/i) || [])[1];
  const poster = (media.match(/poster=["']([^"']+)["']/i) || [])[1];
  const expl = (hero.match(/<p[^>]*media-detail-hero__description[^>]*>\s*(?:<strong>\s*)?Explanation:?\s*(?:<\/strong>)?\s*([\s\S]*?)<\/p>/i) || [])[1];
  const after = descAt >= 0 ? strip(hero.slice(descAt, descAt + 8000)) : '';
  const credit = (after.match(/Credit:\s*(.{2,160}?)\s+(?:License:|Authors|$)/i) || [])[1];
  const license = (after.match(/License:\s*(.{2,60}?)\s+(?:Authors|$)/i) || [])[1];
  const dm = after.match(/Date:\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/);
  const date = dm && MESES_EN[dm[1].toLowerCase()] != null
    ? new Date(Date.UTC(+dm[3], MESES_EN[dm[1].toLowerCase()], +dm[2])).toISOString().slice(0, 10)
    : new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const clean = u => (u ? decode(u).replace(/&amp;/g, '&') : null);
  // Link permanente do dia (o arquivo lista /image-article/apod-AAAA-mes-D-...).
  let permalink = page;
  try {
    const d = new Date(date + 'T12:00:00Z');
    const slug = `apod-${d.getUTCFullYear()}-${Object.keys(MESES_EN)[d.getUTCMonth()]}-${d.getUTCDate()}-`;
    const arch = await http('https://science.nasa.gov/apod/archive/', { as: 'text' });
    const m = arch.match(new RegExp(`https://science\\.nasa\\.gov/image-article/${slug}[a-z0-9-]*/`, 'i'));
    if (m) permalink = m[0];
  } catch { /* link permanente é opcional */ }
  const out = {
    date, title,
    explanation: expl ? strip(expl).replace(/\s*Tomorrow's picture:.*$/i, '') : null,
    media_type: img ? 'image' : 'video',
    url: clean(img || poster),
    hdurl: clean(img),
    video_url: img ? null : clean(video),
    copyright: credit ? credit.trim() : null,
    license: license ? license.trim() : null,
    page_url: permalink, tier: 'science.nasa.gov',
  };
  if (!title || /^(APOD|Astronomy Picture of the Day|Suggested Searches)$/i.test(title)) throw new Error(`título inválido ("${title}")`);
  if (!out.url && !out.video_url) throw new Error('sem imagem nem vídeo no bloco principal');
  if (out.url && !isUrl(out.url)) throw new Error('URL de imagem inválido');
  return out;
}

await runFeed({
  feed: 'apod', file: 'apod.json', label: 'Imagem astronómica do dia',
  source: 'NASA · Astronomy Picture of the Day', sourceUrl: 'https://science.nasa.gov/apod/', kind: 'periodico',
  run: async () => {
    const errors = [];
    for (const f of [fromApi, fromSciencePage]) {
      try { return await f(); } catch (e) { errors.push(`${f.name}: ${e.message}`); }
    }
    const prev = await readJson(join(DATA, 'apod.json'));
    throw new Error(errors.join(' | ') + (prev?.title ? ` — a manter "${prev.title}" de ${prev.date}` : ''));
  },
});
