#!/usr/bin/env node
// Arquivo da Imagem Astronómica do Dia (APOD): junta a imagem de cada dia (data/apod.json) a data/apod-archive.json.
// Se a API da NASA responder com dados válidos, preenche também os últimos 30 dias em falta.
// Não apaga entradas; mantém no máximo 500. Uso: node scripts/apod-archive.mjs
import { join } from 'node:path';
import { readJson, writeJson, http, isUrl, DATA } from './lib/feed.mjs';

const FILE = join(DATA, 'apod-archive.json');
const KEY = process.env.NASA_API_KEY || 'DEMO_KEY';
const arc = await readJson(FILE, { _meta: {}, entries: [] });
const byDate = new Map(arc.entries.map((e) => [e.date, e]));
const slim = (a) => ({
  date: a.date, title: String(a.title).trim(), media_type: a.media_type || 'image',
  url: a.media_type === 'video' ? (a.thumbnail_url || a.url) : a.url, video_url: a.media_type === 'video' ? (a.video_url || a.url) : null,
  copyright: a.copyright ? String(a.copyright).replace(/\s+/g, ' ').trim() : null,
  // domínio público só quando a API oficial da NASA não indica direitos; a página raspada pode não trazer o crédito
  pd: !a.copyright && (!a.tier || a.tier === 'api.nasa.gov'),
  page: a.page_url || null,
  explanation: a.explanation ? String(a.explanation).slice(0, 1500) : '',
  page_url: a.page_url && a.tier === 'science.nasa.gov' ? a.page_url : `https://apod.nasa.gov/apod/ap${a.date.slice(2).replace(/-/g, '')}.html`,
});
const ok = (a) => a && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && a.title && !/^NASA Science$/i.test(a.title.trim()) && (isUrl(a.url) || isUrl(a.thumbnail_url));

let added = 0;
const today = await readJson(join(DATA, 'apod.json'));
if (ok(today) && !byDate.has(today.date)) { byDate.set(today.date, slim(today)); added++; }
try {
  const start = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const list = await http(`https://api.nasa.gov/planetary/apod?api_key=${KEY}&start_date=${start}&thumbs=true`, { timeoutMs: 30000 });
  if (Array.isArray(list)) for (const a of list) if (ok(a) && !byDate.has(a.date)) { byDate.set(a.date, slim(a)); added++; }
} catch (e) { console.warn(`[apod-archive] API indisponível (${e.message}); só a imagem de hoje.`); }

const entries = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 500);
await writeJson(FILE, { _meta: { source: 'NASA · Astronomy Picture of the Day', source_url: 'https://apod.nasa.gov/apod/archivepix.html', updated: new Date().toISOString(), note: 'Imagens com "copyright" pertencem aos autores; o COSMOS só mostra a miniatura das imagens de domínio público e liga para a página original nas restantes.' }, entries });
console.log(`[apod-archive] ${entries.length} entradas (${added} novas)`);
