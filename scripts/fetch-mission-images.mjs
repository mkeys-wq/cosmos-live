#!/usr/bin/env node
// Imagens das missões a partir da Wikipédia/Wikimedia Commons (só ficheiros livres do Commons;
// ficheiros "não livres" alojados na Wikipédia em inglês são ignorados).
import { runFeed, http } from './lib/feed.mjs';

const ARTIGOS = {
  jwst: 'James Webb Space Telescope', perseverance: 'Perseverance (rover)', curiosity: 'Curiosity (rover)',
  'europa-clipper': 'Europa Clipper', 'artemis-2': 'Artemis II', hubble: 'Hubble Space Telescope',
  bepicolombo: 'BepiColombo', iss: 'International Space Station', roman: 'Nancy Grace Roman Space Telescope',
  'osiris-apex': 'OSIRIS-REx', voyager: 'Voyager 1', parker: 'Parker Solar Probe',
};

await runFeed({
  feed: 'mission-images', file: 'mission-images.json', label: 'Imagens das missões',
  source: 'Wikimedia Commons (via Wikipédia)', sourceUrl: 'https://commons.wikimedia.org/', kind: 'periodico',
  count: p => Object.keys(p.images).length,
  run: async () => {
    const titles = Object.values(ARTIGOS);
    const q = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'pageimages|info',
      piprop: 'thumbnail|name|original', pithumbsize: '1200', inprop: 'url', titles: titles.join('|'), origin: '*',
    });
    const r = await http(`https://en.wikipedia.org/w/api.php?${q}`);
    const redirects = Object.fromEntries((r.query?.redirects || []).map(x => [x.from, x.to]));
    const normalized = Object.fromEntries((r.query?.normalized || []).map(x => [x.from, x.to]));
    const pages = Object.fromEntries((r.query?.pages || []).map(p => [p.title, p]));
    const images = {};
    for (const [id, t] of Object.entries(ARTIGOS)) {
      const title = redirects[normalized[t] || t] || normalized[t] || t;
      const p = pages[title];
      const src = (p?.thumbnail?.source || p?.original?.source || '').split('?')[0];
      if (!src || !src.includes('/wikipedia/commons/')) continue; // só imagens livres do Commons
      images[id] = {
        src, file: p.pageimage,
        file_page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.pageimage)}`,
        article: p.fullurl, credit: 'Wikimedia Commons — ver licença na página do ficheiro',
      };
    }
    if (Object.keys(images).length < 4) throw new Error('poucas imagens válidas');
    // Autor e licença de cada ficheiro (as licenças CC BY e CC BY-SA exigem atribuição junto da imagem).
    const files = Object.values(images).map(im => `File:${im.file}`);
    const mq = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'extmetadata',
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl', titles: files.join('|'), origin: '*',
    });
    const m = await http(`https://commons.wikimedia.org/w/api.php?${mq}`);
    const norm = Object.fromEntries((m.query?.normalized || []).map(x => [x.to, x.from]));
    const meta = {};
    for (const pg of m.query?.pages || []) {
      const em = pg.imageinfo?.[0]?.extmetadata || {};
      meta[(norm[pg.title] || pg.title).replace(/^File:/, '')] = {
        author: (em.Artist?.value || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || null,
        license: em.LicenseShortName?.value || null,
        license_url: em.LicenseUrl?.value || null,
      };
    }
    for (const im of Object.values(images)) {
      const md = meta[im.file] || meta[im.file.replace(/_/g, ' ')] || {};
      Object.assign(im, md);
      im.credit = [md.author, md.license].filter(Boolean).join(' · ') || 'Wikimedia Commons — ver licença na página do ficheiro';
    }
    return { images };
  },
});
