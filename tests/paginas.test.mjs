// Verifica as páginas próprias geradas por scripts/build-pages.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

execFileSync('node', ['scripts/build-pages.mjs'], { stdio: 'pipe' });
const J = (p) => JSON.parse(readFileSync(p, 'utf8'));
const corpos = J('data/curated/corpos.json').corpos;
const missoes = J('data/curated/missoes.json').missoes;
const sitemap = readFileSync('sitemap.xml', 'utf8');

function checkPage(path) {
  const f = path.replace(/^\//, '');
  assert.ok(existsSync(f), `falta ${f}`);
  const h = readFileSync(f, 'utf8');
  assert.match(h, /<link rel="canonical" href="https:\/\/cosmos-mzht\.onrender\.com\//, `${f} sem canonical`);
  assert.equal((h.match(/<h1[ >]/g) || []).length, 1, `${f} deve ter um só h1`);
  assert.ok(!/undefined|NaN|\[object Object\]/.test(h.replace(/<script[\s\S]*?<\/script>/g, '')), `${f} tem texto inválido`);
  assert.match(h, /<h2>Fontes<\/h2>/, `${f} sem fontes`);
  assert.ok(sitemap.includes(`<loc>https://cosmos-mzht.onrender.com${path}</loc>`), `${path} fora do sitemap`);
  return h;
}

test('cada corpo do Sistema Solar tem página com dados e fonte', () => {
  for (const c of corpos) {
    const h = checkPage(`/universo/${c.slug}.html`);
    assert.match(h, /BreadcrumbList/);
    if (c.diameter_km) assert.ok(h.includes('km'), c.slug);
  }
});

test('cada missão tem página com cronologia e estado', () => {
  for (const m of missoes) {
    assert.ok(['ativa', 'a-caminho', 'concluida', 'futura', 'incerta'].includes(m.status), `${m.slug}: estado inválido`);
    assert.ok(m.sources.length > 0 && m.sources.every((s) => /^https:\/\//.test(s.url)), `${m.slug}: fontes`);
    const h = checkPage(`/missoes/${m.slug}.html`);
    assert.match(h, /class="timeline"/);
  }
});

test('os corpos e missões ligados entre si existem', () => {
  const cs = new Set(corpos.map((c) => c.slug)), ms = new Set(missoes.map((m) => m.slug));
  for (const c of corpos) { if (c.parent) assert.ok(cs.has(c.parent), c.slug); if (c.mission) assert.ok(ms.has(c.mission), `${c.slug} → ${c.mission}`); }
  for (const m of missoes) for (const b of m.bodies || []) assert.ok(cs.has(b), `${m.slug} → ${b}`);
});

test('cada evento do calendário tem página e ficheiro .ics', () => {
  const ev = J('data/events.json');
  const total = ev.categories.reduce((n, c) => n + c.events.length, 0);
  const pages = readdirSync('eventos').filter((f) => f.endsWith('.html') && f !== 'index.html');
  assert.equal(pages.length, total);
  for (const f of pages.slice(0, 40)) {
    checkPage(`/eventos/${f}`);
    const ics = readFileSync(`eventos/${f.replace(/\.html$/, '.ics')}`, 'utf8');
    assert.match(ics, /BEGIN:VEVENT[\s\S]*DTSTART:\d{8}T\d{6}Z[\s\S]*BEGIN:VALARM/);
  }
});

test('índice de pesquisa e glossário', () => {
  const idx = J('data/search-index.json');
  assert.ok(idx.items.length >= corpos.length + missoes.length);
  assert.ok(idx.items.every((i) => i.title && (i.url || i.href)));
  const g = readFileSync('glossario/index.html', 'utf8');
  assert.ok(!/href="\/(universo|missoes|eventos|exoplanetas|asteroides|glossario|imagem-do-dia)\/"/.test(g), 'ligação com barra final (o Render não serve índices de pasta)');
  for (const t of J('data/curated/glossario.json').termos) assert.ok(g.includes(`id="${t.slug}"`), t.slug);
});
