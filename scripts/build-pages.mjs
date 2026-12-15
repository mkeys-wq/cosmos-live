// Gera páginas estáticas com endereço próprio (SEO, partilha e pesquisa):
//   /universo/<corpo>/   /missoes/<missão>/   /eventos/<evento>/   /exoplanetas/<planeta>/   /glossario/
// mais data/search-index.json e sitemap.xml. Corre na GitHub Action depois dos dados.
// Uso: node scripts/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://cosmos-mzht.onrender.com';
const TZ = 'Europe/Lisbon';
const read = (p) => { try { return JSON.parse(readFileSync(join(ROOT, p), 'utf8')); } catch { return null; } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const fmtDate = (iso, prec) => {
  const d = new Date(iso);
  if (isNaN(d)) return esc(iso);
  if (prec === 'mês' || prec === 'mes') return d.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric', timeZone: TZ });
  if (prec === 'dia' || prec === 'horas') return d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
  return d.toLocaleString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ }) + ' (hora de Portugal continental)';
};
const fmtLooseDate = (s) => {
  if (/^\d{4}$/.test(s)) return s;
  if (/^\d{4}-\d{2}$/.test(s)) return new Date(s + '-15T12:00:00Z').toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });
  return new Date(s + 'T12:00:00Z').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
};

const written = [];
// Versão de cada ficheiro estático (hash do conteúdo), para o browser não usar cópias antigas depois de uma publicação.
const vcache = {};
const ver = (rel) => { rel = rel.replace(/^\//, ''); if (!(rel in vcache)) { try { vcache[rel] = createHash('sha1').update(readFileSync(join(ROOT, rel))).digest('hex').slice(0, 10); } catch { vcache[rel] = ''; } } return vcache[rel] ? `/${rel}?v=${vcache[rel]}` : `/${rel}`; };
function write(rel, html) {
  const file = join(ROOT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const NAV = [['/#home', 'Início'], ['/#sistema-solar', 'Universo'], ['/#missoes', 'Exploração Espacial'], ['/#atmosfera', 'Atmosfera'], ['/#oceanos', 'Oceanos'],
  ['/#planeta', 'Planeta Terra'], ['/#academia', 'Academia'], ['/#calendario', 'Almanaque'], ['/#comunidade', 'Comunidade']];

function page({ path, title, description, crumbs, body, jsonld = [], active, ogType = 'article', scripts = [] }) {
  const url = SITE + path;
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) };
  const ld = [bc, ...jsonld].map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  written.push(path);
  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)} · COSMOS</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${ogType}"><meta property="og:site_name" content="COSMOS"><meta property="og:locale" content="pt_PT">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0B0D14">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${ver('/vendor/fonts/fonts.css')}">
<script src="${ver('/js/compat.js')}"></script>
<link rel="stylesheet" href="${ver('/css/paginas.css')}">
<link rel="stylesheet" href="${ver('/css/pesquisa.css')}">
<script>try{var p=JSON.parse(localStorage.getItem('cosmos.prefs')||'{}');if(p.mode)document.documentElement.dataset.theme=p.mode;if(p.reduceMotion)document.documentElement.classList.add('reduce-motion')}catch(e){}</script>
${ld}
</head>
<body>
<a class="skip" href="#conteudo">Saltar para o conteúdo</a>
<nav aria-label="Principal">
  <a class="brand" href="/#home" aria-label="COSMOS, página inicial"><span class="brand-dot"></span>COSMOS</a>
  <div class="nav-links" id="navLinks">${NAV.map(([h, n]) => `<a href="${h}"${n === active ? ' aria-current="true" class="active"' : ''}>${n}</a>`).join('')}</div>
  <button class="mobile-menu-toggle" id="menuToggle" aria-controls="navLinks" aria-expanded="false">Menu</button>
</nav>
<main id="conteudo" class="wrap">
  <div class="page-actions"><button type="button" class="pa-btn" id="paShare">Partilhar</button><button type="button" class="pa-btn" id="paFav" aria-pressed="false">☆ Guardar nos favoritos</button><span class="muted" id="paMsg" role="status"></span></div>
  <nav class="crumbs" aria-label="Caminho"><ol>${crumbs.map(([n, u], i) => i === crumbs.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`).join('')}</ol></nav>
${body}
</main>
<footer class="foot"><div class="wrap">
  <p><strong>COSMOS</strong> · O conhecimento do Universo, ao alcance de todos. <a href="/#fontes">Fontes e metodologia</a> · <a href="/#comunidade">Comunicar um erro</a></p>
  <p>Página gerada automaticamente a partir dos dados indicados em cada secção.</p>
</div></footer>
<script>document.getElementById('menuToggle').addEventListener('click',function(e){var o=document.getElementById('navLinks').classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',String(o))});</script>
<script>(function(){var t=document.title.replace(/ · COSMOS$/,''),u=location.pathname,m=document.getElementById('paMsg'),f=document.getElementById('paFav');
function L(){try{return JSON.parse(localStorage.getItem('cosmos.favoritos')||'[]')}catch(e){return[]}}function S(v){try{localStorage.setItem('cosmos.favoritos',JSON.stringify(v))}catch(e){}}
function st(){var on=L().some(function(x){return x.url===u});f.setAttribute('aria-pressed',String(on));f.textContent=on?'★ Nos favoritos':'☆ Guardar nos favoritos'}
f.addEventListener('click',function(){var l=L(),i=l.findIndex(function(x){return x.url===u});if(i>=0)l.splice(i,1);else l.unshift({type:'pagina',title:t,sub:(document.querySelector('.kicker')||{}).textContent||'',url:u,href:null,target:null});S(l.slice(0,40));st();m.textContent=i>=0?'Removido dos favoritos.':'Guardado. Vês os favoritos na pesquisa (Ctrl+K).'});
document.getElementById('paShare').addEventListener('click',function(){var d={title:t,url:location.href};if(navigator.share){navigator.share(d).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(location.href).then(function(){m.textContent='Ligação copiada.'},function(){m.textContent=location.href})}else{m.textContent=location.href}});st()})();</script>
<script src="${ver('/js/pesquisa.js')}" defer></script>
<script src="${ver('/js/vigia.js')}" defer></script>
${scripts.map((src) => `<script src="${ver(src)}" defer></script>`).join('\n')}
</body>
</html>
`;
}

const dl = (rows) => `<dl class="facts">${rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const sourcesBlock = (list, note) => `<section class="block"><h2>Fontes</h2><ul class="src">${list.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name || s.label)}</a></li>`).join('')}</ul>${note ? `<p class="muted">${note}</p>` : ''}</section>`;
const badge = (k, t) => `<span class="badge badge-${k}">${t}</span>`;

// ---------------------------------------------------------------- dados
const corposD = read('data/curated/corpos.json');
const missoesD = read('data/curated/missoes.json');
const glossD = read('data/curated/glossario.json');
const events = read('data/events.json');
const exo = read('data/exoplanets.json');
const corpos = corposD?.corpos || [];
const missoes = missoesD?.missoes || [];
const bySlug = Object.fromEntries(corpos.map((c) => [c.slug, c]));
const misBySlug = Object.fromEntries(missoes.map((m) => [m.slug, m]));
const index = [];
const addIdx = (o) => index.push(o);

const TYPE_LABEL = { estrela: 'Estrela', planeta: 'Planeta', 'planeta-anao': 'Planeta anão', lua: 'Lua', regiao: 'Região do Sistema Solar' };
const STATUS = { ativa: ['Ativa', 'ok'], 'a-caminho': ['A caminho', 'info'], concluida: ['Concluída', 'muted'], futura: ['Futura', 'info'], incerta: ['Estado por confirmar', 'warn'] };

// limpar páginas geradas antes (para não deixar eventos antigos órfãos)
for (const dir of ['universo', 'missoes', 'eventos', 'exoplanetas', 'glossario', 'asteroides', 'imagem-do-dia', 'sol', 'lancamentos', 'universo-profundo', 'laboratorio', 'astrofotografia']) if (existsSync(join(ROOT, dir))) rmSync(join(ROOT, dir), { recursive: true, force: true });

// ---------------------------------------------------------------- corpos
const REVIEW = (d) => `<p class="muted">Dados revistos a ${fmtLooseDate(d)}.</p>`;
for (const c of corpos) {
  const path = `/universo/${c.slug}.html`;
  const parent = c.parent ? bySlug[c.parent] : null;
  const moons = corpos.filter((x) => x.parent === c.slug);
  const mis = c.mission ? misBySlug[c.mission] : null;
  const related = missoes.filter((m) => (m.bodies || []).includes(c.slug));
  const kind = TYPE_LABEL[c.type] || 'Corpo';
  const facts = dl([
    ['Tipo', kind + (parent ? ` de <a href="/universo/${parent.slug}.html">${esc(parent.name)}</a>` : '')],
    ['Diâmetro', c.diameter_km ? `${nf(c.diameter_km, 1)} km` : null],
    ['Massa', c.mass && esc(c.mass)],
    ['Gravidade à superfície', c.gravity != null ? `${nf(c.gravity, 2)} m/s² (${nf(c.gravity / 9.81 * 100, 0)} % da terrestre)` : null],
    ['Temperatura', c.temp && esc(c.temp)],
    ['Rotação', c.rotation && esc(c.rotation)],
    [c.type === 'lua' ? 'Órbita' : 'Translação (ano)', c.year && esc(c.year)],
    ['Distância média ao Sol', c.distance_au != null ? (typeof c.distance_au === 'number' ? `${nf(c.distance_au, 3)} UA (${nf(c.distance_au * 149.6, 1)} milhões de km)` : `${esc(c.distance_au)} UA`) : null],
    [`Distância média a ${parent ? esc(parent.name) : ''}`, c.distance_km ? `${nf(c.distance_km)} km` : null],
    ['Luas conhecidas', c.moons && esc(c.moons)],
    ['Atmosfera', c.atmosphere && esc(c.atmosphere)],
    ['Composição', c.composition && esc(c.composition)],
    ['Idade', c.age && esc(c.age)],
  ]);
  const desc = `${c.name}: ${c.text}`.slice(0, 155);
  const body = `
<article class="entity">
  <header class="ent-head"><span class="kicker">${kind}${parent ? ' · ' + esc(parent.name) : ''}</span><h1>${esc(c.name)}</h1><p class="lede">${esc(c.text)}</p></header>
  <div class="grid2">
    <section class="block"><h2>Dados principais ${badge('ref', 'referência')}</h2>${facts}<p class="muted">Valores médios. ${c.type === 'planeta' || c.type === 'planeta-anao' ? 'UA = unidade astronómica, a distância média Terra–Sol.' : ''}</p></section>
    <div>
      ${c.curiosity ? `<section class="block callout"><h2>Sabias que…</h2><p>${esc(c.curiosity)}</p></section>` : ''}
      ${['planeta', 'lua'].includes(c.type) && ['mercurio', 'venus', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno', 'lua'].includes(c.slug) ? `<section class="block"><h2>Observar</h2><p>Vê a que horas e em que direção ${c.slug === 'lua' ? 'está a Lua' : 'está ' + esc(c.name)} esta noite, em qualquer lugar do mundo.</p><p><a class="btn" href="/#observar">Abrir o planeador de observação</a></p></section>` : ''}
      ${moons.length ? `<section class="block"><h2>Luas com página própria</h2><ul class="chips">${moons.map((m) => `<li><a href="/universo/${m.slug}.html">${esc(m.name)}</a></li>`).join('')}</ul></section>` : ''}
      ${related.length ? `<section class="block"><h2>Missões</h2><ul class="links">${related.map((m) => `<li><a href="/missoes/${m.slug}.html">${esc(m.name)}</a> <span class="muted">· ${esc(m.agency)} · ${STATUS[m.status][0]}</span></li>`).join('')}</ul></section>` : (mis ? `<section class="block"><h2>Missão</h2><p><a href="/missoes/${mis.slug}.html">${esc(mis.name)}</a></p></section>` : '')}
    </div>
  </div>
  ${sourcesBlock([c.source], REVIEW(corposD._meta.last_review).replace(/<\/?p[^>]*>/g, ''))}
</article>`;
  write(path.slice(1), page({ path, title: `${c.name} — ${kind.toLowerCase()}`, description: desc, active: 'Universo',
    crumbs: [['Início', '/'], ['Universo', '/universo/index.html'], [c.name, path]], body,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: c.name, description: desc, inLanguage: 'pt-PT', dateModified: corposD._meta.last_review, about: { '@type': 'Thing', name: c.name }, publisher: { '@type': 'Organization', name: 'COSMOS' } }] }));
  addIdx({ type: c.type === 'lua' ? 'lua' : c.type === 'planeta-anao' ? 'anao' : c.type === 'regiao' ? 'regiao' : c.type === 'estrela' ? 'estrela' : 'planeta', title: c.name, sub: kind + (parent ? ' de ' + parent.name : ''), url: path, keys: [c.composition, parent?.name].filter(Boolean).join(' ') });
}

// índice do Universo
{
  const groups = [['estrela', 'A estrela'], ['planeta', 'Planetas'], ['planeta-anao', 'Planetas anões'], ['lua', 'Luas principais'], ['regiao', 'Regiões']];
  const max = Math.max(...corpos.filter((c) => c.type === 'planeta').map((c) => c.diameter_km));
  const body = `<header class="ent-head"><span class="kicker">Universo</span><h1>O Sistema Solar, corpo a corpo</h1><p class="lede">O Sol, os oito planetas, os cinco planetas anões reconhecidos, as principais luas e as grandes regiões de pequenos corpos. Cada página tem os dados de referência e a fonte.</p></header>
  <section class="block"><h2>Planetas à escala (diâmetro)</h2><div class="scale" aria-label="Diâmetros dos planetas à mesma escala">${corpos.filter((c) => c.type === 'planeta').map((c) => `<a href="/universo/${c.slug}.html" class="scale-item"><span class="scale-dot" style="width:${Math.max(4, c.diameter_km / max * 140).toFixed(1)}px;height:${Math.max(4, c.diameter_km / max * 140).toFixed(1)}px"></span><span>${esc(c.name)}<br><small>${nf(c.diameter_km)} km</small></span></a>`).join('')}</div><p class="muted">Tamanhos à escala entre si; as distâncias não estão à escala.</p></section>
  ${groups.map(([t, n]) => `<section class="block"><h2>${n}</h2><ul class="cards">${corpos.filter((c) => c.type === t).map((c) => `<li><a href="/universo/${c.slug}.html"><strong>${esc(c.name)}</strong><span>${c.diameter_km ? nf(c.diameter_km, 1) + ' km' : esc(c.distance_au) + ' UA'}${c.parent ? ' · ' + esc(bySlug[c.parent]?.name) : ''}</span></a></li>`).join('')}</ul></section>`).join('')}
  <section class="block"><h2>Para lá do Sistema Solar</h2><p><a href="/exoplanetas/index.html">Catálogo de exoplanetas</a> · <a href="/glossario/index.html">Glossário</a></p></section>`;
  write('universo/index.html', page({ path: '/universo/index.html', title: 'O Sistema Solar, corpo a corpo', description: 'Dados de referência do Sol, planetas, planetas anões, luas e regiões do Sistema Solar, com fontes da NASA.', crumbs: [['Início', '/'], ['Universo', '/universo/index.html']], body, active: 'Universo', ogType: 'website' }));
}

// ---------------------------------------------------------------- missões
for (const m of missoes) {
  const path = `/missoes/${m.slug}.html`;
  const [st, stc] = STATUS[m.status] || ['', 'muted'];
  const now = new Date().toISOString().slice(0, 10);
  const tl = m.timeline.map((t) => `<li class="${t.date > now ? 'future' : 'past'}"><time datetime="${esc(t.date)}">${fmtLooseDate(t.date)}</time><span>${esc(t.text)}</span>${t.date > now ? ' ' + badge('prev', 'previsto') : ''}</li>`).join('');
  const bodies = (m.bodies || []).map((b) => bySlug[b]).filter(Boolean);
  const desc = m.summary.slice(0, 155);
  const body = `
<article class="entity">
  <header class="ent-head"><span class="kicker">${esc(m.agency)} · ${esc({ sonda: 'Sonda', rover: 'Rover', telescopio: 'Telescópio espacial', tripulada: 'Missão tripulada' }[m.kind] || 'Missão')}</span><h1>${esc(m.name)}</h1>
    <p class="status status-${stc}">${st}</p><p class="lede">${esc(m.summary)}</p></header>
  <div class="grid2">
    <section class="block"><h2>Cronologia</h2><ol class="timeline">${tl}</ol></section>
    <div>
      <section class="block">${dl([['Agência', esc(m.agency)], ['Lançamento', fmtLooseDate(m.launch)], ['Destino', esc(m.target)], ['Estado', st]])}</section>
      ${m.live ? `<section class="block"><h2>Distância agora</h2><p class="live" data-probe="${esc(m.live)}">A carregar…</p><p class="muted">Calculada a partir das efemérides do JPL Horizons, atualizadas diariamente pelo COSMOS.</p></section>` : ''}
      <section class="block"><h2>Instrumentos</h2><ul class="links">${m.instruments.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>
      <section class="block"><h2>Descobertas e resultados</h2><ul class="links">${m.findings.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>
      ${bodies.length ? `<section class="block"><h2>Corpos estudados</h2><ul class="chips">${bodies.map((b) => `<li><a href="/universo/${b.slug}.html">${esc(b.name)}</a></li>`).join('')}</ul></section>` : ''}
    </div>
  </div>
  ${sourcesBlock(m.sources, `Estado verificado a ${fmtLooseDate(missoesD._meta.last_review)}.`)}
</article>
${m.live ? `<script>fetch('/data/probes.json').then(function(r){return r.json()}).then(function(d){var el=document.querySelector('[data-probe]');var k=el.dataset.probe;var p=(d.probes||[]).find(function(x){return (x.key||x.id||'').toString().toLowerCase().replace(/[^a-z0-9]/g,'')===k});if(!p){el.textContent='Sem dados recentes.';return}var km=p.dist_earth_km||p.distance_km;el.innerHTML=km?(Math.round(km/1e6).toLocaleString('pt-PT')+' milhões de km da Terra · a luz demora '+(km/299792.458/3600).toLocaleString('pt-PT',{maximumFractionDigits:1})+' h'):'Sem dados recentes.'}).catch(function(){document.querySelector('[data-probe]').textContent='Dados indisponíveis de momento.'});</script>` : ''}`;
  write(path.slice(1), page({ path, title: `${m.name} — missão ${m.agency.split(' ·')[0]}`, description: desc, active: 'Exploração Espacial',
    crumbs: [['Início', '/'], ['Missões', '/missoes/index.html'], [m.name, path]], body,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: m.name, description: desc, inLanguage: 'pt-PT', dateModified: missoesD._meta.last_review, publisher: { '@type': 'Organization', name: 'COSMOS' } }] }));
  addIdx({ type: 'missao', title: m.name, sub: `${m.agency} · ${st}`, url: path, keys: [m.target, m.kind, m.agency].join(' ') });
}
{
  const order = ['ativa', 'a-caminho', 'incerta', 'futura', 'concluida'];
  const names = { ativa: 'Ativas', 'a-caminho': 'A caminho do destino', incerta: 'Estado por confirmar', futura: 'Futuras', concluida: 'Concluídas e históricas' };
  const agencies = [...new Set(missoes.flatMap((m) => m.agency.split(' · ')))].sort();
  const body = `<header class="ent-head"><span class="kicker">Exploração espacial</span><h1>Base de dados de missões</h1><p class="lede">${missoes.length} missões de ${agencies.filter((a) => ['NASA', 'ESA', 'JAXA', 'CNSA', 'ISRO', 'CSA', 'ASI'].includes(a)).join(', ')} e parceiros, com cronologia, instrumentos, resultados e fontes. O estado de cada missão foi verificado em fontes oficiais.</p></header>
  <div class="filters" role="group" aria-label="Filtrar por agência"><button type="button" aria-pressed="true" data-f="">Todas</button>${['NASA', 'ESA', 'JAXA', 'CNSA', 'ISRO'].map((a) => `<button type="button" aria-pressed="false" data-f="${a}">${a}</button>`).join('')}</div>
  ${order.filter((o) => missoes.some((m) => m.status === o)).map((o) => `<section class="block"><h2>${names[o]}</h2><ul class="cards">${missoes.filter((m) => m.status === o).map((m) => `<li data-ag="${esc(m.agency)}"><a href="/missoes/${m.slug}.html"><strong>${esc(m.name)}</strong><span>${esc(m.agency)} · ${fmtLooseDate(m.launch).replace(/^\d+ de /, '')}</span><span class="muted">${esc(m.target)}</span></a></li>`).join('')}</ul></section>`).join('')}
  <script>document.querySelectorAll('.filters button').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.filters button').forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});var f=b.dataset.f;document.querySelectorAll('[data-ag]').forEach(function(li){li.hidden=!!f&&li.dataset.ag.split(' · ').indexOf(f)<0})})});</script>`;
  write('missoes/index.html', page({ path: '/missoes/index.html', title: 'Base de dados de missões espaciais', description: 'Missões ativas, a caminho e históricas da NASA, ESA, JAXA, CNSA e ISRO, com cronologia, instrumentos e fontes.', crumbs: [['Início', '/'], ['Missões', '/missoes/index.html']], body, active: 'Exploração Espacial', ogType: 'website' }));
}

// ---------------------------------------------------------------- eventos
const evPaths = [];
if (events?.categories) {
  const used = new Set();
  for (const cat of events.categories) {
    cat.events.forEach((ev, i) => {
      let slug = `${ev.date.slice(0, 10)}-${slugify(ev.title)}`;
      if (used.has(slug)) slug += '-' + cat.key;
      used.add(slug);
      const path = `/eventos/${slug}.html`;
      evPaths.push({ ev, cat, i, slug, path });
    });
  }
  const now = Date.now();
  for (const { ev, cat, i, path } of evPaths) {
    const past = new Date(ev.date).getTime() < now;
    const kindBadge = ev.method === 'calculo' ? badge('calc', 'cálculo') : ev.method === 'feed' ? badge('per', 'fonte oficial') : badge('ref', 'curado');
    const cities = (ev.cities || []).length ? `<section class="block"><h2>Em Portugal</h2><table class="tbl"><thead><tr><th scope="col">Local</th><th scope="col">Tipo</th><th scope="col">Início</th><th scope="col">Máximo</th><th scope="col">Fim</th><th scope="col">Sol coberto</th></tr></thead><tbody>${ev.cities.map((c) => `<tr><th scope="row">${esc(c.city)}</th><td>${esc(c.kind)}</td>${['begin', 'peak', 'end'].map((k) => `<td>${c[k] ? new Date(c[k]).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: c.city === 'Funchal' ? 'Atlantic/Madeira' : c.city === 'Ponta Delgada' ? 'Atlantic/Azores' : TZ }) : '—'}</td>`).join('')}<td>${c.obscuration != null ? nf(c.obscuration * 100, 0) + ' %' : '—'}</td></tr>`).join('')}</tbody></table><p class="muted">Horas locais de cada cidade.</p></section>` : '';
    const equip = { eclipses: (ev.title || '').toLowerCase().includes('solar') ? 'Óculos ou filtro solar certificado ISO 12312-2. Nunca olhes para o Sol sem proteção, nem através de binóculos ou telescópio sem filtro frontal próprio.' : 'A olho nu. Binóculos mostram melhor a cor da Lua.', meteoros: 'A olho nu, deitado, longe das luzes, com 20 a 30 minutos para os olhos se adaptarem. Binóculos e telescópio não ajudam.', luas: 'A olho nu ou binóculos.', planetas: 'A olho nu; binóculos ou um pequeno telescópio mostram mais detalhe (luas de Júpiter, anéis de Saturno).', estacoes: 'Nenhum: é um momento astronómico, não um fenómeno visível.', cometas: 'Depende do brilho: binóculos ou telescópio para a maioria dos cometas e asteroides.', missoes: 'Nenhum. Alguns lançamentos têm transmissão em direto pela agência.' }[cat.key];
    const desc = `${ev.title} — ${fmtDate(ev.date, ev.precision).replace(' (hora de Portugal continental)', '')}. ${ev.short || ''}`.slice(0, 155);
    const icsDate = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//COSMOS//Calendario celeste//PT', 'BEGIN:VEVENT', `UID:${path.replace(/\//g, '')}@cosmos`, `DTSTAMP:${icsDate(ev.date)}`, `DTSTART:${icsDate(ev.date)}`, `DTEND:${icsDate(new Date(ev.date).getTime() + 3600e3)}`, `SUMMARY:${ev.title.replace(/[,;]/g, '\\$&')}`, `DESCRIPTION:${(ev.short || '').replace(/[,;]/g, '\\$&')} ${SITE}${path}`, `URL:${SITE}${path}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${ev.title.replace(/[,;]/g, '\\$&')} daqui a 1 hora`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    write(path.slice(1).replace(/\.html$/, '.ics'), ics);
    const same = evPaths.filter((x) => x.cat.key === cat.key && x.path !== path && new Date(x.ev.date).getTime() > Math.max(now, new Date(ev.date).getTime())).sort((x, y) => new Date(x.ev.date) - new Date(y.ev.date)).slice(0, 5);
    const body = `
<article class="entity">
  <header class="ent-head"><span class="kicker">${esc(cat.name)}${past ? ' · já aconteceu' : ''}</span><h1>${esc(ev.title)}</h1>
    <p class="when"><time datetime="${esc(ev.date)}">${fmtDate(ev.date, ev.precision)}</time> ${kindBadge}</p>
    ${ev.short ? `<p class="lede">${esc(ev.short)}</p>` : ''}</header>
  <div class="grid2">
    <div>
      <section class="block"><h2>O que acontece</h2><p>${esc(ev.description)}</p></section>
      ${cities}
      ${ev.map_url ? `<section class="block"><h2>Mapa de visibilidade</h2><p><a href="${esc(ev.map_url)}" target="_blank" rel="noopener">Mapa interativo da NASA (Fred Espenak)</a> com a faixa de visibilidade em todo o mundo.</p></section>` : ''}
    </div>
    <div>
      <section class="block">${dl([['Data', fmtDate(ev.date, ev.precision)], ['Precisão', esc(ev.precision || '')], ['Visível de Portugal', ev.visibleFromPT == null ? null : ev.visibleFromPT ? 'Sim' : 'Não'], ['Locais', ev.location && esc(ev.location)], ['Intensidade', ev.magnitude && esc(ev.magnitude)], ['Método', ev.method === 'calculo' ? `Cálculo astronómico (${esc(ev.source)})` : esc(ev.source || '')]])}</section>
      ${equip ? `<section class="block"><h2>Equipamento</h2><p>${esc(equip)}</p></section>` : ''}
      ${past ? '' : `<section class="block"><h2>Lembrete</h2><p><a class="btn" href="${path.replace(/\.html$/, '.ics')}" download>Adicionar ao calendário (.ics)</a></p><p class="muted">Inclui um alarme 1 hora antes. Funciona no Google Calendar, Apple e Outlook.</p></section>`}
      ${same.length ? `<section class="block"><h2>A seguir em ${esc(cat.name)}</h2><ul class="links">${same.map((x) => `<li><a href="${x.path}">${esc(x.ev.title)}</a> <span class="muted">· ${new Date(x.ev.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })}</span></li>`).join('')}</ul></section>` : ''}
    </div>
  </div>
  ${sourcesBlock([...(ev.references || []), ev.sourceUrl ? { name: ev.source, url: ev.sourceUrl } : null, ev.link && !(ev.references || []).some((r) => r.url === ev.link) ? { name: 'Mais informação', url: ev.link } : null].filter(Boolean).filter((s, k, a) => a.findIndex((x) => x.url === s.url) === k), `Gerado a partir do calendário COSMOS (${esc(events._meta.engine)}, observador de referência ${esc(events._meta.reference_observer)}). <a href="/#calendario/${cat.key}/${i}">Ver no calendário interativo</a>.`)}
</article>`;
    write(path.slice(1), page({ path, title: `${ev.title} · ${new Date(ev.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })}`, description: desc, active: 'Almanaque',
      crumbs: [['Início', '/'], ['Calendário', '/eventos/index.html'], [cat.name, `/eventos/index.html#${cat.key}`], [ev.title, path]], body,
      jsonld: [{ '@context': 'https://schema.org', '@type': 'Event', name: ev.title, startDate: ev.date, description: ev.short || ev.description?.slice(0, 200), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: ev.location || 'Céu visível de Portugal', address: { '@type': 'PostalAddress', addressCountry: 'PT' } }, organizer: { '@type': 'Organization', name: 'COSMOS', url: SITE } }] }));
    addIdx({ type: 'evento', title: ev.title, sub: `${cat.name} · ${new Date(ev.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })}`, url: path, when: ev.date, keys: [(ev.tags || []).join(' '), ev.short].join(' ') });
  }
  // índice de eventos
  const upcoming = (k) => evPaths.filter((x) => x.cat.key === k && new Date(x.ev.date).getTime() >= now - 864e5).sort((x, y) => new Date(x.ev.date) - new Date(y.ev.date));
  const body = `<header class="ent-head"><span class="kicker">Almanaque</span><h1>Calendário celeste</h1><p class="lede">Todos os acontecimentos calculados para Portugal nos próximos anos, cada um com página própria, horários e fontes. Para vistas por mês e filtros, usa o <a href="/#calendario">calendário interativo</a>.</p></header>
  <nav class="toc" aria-label="Categorias"><ul class="chips">${events.categories.map((c) => `<li><a href="#${c.key}">${esc(c.name)} <span class="muted">${upcoming(c.key).length}</span></a></li>`).join('')}</ul></nav>
  ${events.categories.map((c) => `<section class="block" id="${c.key}"><h2>${esc(c.name)}</h2><p class="muted">${esc(c.description || c.tagline || '')}</p><ul class="evlist">${upcoming(c.key).map((x) => `<li><time datetime="${esc(x.ev.date)}">${new Date(x.ev.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })}</time><a href="${x.path}">${esc(x.ev.title)}</a><span class="muted">${esc(x.ev.short || '')}</span></li>`).join('') || '<li class="muted">Sem acontecimentos futuros nesta janela.</li>'}</ul></section>`).join('')}`;
  write('eventos/index.html', page({ path: '/eventos/index.html', title: 'Calendário celeste para Portugal', description: 'Eclipses, chuvas de meteoros, luas cheias, planetas, estações, missões e asteroides, calculados para Portugal, cada um com página própria.', crumbs: [['Início', '/'], ['Calendário', '/eventos/index.html']], body, active: 'Almanaque', ogType: 'website' }));
}

// ---------------------------------------------------------------- glossário
if (glossD) {
  const terms = [...glossD.termos].sort((a, b) => a.term.localeCompare(b.term, 'pt'));
  const letters = [...new Set(terms.map((t) => t.term[0].normalize('NFD')[0].toUpperCase()))];
  const body = `<header class="ent-head"><span class="kicker">Academia</span><h1>Glossário</h1><p class="lede">${terms.length} termos de astronomia e ciências do espaço, explicados em português simples.</p></header>
  <nav class="toc" aria-label="Letras"><ul class="chips">${letters.map((l) => `<li><a href="#letra-${l}">${l}</a></li>`).join('')}</ul></nav>
  ${letters.map((l) => `<section class="block" id="letra-${l}"><h2>${l}</h2><dl class="gloss">${terms.filter((t) => t.term[0].normalize('NFD')[0].toUpperCase() === l).map((t) => `<div id="${t.slug}"><dt>${esc(t.term)}</dt><dd>${esc(t.def)}</dd></div>`).join('')}</dl></section>`).join('')}
  <p class="muted">Revisto a ${fmtLooseDate(glossD._meta.last_review)}. Encontraste um erro? <a href="/#comunidade">Diz-nos</a>.</p>`;
  write('glossario/index.html', page({ path: '/glossario/index.html', title: 'Glossário de astronomia', description: 'Termos de astronomia e ciências do espaço explicados em português: magnitude, azimute, eclíptica, oposição, índice Kp e mais.', crumbs: [['Início', '/'], ['Glossário', '/glossario/index.html']], body, active: 'Academia', ogType: 'website',
    jsonld: [{ '@context': 'https://schema.org', '@type': 'DefinedTermSet', name: 'Glossário COSMOS', inLanguage: 'pt-PT', hasDefinedTerm: terms.map((t) => ({ '@type': 'DefinedTerm', name: t.term, description: t.def, url: `${SITE}/glossario/index.html#${t.slug}` })) }] }));
  terms.forEach((t) => addIdx({ type: 'conceito', title: t.term, sub: t.def.slice(0, 80) + '…', url: `/glossario/index.html#${t.slug}`, keys: t.def }));
}

// ---------------------------------------------------------------- exoplanetas
if (exo?.planets?.length) {
  const P = exo.planets;
  const fx = (v, d = 2) => v == null ? '—' : nf(v, d);
  const method = (m) => ({ Transit: 'Trânsito', 'Radial Velocity': 'Velocidade radial', Imaging: 'Imagem direta', Microlensing: 'Microlente gravitacional', 'Transit Timing Variations': 'Variação do tempo de trânsito', 'Eclipse Timing Variations': 'Variação do tempo de eclipse', 'Orbital Brightness Modulation': 'Modulação de brilho orbital', Astrometry: 'Astrometria', 'Pulsar Timing': 'Temporização de pulsar', 'Pulsation Timing Variations': 'Variação de pulsação', 'Disk Kinematics': 'Cinemática do disco' }[m] || m);
  for (const p of P.filter((x) => x.featured)) {
    const path = `/exoplanetas/${slugify(p.name)}.html`;
    const desc = `${p.name}: exoplaneta a ${fx(p.dist_ly, 0)} anos-luz, descoberto em ${p.year} por ${method(p.method).toLowerCase()}.`;
    const body = `<article class="entity"><header class="ent-head"><span class="kicker">Exoplaneta · ${esc(p.host)}</span><h1>${esc(p.name)}</h1><p class="lede">${esc(p.note || `Orbita a estrela ${p.host}, a ${fx(p.dist_ly, 0)} anos-luz da Terra.`)}</p></header>
    <section class="block"><h2>Dados ${badge('per', 'NASA Exoplanet Archive')}</h2>${dl([['Estrela', esc(p.host)], ['Distância', p.dist_ly != null ? `${fx(p.dist_ly, 1)} anos-luz (${fx(p.dist_pc, 2)} parsecs)` : null], ['Raio', p.radius_e != null ? `${fx(p.radius_e)} × Terra` : null], ['Massa', p.mass_e != null ? `${fx(p.mass_e)} × Terra` + (p.mass_e > 50 ? ` (${fx(p.mass_e / 317.8)} × Júpiter)` : '') : null], ['Período orbital', p.period_d != null ? `${fx(p.period_d, p.period_d < 10 ? 3 : 1)} dias` : null], ['Temperatura de equilíbrio', p.teq_k != null ? `${fx(p.teq_k, 0)} K (${fx(p.teq_k - 273.15, 0)} °C)` : null], ['Método de deteção', method(p.method)], ['Ano da descoberta', p.year], ['Instalação', p.facility && esc(p.facility)]])}<p class="muted">Valores do conjunto de parâmetros por omissão do arquivo. "—" quando a medição não existe. A temperatura de equilíbrio é calculada, não medida.</p></section>
    ${sourcesBlock([{ name: 'NASA Exoplanet Archive · ' + p.name, url: `https://exoplanetarchive.ipac.caltech.edu/overview/${encodeURIComponent(p.name)}` }], `Dados atualizados ${new Date(exo._meta.fetched_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}. Este trabalho usa o NASA Exoplanet Archive, operado pelo Caltech com financiamento da NASA.`)}</article>`;
    write(path.slice(1), page({ path, title: `${p.name} — exoplaneta`, description: desc, crumbs: [['Início', '/'], ['Exoplanetas', '/exoplanetas/index.html'], [p.name, path]], body, active: 'Universo' }));
    addIdx({ type: 'exoplaneta', title: p.name, sub: `Exoplaneta · ${p.host} · ${fx(p.dist_ly, 0)} anos-luz`, url: path, keys: p.host });
  }
  const body = `<header class="ent-head"><span class="kicker">Universo profundo</span><h1>Catálogo de exoplanetas</h1><p class="lede">${nf(exo.total)} planetas confirmados à volta de outras estrelas, segundo o NASA Exoplanet Archive. Pesquisa, ordena e compara.</p></header>
  <section class="block"><div class="exo-tools"><label>Pesquisar <input type="search" id="exoQ" placeholder="Ex.: TRAPPIST, Kepler-186, Proxima"></label>
    <label>Método <select id="exoM"><option value="">Todos</option>${[...new Set(P.map((p) => p.method))].sort().map((m) => `<option value="${esc(m)}">${esc(method(m))}</option>`).join('')}</select></label>
    <label><input type="checkbox" id="exoHab"> Só tamanho terrestre (0,5 a 1,6 × Terra)</label></div>
    <p class="muted" id="exoN" role="status"></p>
    <div class="tbl-wrap" tabindex="0" role="region" aria-label="Tabela de exoplanetas"><table class="tbl" id="exoT"><thead><tr>
      <th scope="col"><button type="button" data-k="name">Planeta</button></th><th scope="col"><button type="button" data-k="host">Estrela</button></th><th scope="col"><button type="button" data-k="dist_ly">Distância (anos-luz)</button></th><th scope="col"><button type="button" data-k="radius_e">Raio (Terra)</button></th><th scope="col"><button type="button" data-k="mass_e">Massa (Terra)</button></th><th scope="col"><button type="button" data-k="period_d">Período (dias)</button></th><th scope="col">Método</th><th scope="col"><button type="button" data-k="year">Ano</button></th></tr></thead><tbody></tbody></table></div>
    <p class="muted">Mostra os primeiros 200 resultados. Raio e massa em múltiplos da Terra; "—" quando não medido.</p></section>
  <section class="block"><h2>Em destaque</h2><ul class="cards">${P.filter((p) => p.featured).map((p) => `<li><a href="/exoplanetas/${slugify(p.name)}.html"><strong>${esc(p.name)}</strong><span>${fx(p.dist_ly, 0)} anos-luz · ${esc(method(p.method))}</span></a></li>`).join('')}</ul></section>
  ${sourcesBlock([{ name: 'NASA Exoplanet Archive', url: 'https://exoplanetarchive.ipac.caltech.edu/' }], `Atualizado ${new Date(exo._meta.fetched_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}. Este trabalho usa o NASA Exoplanet Archive, operado pelo Caltech com financiamento da NASA.`)}
  <script>
  (function(){var M=${JSON.stringify(Object.fromEntries([...new Set(P.map((p) => p.method))].map((m) => [m, method(m)])))};var feat=${JSON.stringify(Object.fromEntries(P.filter((p) => p.featured).map((p) => [p.name, slugify(p.name)])))};
  var D=[],key='dist_ly',dir=1;function f(v,d){return v==null?'—':Number(v).toLocaleString('pt-PT',{maximumFractionDigits:d})}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function draw(){var q=document.getElementById('exoQ').value.toLowerCase().trim(),m=document.getElementById('exoM').value,h=document.getElementById('exoHab').checked;
   var r=D.filter(function(p){return(!q||p.name.toLowerCase().indexOf(q)>=0||p.host.toLowerCase().indexOf(q)>=0)&&(!m||p.method===m)&&(!h||(p.radius_e>=.5&&p.radius_e<=1.6))});
   r.sort(function(a,b){var x=a[key],y=b[key];if(x==null)return 1;if(y==null)return -1;return(x>y?1:x<y?-1:0)*dir});
   document.getElementById('exoN').textContent=r.length.toLocaleString('pt-PT')+' planetas';
   document.querySelector('#exoT tbody').innerHTML=r.slice(0,200).map(function(p){var n=feat[p.name]?'<a href="/exoplanetas/'+feat[p.name]+'.html">'+esc(p.name)+'</a>':'<a href="https://exoplanetarchive.ipac.caltech.edu/overview/'+encodeURIComponent(p.name)+'" target="_blank" rel="noopener">'+esc(p.name)+'</a>';
    return '<tr><th scope="row">'+n+'</th><td>'+esc(p.host)+'</td><td>'+f(p.dist_ly,1)+'</td><td>'+f(p.radius_e,2)+'</td><td>'+f(p.mass_e,1)+'</td><td>'+f(p.period_d,2)+'</td><td>'+esc(M[p.method]||p.method)+'</td><td>'+p.year+'</td></tr>'}).join('')}
  document.querySelectorAll('#exoT th button').forEach(function(b){b.addEventListener('click',function(){if(key===b.dataset.k)dir=-dir;else{key=b.dataset.k;dir=1}document.querySelectorAll('#exoT th').forEach(function(th){th.removeAttribute('aria-sort')});b.parentNode.setAttribute('aria-sort',dir>0?'ascending':'descending');draw()})});
  ['exoQ','exoM','exoHab'].forEach(function(id){document.getElementById(id).addEventListener('input',draw)});
  fetch('/data/exoplanets.json').then(function(r){return r.json()}).then(function(d){D=d.planets;draw()}).catch(function(){document.getElementById('exoN').textContent='Não foi possível carregar o catálogo.'});})();
  </script>`;
  write('exoplanetas/index.html', page({ path: '/exoplanetas/index.html', title: 'Catálogo de exoplanetas', description: `${nf(exo.total)} exoplanetas confirmados, com estrela, distância, raio, massa, período e método de deteção, a partir do NASA Exoplanet Archive.`, crumbs: [['Início', '/'], ['Universo', '/universo/index.html'], ['Exoplanetas', '/exoplanetas/index.html']], body, active: 'Universo', ogType: 'website' }));
  addIdx({ type: 'pagina', title: 'Catálogo de exoplanetas', sub: `${nf(exo.total)} planetas confirmados`, url: '/exoplanetas/index.html', keys: 'exoplanetas planetas extrassolares kepler tess' });
}

// ---------------------------------------------------------------- asteroides
const ca = read('data/close-approaches.json');
const sb = read('data/small-bodies.json');
if (ca?.approaches?.length) {
  const orbits = sb?.orbits || {};
  const sentry = sb?.sentry || [];
  const sentrySet = new Set(sentry.map((x) => x.des));
  const KIND = { APO: 'Apolo (cruza a órbita da Terra, por fora)', ATE: 'Aten (cruza a órbita da Terra, por dentro)', AMO: 'Amor (aproxima-se sem cruzar)', IEO: 'Atira (sempre dentro da órbita da Terra)' };
  const torino = (t) => t == null ? '—' : t === 0 ? '0 · sem perigo' : t === 1 ? '1 · normal (risco muito improvável)' : `${t} · merece atenção dos astrónomos`;
  const orbitSvg = (o, label) => {
    // Vista de cima do plano da eclíptica (a inclinação é ignorada: é uma simplificação).
    const S = 150, maxR = Math.max(1.6, Math.min(o.ad || 3, 4.5)), k = (S - 12) / maxR;
    const varpi = ((o.om || 0) + (o.w || 0)) * Math.PI / 180;
    const pts = [];
    for (let i = 0; i <= 180; i++) { const nu = i / 180 * 2 * Math.PI; const r = o.a * (1 - o.e * o.e) / (1 + o.e * Math.cos(nu)); if (r > maxR * 1.6) continue; pts.push([S + k * r * Math.cos(nu + varpi), S - k * r * Math.sin(nu + varpi)]); }
    const ring = (r, c, d) => `<circle cx="${S}" cy="${S}" r="${(k * r).toFixed(1)}" fill="none" stroke="${c}" stroke-width="1" ${d ? 'stroke-dasharray="3 4"' : ''}/>`;
    return `<svg viewBox="0 0 ${2 * S} ${2 * S}" class="orbit" role="img" aria-label="Órbita de ${esc(label)} vista de cima, comparada com as órbitas de Vénus, Terra e Marte">
      <rect width="100%" height="100%" fill="#05070d"/>${ring(0.723, '#e2c38f55', true)}${ring(1, '#7BB4E3', false)}${ring(1.524, '#C1440E88', true)}
      <circle cx="${S}" cy="${S}" r="5" fill="#FFD27A"/><polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#E8975E" stroke-width="1.8"/>
      <text x="${S + k + 4}" y="${S - 4}" fill="#7BB4E3" font-size="10">Terra</text><text x="${S + k * 1.524 + 4}" y="${S + 12}" fill="#C1440E" font-size="10">Marte</text></svg>`;
  };
  const rows = ca.approaches.filter((a) => new Date(a.date) > Date.now() - 864e5);
  for (const a of rows) {
    const o = orbits[a.designation]; if (!o) continue;
    const slug = slugify(a.designation), path = `/asteroides/${slug}.html`;
    const desc = `${a.designation}: asteroide que passa a ${nf(a.dist_ld, 2)} distâncias lunares da Terra a ${new Date(a.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ })}, sem risco de colisão.`;
    const inSentry = sentrySet.has(a.designation.replace(/^\(|\)$/g, ''));
    const body = `<article class="entity"><header class="ent-head"><span class="kicker">Asteroide próximo da Terra${o.pha ? ' · potencialmente perigoso' : ''}</span><h1>${esc(a.designation)}</h1>
      <p class="lede">Passa a ${nf(a.dist_km)} km da Terra (${nf(a.dist_ld, 2)} vezes a distância da Lua) a ${fmtDate(a.date, 'minuto')}. ${inSentry ? 'Está na lista de vigilância Sentry da NASA; vê a classificação de risco abaixo.' : 'Não há qualquer risco de colisão nesta passagem.'}</p></header>
    <div class="grid2"><section class="block"><h2>Aproximação ${badge('prev', 'previsão')}</h2>${dl([['Data', fmtDate(a.date, 'minuto')], ['Distância', `${nf(a.dist_km)} km · ${nf(a.dist_ld, 2)} distâncias lunares`], ['Velocidade relativa', `${nf(a.v_rel_kms, 1)} km/s (${nf(a.v_rel_kms * 3600)} km/h)`], ['Diâmetro estimado', `${esc(a.diameter_label)} (a partir do brilho; o tamanho real depende da refletividade)`], ['Magnitude absoluta (H)', nf(a.h, 1)]])}</section>
    <section class="block"><h2>Órbita ${badge('ref', 'NASA/JPL SBDB')}</h2>${orbitSvg(o, a.designation)}${dl([['Classe', esc(KIND[o.class_code] || o.kind || '—')], ['Semieixo maior', `${nf(o.a, 3)} UA`], ['Excentricidade', nf(o.e, 3)], ['Inclinação', `${nf(o.i, 2)}°`], ['Periélio / afélio', `${nf(o.q, 3)} / ${nf(o.ad, 3)} UA`], ['Período orbital', o.per_d ? `${nf(o.per_d, 0)} dias (${nf(o.per_d / 365.25, 2)} anos)` : null], ['Distância mínima entre órbitas (MOID)', o.moid_au != null ? `${nf(o.moid_au, 4)} UA (${nf(o.moid_au * 149597870.7)} km)` : null], ['Potencialmente perigoso (PHA)', o.pha ? 'Sim: maior que ~140 m e órbita a menos de 0,05 UA da terrestre. É uma categoria de vigilância, não uma previsão de impacto.' : 'Não']])}<p class="muted">Vista de cima do plano da órbita da Terra; a inclinação não está representada.</p></section></div>
    ${sourcesBlock([{ name: `NASA/JPL Small-Body Database · ${a.designation}`, url: `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(a.designation)}` }, { name: 'NASA/JPL CNEOS · aproximações à Terra', url: 'https://cneos.jpl.nasa.gov/ca/' }], 'Dados atualizados diariamente pelo COSMOS.')}</article>`;
    write(path.slice(1), page({ path, title: `Asteroide ${a.designation}`, description: desc, crumbs: [['Início', '/'], ['Asteroides', '/asteroides/index.html'], [a.designation, path]], body, active: 'Universo' }));
    addIdx({ type: 'asteroide', title: a.designation, sub: `Passa a ${nf(a.dist_ld, 1)} distâncias lunares · ${new Date(a.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })}`, url: path, keys: 'asteroide aproximação neo' });
  }
  const body = `<header class="ent-head"><span class="kicker">Pequenos corpos</span><h1>Asteroides e cometas próximos da Terra</h1>
    <p class="lede">Os objetos que vão passar perto da Terra nos próximos anos e os que a NASA vigia por terem uma probabilidade, quase sempre minúscula, de impacto num futuro distante.</p></header>
  <section class="block callout"><h2>Aproximação não é colisão</h2><p>Uma "aproximação" é uma passagem a menos de 0,05 UA (cerca de 19 vezes a distância da Lua). Nenhum dos objetos listados vai colidir com a Terra nestas passagens. O risco de impacto é avaliado à parte pelo sistema Sentry da NASA, com a <a href="/glossario/index.html#escala-de-torino">escala de Torino</a> (0 a 10) e a escala de Palermo (abaixo de −2 significa risco desprezável face ao risco de fundo).</p></section>
  <section class="block"><h2>Próximas aproximações ${badge('prev', 'previsão')}</h2><div class="tbl-wrap" tabindex="0" role="region" aria-label="Próximas aproximações"><table class="tbl"><thead><tr><th scope="col">Objeto</th><th scope="col">Data</th><th scope="col">Distância (lunar)</th><th scope="col">Diâmetro estimado</th><th scope="col">Velocidade</th><th scope="col">Classe</th></tr></thead><tbody>
  ${rows.map((a) => { const o = orbits[a.designation]; return `<tr><th scope="row">${o ? `<a href="/asteroides/${slugify(a.designation)}.html">${esc(a.designation)}</a>` : esc(a.designation)}${o?.pha ? ' <span class="badge badge-prev">PHA</span>' : ''}</th><td>${new Date(a.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })}</td><td>${nf(a.dist_ld, 2)}</td><td>${esc(a.diameter_label)}</td><td>${nf(a.v_rel_kms, 1)} km/s</td><td>${o ? esc((KIND[o.class_code] || o.kind || '').split(' (')[0]) : '—'}</td></tr>`; }).join('')}
  </tbody></table></div><p class="muted">Critério: passagens a menos de 0,05 UA de objetos com magnitude absoluta H ≤ 24 (maiores que cerca de 30 a 70 m), segundo a NASA/JPL.</p></section>
  ${sentry.length ? `<section class="block"><h2>Lista de vigilância de impacto (Sentry) ${badge('prev', 'previsão')}</h2><p>${nf(sb.sentry_count)} objetos têm alguma solução orbital compatível com um impacto nos próximos 100 anos. Para quase todos, novas observações acabam por excluir o impacto. Os 15 com maior risco cumulativo:</p>
  <div class="tbl-wrap" tabindex="0" role="region" aria-label="Objetos com maior risco"><table class="tbl"><thead><tr><th scope="col">Objeto</th><th scope="col">Anos possíveis</th><th scope="col">Probabilidade cumulativa</th><th scope="col">Torino (máx.)</th><th scope="col">Palermo (cum.)</th><th scope="col">Diâmetro</th></tr></thead><tbody>
  ${sentry.slice(0, 15).map((x) => `<tr><th scope="row"><a href="https://cneos.jpl.nasa.gov/sentry/details.html#?des=${encodeURIComponent(x.des)}" target="_blank" rel="noopener">${esc(x.name)}</a></th><td>${esc(x.range)}</td><td>${x.ip != null ? (x.ip >= 1e-4 ? nf(x.ip * 100, 3) + ' %' : '1 em ' + nf(Math.round(1 / x.ip))) : '—'}</td><td>${esc(torino(x.ts_max))}</td><td>${x.ps_cum != null ? nf(x.ps_cum, 2) : '—'}</td><td>${x.diameter_km != null ? (x.diameter_km >= 1 ? nf(x.diameter_km, 2) + ' km' : nf(x.diameter_km * 1000) + ' m') : '—'}</td></tr>`).join('')}
  </tbody></table></div></section>` : ''}
  ${sourcesBlock([{ name: 'NASA/JPL CNEOS · Sentry', url: 'https://cneos.jpl.nasa.gov/sentry/' }, { name: 'NASA/JPL CNEOS · Close Approaches', url: 'https://cneos.jpl.nasa.gov/ca/' }, { name: 'NASA/JPL Small-Body Database', url: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html' }], `Aproximações atualizadas ${ca._meta?.fetched_at ? new Date(ca._meta.fetched_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}${sb?._meta?.fetched_at ? '; risco e órbitas ' + new Date(sb._meta.fetched_at).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}.`)}`;
  write('asteroides/index.html', page({ path: '/asteroides/index.html', title: 'Asteroides próximos da Terra e risco de impacto', description: 'Próximas aproximações de asteroides à Terra, órbitas e lista de vigilância de impacto Sentry da NASA, explicadas em português.', crumbs: [['Início', '/'], ['Asteroides', '/asteroides/index.html']], body, active: 'Universo', ogType: 'website' }));
  addIdx({ type: 'pagina', title: 'Asteroides próximos da Terra', sub: 'Aproximações, órbitas e risco de impacto', url: '/asteroides/index.html', keys: 'asteroides cometas neo sentry torino impacto' });
}

if (!exo?.planets?.length) {
  // Ainda sem dados (a recolha é diária): página honesta em vez de uma ligação partida.
  const body = `<header class="ent-head"><span class="kicker">Universo profundo</span><h1>Catálogo de exoplanetas</h1><p class="lede">O catálogo vem do NASA Exoplanet Archive e é atualizado uma vez por dia. Ainda não foi feita a primeira recolha: volta a esta página depois da próxima atualização.</p></header>
  ${sourcesBlock([{ name: 'NASA Exoplanet Archive', url: 'https://exoplanetarchive.ipac.caltech.edu/' }])}`;
  write('exoplanetas/index.html', page({ path: '/exoplanetas/index.html', title: 'Catálogo de exoplanetas', description: 'Catálogo de exoplanetas confirmados a partir do NASA Exoplanet Archive.', crumbs: [['Início', '/'], ['Universo', '/universo/index.html'], ['Exoplanetas', '/exoplanetas/index.html']], body, active: 'Universo', ogType: 'website' }));
}

// ---------------------------------------------------------------- imagem do dia (arquivo)
const apodArc = read('data/apod-archive.json');
if (apodArc?.entries?.length) {
  const E = apodArc.entries;
  const card = (e) => `<li class="apod-card" data-q="${esc((e.title + ' ' + (e.explanation || '') + ' ' + (e.copyright || '')).toLowerCase())}">
    ${e.pd && e.url && e.media_type !== 'video' ? `<a href="${esc(e.page_url)}" target="_blank" rel="noopener" class="apod-img"><img src="${esc(e.url)}" alt="${esc(e.title)}" loading="lazy" decoding="async"></a>` : `<a href="${esc(e.page_url)}" target="_blank" rel="noopener" class="apod-img apod-noimg"><span>${e.media_type === 'video' ? 'Vídeo' : e.copyright ? 'Imagem com direitos de autor' : 'Crédito na página original'}: ver na NASA</span></a>`}
    <div><time datetime="${esc(e.date)}">${fmtLooseDate(e.date)}</time><h3><a href="${esc(e.page_url)}" target="_blank" rel="noopener">${esc(e.title)}</a></h3><p class="muted">${e.copyright ? 'Crédito e direitos: ' + esc(e.copyright) : e.pd ? 'Domínio público (NASA)' : 'Crédito indicado na página da NASA'}</p></div></li>`;
  const body = `<header class="ent-head"><span class="kicker">Universo</span><h1>Arquivo da Imagem Astronómica do Dia</h1><p class="lede">As imagens escolhidas pela NASA para a APOD desde que o COSMOS as recolhe, com pesquisa. Cada uma liga à página original, com a explicação completa (em inglês) dos astrónomos que a selecionaram.</p></header>
  <section class="block"><div class="exo-tools"><label>Pesquisar <input type="search" id="apodQ" placeholder="Ex.: nebulosa, Marte, eclipse, Webb"></label></div><p class="muted" id="apodN" role="status">${E.length} imagens</p>
  <ul class="apod-grid" id="apodGrid">${E.map(card).join('')}</ul>
  <p class="muted">Só mostramos aqui a imagem quando é de domínio público. As restantes pertencem aos autores indicados e abrem na página da NASA.</p></section>
  ${sourcesBlock([{ name: 'NASA · Astronomy Picture of the Day (arquivo)', url: 'https://apod.nasa.gov/apod/archivepix.html' }])}
  <script>(function(){var q=document.getElementById('apodQ'),items=[].slice.call(document.querySelectorAll('.apod-card')),n=document.getElementById('apodN');q.addEventListener('input',function(){var v=q.value.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim(),c=0;items.forEach(function(li){var h=!v||li.dataset.q.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').indexOf(v)>=0;li.hidden=!h;if(h)c++});n.textContent=c+' imagens'})})();</script>`;
  write('imagem-do-dia/index.html', page({ path: '/imagem-do-dia/index.html', title: 'Arquivo da Imagem Astronómica do Dia', description: 'Arquivo pesquisável das imagens astronómicas do dia da NASA (APOD), com créditos e ligação às páginas originais.', crumbs: [['Início', '/'], ['Universo', '/universo/index.html'], ['Imagem do dia', '/imagem-do-dia/index.html']], body, active: 'Universo', ogType: 'website' }));
  addIdx({ type: 'pagina', title: 'Arquivo da Imagem Astronómica do Dia', sub: `${E.length} imagens da NASA`, url: '/imagem-do-dia/index.html', keys: 'apod imagem do dia fotografias arquivo nasa' });
}

// ---------------------------------------------------------------- monitor solar e auroras (dados lidos no browser)
{
  const body = `<header class="ent-head"><span class="kicker">Clima espacial</span><h1>Monitor solar e auroras</h1><p class="lede">O que o Sol está a fazer agora e o efeito na Terra: atividade geomagnética, vento solar, erupções, ejeções de massa coronal e a previsão de auroras da NOAA. Os dados são atualizados a cada 3 horas.</p></header>
  <div id="solOut" aria-live="polite"><p class="muted">A carregar os dados de clima espacial…</p></div>
  <section class="block"><h2>Como ler estes dados</h2><dl class="facts">
    <div><dt>Índice Kp</dt><dd>Perturbação do campo magnético terrestre, de 0 a 9, medida de 3 em 3 horas. A partir de 5 há tempestade geomagnética (escala G1 a G5).</dd></div>
    <div><dt>Vento solar</dt><dd>Partículas que saem do Sol a 300–800 km/s. Velocidades altas e o campo magnético Bz negativo (a apontar para sul) favorecem tempestades e auroras.</dd></div>
    <div><dt>Erupções (raios X)</dt><dd>Classes A, B, C, M e X, cada uma 10 vezes mais intensa do que a anterior. As M e X podem causar apagões de rádio no lado iluminado da Terra (escala R).</dd></div>
    <div><dt>Ejeções de massa coronal</dt><dd>Nuvens de plasma que, se vierem na direção da Terra, chegam em 1 a 3 dias e podem causar tempestades geomagnéticas.</dd></div>
    <div><dt>Auroras em Portugal</dt><dd>Raríssimas: só com tempestades extremas (G4–G5), como em maio e outubro de 2024, e normalmente como um brilho avermelhado baixo no horizonte norte. Uma previsão de auroras noutras latitudes não significa que se vejam aqui.</dd></div></dl></section>
  ${sourcesBlock([{ name: 'NOAA · Space Weather Prediction Center', url: 'https://www.swpc.noaa.gov/' }, { name: 'NOAA · Previsão de auroras OVATION', url: 'https://www.swpc.noaa.gov/products/aurora-30-minute-forecast' }, { name: 'NASA · DONKI (ejeções de massa coronal)', url: 'https://kauai.ccmc.gsfc.nasa.gov/DONKI/' }])}`;
  write('sol/index.html', page({ path: '/sol/index.html', title: 'Monitor solar e auroras', description: 'Índice Kp, vento solar, erupções solares, ejeções de massa coronal e previsão de auroras, com dados da NOAA e da NASA, explicados em português.', crumbs: [['Início', '/'], ['Exploração Espacial', '/#controlo'], ['Monitor solar', '/sol/index.html']], body, active: 'Exploração Espacial', ogType: 'website', scripts: ['/js/sol.js'] }));
  addIdx({ type: 'pagina', title: 'Monitor solar e auroras', sub: 'Kp, vento solar, erupções, CME e auroras', url: '/sol/index.html', keys: 'sol clima espacial kp aurora auroras vento solar erupção cme tempestade geomagnética' });
}

// ---------------------------------------------------------------- lançamentos (dados lidos no browser)
{
  const body = `<header class="ent-head"><span class="kicker">Exploração espacial</span><h1>Calendário de lançamentos</h1><p class="lede">Os próximos lançamentos orbitais em todo o mundo e os resultados mais recentes, com veículo, operador, local, órbita e transmissão oficial quando existe. Horas de Portugal continental.</p></header>
  <div id="lanOut" aria-live="polite"><p class="muted">A carregar os lançamentos…</p></div>
  ${sourcesBlock([{ name: 'The Space Devs · Launch Library 2', url: 'https://thespacedevs.com/llapi' }], 'Descrições das missões no original (em inglês), tal como publicadas pela Launch Library. As datas mudam com frequência: confirma no próprio dia.')}`;
  write('lancamentos/index.html', page({ path: '/lancamentos/index.html', title: 'Calendário de lançamentos espaciais', description: 'Próximos lançamentos de foguetões em todo o mundo, com hora de Portugal, veículo, operador, órbita e transmissões oficiais.', crumbs: [['Início', '/'], ['Exploração Espacial', '/#missoes'], ['Lançamentos', '/lancamentos/index.html']], body, active: 'Exploração Espacial', ogType: 'website', scripts: ['/js/lancamentos.js'] }));
  addIdx({ type: 'pagina', title: 'Calendário de lançamentos', sub: 'Próximos lançamentos e resultados', url: '/lancamentos/index.html', keys: 'lançamentos foguetões spacex falcon ariane rocket lab transmissão' });
}

// ---------------------------------------------------------------- universo profundo
const prof = read('data/curated/profundo.json');
if (prof?.objects?.length) {
  const O = prof.objects, CAT = Object.fromEntries(prof.categories.map((c) => [c.key, c]));
  const byS = Object.fromEntries(O.map((o) => [o.slug, o]));
  const vis = (o) => {
    if (o.dec == null) return null;
    const hi = 90 - 37 + o.dec, lo = 90 - 42 + o.dec; // altura máxima em Faro (37° N) e Bragança (42° N)
    if (hi <= 0) return 'Nunca nasce em Portugal: está demasiado a sul.';
    if (o.dec > 90 - 37) return 'Circumpolar em todo o continente: está sempre acima do horizonte.';
    if (o.dec > 90 - 42) return 'Circumpolar no norte do país; no sul põe-se brevemente perto do horizonte norte.';
    if (lo <= 5) return `Muito baixo em Portugal: no máximo cerca de ${nf(Math.max(0, hi))}° acima do horizonte sul no Algarve.`;
    return `Visível em Portugal, culminando entre ${nf(Math.min(90, lo))}° (Bragança) e ${nf(Math.min(90, 180 - hi > 90 ? hi : 180 - hi))}° (Faro) de altura.`;
  };
  const raTxt = (ra) => `${Math.floor(ra / 15)} h ${nf((ra / 15 % 1) * 60, 1)} min`;
  for (const o of O) {
    const path = `/universo-profundo/${o.slug}.html`;
    const rel = (o.related || []).map((r) => r.startsWith('../') ? { href: `/${r.slice(3)}.html`, name: r.includes('proxima') ? 'Proxima Cen b (exoplaneta)' : r } : byS[r] ? { href: `/universo-profundo/${r}.html`, name: byS[r].name } : null).filter(Boolean);
    const same = O.filter((x) => x.cat === o.cat && x.slug !== o.slug);
    const v = vis(o);
    const body = `<article class="entity"><header class="ent-head"><span class="kicker">${esc(CAT[o.cat].name)} · ${esc(o.type)}</span><h1>${esc(o.name)}</h1><p class="lede">${esc(o.text)}</p></header>
    <div class="grid2"><section class="block"><h2>Dados ${badge('ref', 'referência')}</h2>${dl([...o.facts.map(([k, val]) => [k, esc(val)]), ['Ascensão reta (J2000)', o.ra != null ? raTxt(o.ra) : null], ['Declinação (J2000)', o.dec != null ? `${o.dec >= 0 ? '+' : '−'}${nf(Math.abs(o.dec), 2)}°` : null]])}<p class="muted">Valores arredondados; as distâncias de objetos muito afastados têm incertezas de vários por cento.</p></section>
    <div>${v ? `<section class="block"><h2>Ver de Portugal</h2><p>${esc(v)}</p>${o.sky ? `<p><a class="btn" href="/?ceu=${encodeURIComponent(o.sky)}#observar">Encontrar no mapa do céu</a></p><p class="muted">O mapa mostra onde está esta noite, a que horas nasce e o equipamento necessário.</p>` : ''}</section>` : ''}
      ${rel.length ? `<section class="block"><h2>Relacionado</h2><ul class="links">${rel.map((r) => `<li><a href="${r.href}">${esc(r.name)}</a></li>`).join('')}</ul></section>` : ''}
      ${same.length ? `<section class="block"><h2>Mais em ${esc(CAT[o.cat].name)}</h2><ul class="chips">${same.map((x) => `<li><a href="/universo-profundo/${x.slug}.html">${esc(x.name)}</a></li>`).join('')}</ul></section>` : ''}</div></div>
    ${sourcesBlock(o.sources, `Revisto a ${fmtLooseDate(prof._meta.last_review)}.`)}</article>`;
    write(path.slice(1), page({ path, title: `${o.name} — ${o.type.split(' · ')[0].toLowerCase()}`, description: `${o.name}: ${o.text}`.slice(0, 155), crumbs: [['Início', '/'], ['Universo profundo', '/universo-profundo/index.html'], [o.name, path]], body, active: 'Universo',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: o.name, inLanguage: 'pt-PT', dateModified: prof._meta.last_review, publisher: { '@type': 'Organization', name: 'COSMOS' } }] }));
    addIdx({ type: 'profundo', title: o.name, sub: `${CAT[o.cat].name} · ${o.type}`, url: path, keys: `${CAT[o.cat].name} ${o.type} ${o.sky || ''}` });
  }
  const body = `<header class="ent-head"><span class="kicker">Universo</span><h1>Universo profundo</h1><p class="lede">Para lá do Sistema Solar: estrelas, nebulosas, enxames, galáxias, pulsares, buracos negros, supernovas, quasares e a história do próprio Universo. Cada ficha diz se e quando se vê de Portugal.</p></header>
  <nav class="toc" aria-label="Categorias"><ul class="chips">${prof.categories.map((c) => `<li><a href="#${c.key}">${esc(c.name)}</a></li>`).join('')}</ul></nav>
  ${prof.categories.map((c) => `<section class="block" id="${c.key}"><h2>${esc(c.name)}</h2><p class="muted">${esc(c.text)}</p><ul class="cards" style="margin-top:12px">${O.filter((o) => o.cat === c.key).map((o) => `<li><a href="/universo-profundo/${o.slug}.html"><strong>${esc(o.name)}</strong><span>${esc(o.type)}</span><span class="muted">${esc(o.facts[0][1])}</span></a></li>`).join('')}</ul></section>`).join('')}
  <section class="block"><h2>Continuar a explorar</h2><p><a href="/exoplanetas/index.html">Catálogo de exoplanetas</a> · <a href="/#observar">Mapa do céu com 1286 objetos NGC/IC</a> · <a href="/glossario/index.html">Glossário</a></p></section>`;
  write('universo-profundo/index.html', page({ path: '/universo-profundo/index.html', title: 'Universo profundo: estrelas, galáxias, buracos negros e cosmologia', description: 'Enciclopédia em português de estrelas, nebulosas, enxames, galáxias, pulsares, buracos negros, supernovas, quasares e cosmologia, com dados e fontes.', crumbs: [['Início', '/'], ['Universo profundo', '/universo-profundo/index.html']], body, active: 'Universo', ogType: 'website' }));
  addIdx({ type: 'pagina', title: 'Universo profundo', sub: 'Estrelas, galáxias, buracos negros, cosmologia', url: '/universo-profundo/index.html', keys: 'universo profundo estrelas nebulosas galáxias buracos negros supernovas quasares cosmologia pulsares' });
}

// ---------------------------------------------------------------- laboratório
{
  const sim = (id, title, intro, controls, extra = '', note = '') => `<section class="block lab" id="${id}"><h2>${title}</h2><p>${intro}</p>
    <div class="lab-grid"><div class="lab-ctrl">${controls}</div><div>${extra}</div></div><p class="lab-out" id="${({ fases: 'p', mares: 't' })[id] || id.charAt(0)}Out" aria-live="polite"></p>${note ? `<p class="muted">${note}</p>` : ''}</section>`;
  const rng = (id, label, min, max, step, val, unit = '') => `<label>${label}: <strong id="${id}V">${val}</strong>${unit} <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const body = `<header class="ent-head"><span class="kicker">Laboratório COSMOS</span><h1>Simulações interativas</h1><p class="lede">Muda os valores e vê o que acontece. Cada simulação usa a física real, simplificada para caber num ecrã; as simplificações estão indicadas. É conteúdo educativo, não uma ferramenta de cálculo de missões.</p></header>
  <nav class="toc" aria-label="Simulações"><ul class="chips">${[['gravidade', 'Gravidade'], ['orbitas', 'Órbitas'], ['kepler', 'Movimento orbital'], ['fases', 'Fases da Lua'], ['eclipses', 'Eclipses'], ['mares', 'Marés'], ['luz', 'Velocidade da luz'], ['viagens', 'Viagens espaciais']].map(([k, n]) => `<li><a href="#${k}">${n}</a></li>`).join('')}</ul></nav>
  ${sim('gravidade', 'Gravidade noutros mundos', 'Quanto pesarias e quanto demora a cair um objeto noutros planetas?', `<label>Corpo <select id="gBody"></select></label>${rng('gMass', 'Massa', 20, 150, 1, 70, ' kg')}${rng('gH', 'Altura da queda', 1, 50, 1, 10, ' m')}<button type="button" class="filters-btn" id="gDrop">Largar outra vez</button>`, '<canvas id="gCanvas" class="lab-canvas" role="img" aria-label="Queda de dois objetos: na Terra e no corpo escolhido"></canvas>', 'Sem resistência do ar. Peso = massa × aceleração da gravidade à superfície (NASA).')}
  ${sim('orbitas', 'Pôr um satélite em órbita', 'Lança uma nave na horizontal a partir de uma altitude e escolhe a velocidade em relação à velocidade circular.', `${rng('oAlt', 'Altitude inicial', 200, 36000, 100, 400, ' km')}${rng('oV', 'Velocidade', 60, 150, 1, 100, ' % da circular')}`, '<canvas id="oCanvas" class="lab-canvas lab-tall" role="img" aria-label="Trajetória da nave à volta da Terra"></canvas>', 'Integração numérica da gravidade de Newton, com a Terra esférica e sem atmosfera acima de 100 km. A 141 % da velocidade circular atinge-se a velocidade de escape.')}
  ${sim('kepler', 'Movimento orbital e leis de Kepler', 'Um planeta à volta do Sol: altera o tamanho e o achatamento da órbita.', `${rng('kA', 'Semieixo maior', 0.3, 30, 0.01, 1, ' UA')}${rng('kE', 'Excentricidade', 0, 0.9, 0.01, 0.3)}`, '<canvas id="kCanvas" class="lab-canvas lab-tall" role="img" aria-label="Órbita elíptica com áreas iguais varridas em tempos iguais"></canvas>', 'As duas áreas sombreadas são varridas no mesmo tempo. Órbita kepleriana à volta de uma estrela com a massa do Sol.')}
  ${sim('fases', 'Fases da Lua', 'Arrasta para avançar no mês lunar (29,5 dias) e vê a posição da Lua e o aspeto visto da Terra.', `${rng('pDay', 'Dia do ciclo', 0, 29.5, 0.1, 7.4)}<button type="button" class="filters-btn" id="pPlay">Avançar um mês</button>`, '<div class="lab-two"><canvas id="pCanvas" class="lab-canvas" role="img" aria-label="Sol, Terra e Lua vistos de cima"></canvas><div id="pView"></div></div>', 'Vista de cima do polo norte; aspeto da Lua visto do hemisfério norte. As fases devem-se ao ângulo entre o Sol, a Terra e a Lua, não à sombra da Terra.')}
  ${sim('eclipses', 'Porque não há eclipses todos os meses?', 'A órbita da Lua está inclinada 5,1° em relação à da Terra. Só há eclipse quando a Lua nova ou cheia está perto de um dos "nodos", onde as órbitas se cruzam.', `<label class="pn-date">Tipo <select id="eType"><option value="solar">Lua nova (eclipse do Sol)</option><option value="lunar">Lua cheia (eclipse da Lua)</option></select></label>${rng('eNode', 'Distância ao nodo', 0, 40, 0.5, 6, '°')}${rng('eDist', 'Distância Terra–Lua', 356500, 406700, 100, 384400, ' km')}`, '<canvas id="eCanvas" class="lab-canvas" role="img" aria-label="Sol, Lua e Terra vistos de lado"></canvas>', 'Limites eclípticos médios. A distância da Lua decide se um eclipse central do Sol é total ou anular.')}
  ${sim('mares', 'Marés vivas e marés mortas', 'Muda o ângulo entre a Lua e o Sol, vistos da Terra.', `${rng('tAng', 'Ângulo Sol–Terra–Lua', 0, 180, 1, 0, '°')}`, '<canvas id="tCanvas" class="lab-canvas" role="img" aria-label="Protuberâncias de maré da Terra"></canvas>', 'Modelo de equilíbrio com as duas protuberâncias exageradas. As marés reais dependem também da forma das costas e do fundo do mar; para Portugal, vê a previsão em <a href="/#oceanos">Oceanos</a>.')}
  ${sim('luz', 'Quanto demora a luz?', 'A luz é a coisa mais rápida do Universo, mas o espaço é enorme.', `<label class="pn-date">De onde vem a luz <select id="lDest"></select></label>`, '<canvas id="lCanvas" class="lab-canvas" role="img" aria-label="Distâncias em escala logarítmica e um pulso de luz"></canvas>', 'Distâncias médias ou indicadas; a de Marte varia entre a oposição mais próxima e a conjunção.')}
  ${sim('viagens', 'Viagens espaciais', 'Quanto tempo demoraria a chegar lá com cada meio de transporte?', `<label class="pn-date">Veículo <select id="vVeh"></select></label><label class="pn-date">Destino <select id="vDest"></select></label>`, '', 'Velocidade constante em linha reta: uma simplificação que mostra a escala das distâncias.')}
  ${sourcesBlock([{ name: 'NASA · Planetary Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/' }, { name: 'NASA · Leis de Kepler e órbitas', url: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter3-1/' }, { name: 'NASA · Eclipses (Fred Espenak)', url: 'https://eclipse.gsfc.nasa.gov/' }])}`;
  write('laboratorio/index.html', page({ path: '/laboratorio/index.html', title: 'Laboratório COSMOS: simulações de gravidade, órbitas, fases, eclipses e marés', description: 'Simulações interativas em português: gravidade noutros planetas, órbitas de satélites, leis de Kepler, fases da Lua, eclipses, marés, velocidade da luz e viagens espaciais.', crumbs: [['Início', '/'], ['Academia', '/#academia'], ['Laboratório', '/laboratorio/index.html']], body, active: 'Academia', ogType: 'website', scripts: ['/js/laboratorio.js'] }));
  addIdx({ type: 'pagina', title: 'Laboratório COSMOS', sub: 'Simulações: gravidade, órbitas, fases, eclipses, marés', url: '/laboratorio/index.html', keys: 'laboratório simulação simulador gravidade órbita kepler fases lua eclipse marés velocidade luz viagem' });
}

// ---------------------------------------------------------------- astrofotografia
{
  const body = `<header class="ent-head"><span class="kicker">Céu e observação</span><h1>Astrofotografia</h1><p class="lede">Do telemóvel ao telescópio: que equipamento usar, como expor, focar, empilhar e processar, e como planear a noite em Portugal. Com calculadoras para acertar a exposição antes de sair de casa.</p></header>
  <section class="block"><h2>Equipamento, por etapas</h2><dl class="facts">
    <div><dt>1. Telemóvel</dt><dd>Os modos noturnos dos telemóveis recentes já captam a Lua, conjunções de planetas e até a Via Láctea num céu escuro. Usa um tripé pequeno e o temporizador para não tremer.</dd></div>
    <div><dt>2. Câmara e tripé</dt><dd>Uma câmara com modo manual e ficheiros RAW, uma objetiva grande angular luminosa (f/2,8 ou mais aberta) e um tripé firme bastam para paisagens com Via Láctea, chuvas de meteoros e rastos de estrelas.</dd></div>
    <div><dt>3. Montagem com seguimento</dt><dd>Um "star tracker" compensa a rotação da Terra e permite exposições de minutos com teleobjetivas: nebulosas grandes, a Galáxia de Andrómeda, cometas.</dd></div>
    <div><dt>4. Telescópio</dt><dd>Montagem equatorial motorizada, telescópio (refrator pequeno para começar) e câmara dedicada. Para planetas e Lua usa-se vídeo e a técnica de "lucky imaging".</dd></div></dl></section>
  <section class="block lab" id="calc-exposicao"><h2>Calculadora de exposição máxima (estrelas pontuais)</h2><p>Com a câmara fixa num tripé, a rotação da Terra transforma as estrelas em traços. A regra NPF (Frédéric Michaud) é mais exata do que a antiga regra dos 500, sobretudo em sensores com píxeis pequenos.</p>
    <div class="lab-grid"><div class="lab-ctrl">
      <label>Distância focal (mm) <input type="number" id="afF" min="8" max="600" value="24"></label>
      <label>Abertura (f/) <input type="number" id="afN" min="1" max="22" step="0.1" value="2.8"></label>
      <label>Sensor <select id="afS"><option value="36x24|1">Full frame (36 × 24 mm)</option><option value="23.5x15.6|1.53" selected>APS-C (23,5 × 15,6 mm)</option><option value="17.3x13|2">Micro 4/3 (17,3 × 13 mm)</option><option value="13.2x8.8|2.73">1 polegada (13,2 × 8,8 mm)</option></select></label>
      <label>Píxeis na largura <input type="number" id="afPx" min="1000" max="12000" value="6000"></label>
    </div><div><p class="lab-out" id="afOut" aria-live="polite"></p></div></div>
    <p class="muted">NPF simplificada: t = (35 × N + 30 × p) ÷ f, com N a abertura, p o tamanho do píxel em micrómetros e f a distância focal. Para estrelas perto do equador celeste; junto à Estrela Polar podes expor mais tempo.</p></section>
  <section class="block lab" id="calc-campo"><h2>Calculadora de campo de visão</h2><p>Quanto céu cabe na fotografia? Compara com o tamanho de alguns objetos.</p>
    <div class="lab-grid"><div class="lab-ctrl">
      <label>Distância focal (mm) <input type="number" id="fvF" min="8" max="4000" value="400"></label>
      <label>Sensor <select id="fvS"><option value="36x24">Full frame (36 × 24 mm)</option><option value="23.5x15.6" selected>APS-C (23,5 × 15,6 mm)</option><option value="17.3x13">Micro 4/3 (17,3 × 13 mm)</option><option value="11.3x7.1">Câmara astronómica 1/1,2" (11,3 × 7,1 mm)</option></select></label>
      <label>Tamanho do píxel (µm) <input type="number" id="fvP" min="1" max="10" step="0.01" value="3.76"></label>
    </div><div><p class="lab-out" id="fvOut" aria-live="polite"></p></div></div></section>
  <section class="block"><h2>Técnica de captura</h2><ul class="links">
    <li><strong>RAW e modo manual.</strong> Desliga a redução de ruído de longa exposição se fores empilhar (fazes os "darks" à parte).</li>
    <li><strong>Foco manual.</strong> Em visão direta, amplia uma estrela brilhante ao máximo e roda o anel até ficar o ponto mais pequeno possível. O "infinito" da objetiva raramente é exato.</li>
    <li><strong>ISO.</strong> Entre 800 e 3200 na maioria das câmaras recentes; mais ISO não capta mais luz, só amplifica.</li>
    <li><strong>Lua.</strong> É muito brilhante: para a Lua cheia, a regra "Looney 11" dá f/11 com 1/ISO de segundo (por exemplo, ISO 100 a 1/100 s).</li>
    <li><strong>Imagens de calibração.</strong> <em>Darks</em> (com a tampa, mesma exposição e temperatura), <em>flats</em> (luz uniforme, para corrigir pó e vinhetagem) e <em>bias</em> (exposição mínima). Melhoram muito o resultado do empilhamento.</li></ul></section>
  <section class="block"><h2>Empilhamento e processamento</h2><p>Juntar dezenas de fotografias iguais reduz o ruído: com 16 imagens o ruído aleatório cai para um quarto. Depois "estica-se" o histograma para revelar o que é ténue, sem queimar as estrelas.</p><dl class="facts">
    <div><dt>Siril</dt><dd>Gratuito e de código aberto (Windows, macOS, Linux): empilhamento e processamento de céu profundo, em português.</dd></div>
    <div><dt>DeepSkyStacker</dt><dd>Gratuito (Windows): empilhamento simples para começar.</dd></div>
    <div><dt>AutoStakkert!</dt><dd>Gratuito: escolhe e empilha os melhores fotogramas de vídeos de planetas, Sol e Lua (lucky imaging).</dd></div>
    <div><dt>Processamento</dt><dd>Níveis e curvas, calibração de cor, redução de ruído e realce de detalhe, com moderação. Guarda sempre os ficheiros originais.</dd></div></dl></section>
  <section class="block"><h2>Planear a noite em Portugal</h2><ul class="links">
    <li><strong>Lua.</strong> Para céu profundo e Via Láctea escolhe noites perto da Lua nova: vê o <a href="/#observar">calendário lunar e as efemérides</a>.</li>
    <li><strong>Céu escuro.</strong> Fugir das cidades faz mais diferença do que qualquer equipamento: Alqueva, Serra da Estrela, interior do Alentejo e de Trás-os-Montes. Consulta <a href="/#observar">onde observar</a> e a escala de Bortle.</li>
    <li><strong>Via Láctea.</strong> O centro galáctico vê-se a sul de março a outubro; o melhor é de junho a agosto, a meio da noite.</li>
    <li><strong>Nuvens e humidade.</strong> O planeador de observação mostra a nebulosidade prevista hora a hora para o teu local.</li>
    <li><strong>Alvos.</strong> O <a href="/#observar">mapa do céu</a> diz a que horas cada objeto culmina e que equipamento precisa; "O que posso observar esta noite?" sugere os melhores.</li>
    <li><strong>Passagens da ISS.</strong> Dão bons traços de luz em exposições de 30 s ou mais: vê as <a href="/#satelites">passagens para o teu local</a>.</li></ul></section>
  <section class="block"><h2>Galeria</h2><p>A galeria de fotografias da comunidade COSMOS precisa de contas de utilizador e de moderação, e ainda não está disponível. Até lá, inspira-te no <a href="/imagem-do-dia/index.html">arquivo da imagem astronómica do dia</a>, muitas vezes captada por amadores.</p></section>
  ${sourcesBlock([{ name: 'Siril', url: 'https://siril.org/' }, { name: 'DeepSkyStacker', url: 'https://github.com/deepskystacker/DSS' }, { name: 'AutoStakkert!', url: 'https://www.autostakkert.com/' }, { name: 'NASA · Como fotografar o céu noturno', url: 'https://science.nasa.gov/skywatching/' }])}`;
  write('astrofotografia/index.html', page({ path: '/astrofotografia/index.html', title: 'Guia de astrofotografia', description: 'Guia de astrofotografia em português: equipamento, exposição, foco, empilhamento, processamento e planeamento em Portugal, com calculadoras NPF e de campo de visão.', crumbs: [['Início', '/'], ['Céu e observação', '/#observar'], ['Astrofotografia', '/astrofotografia/index.html']], body, active: 'Almanaque', ogType: 'website', scripts: ['/js/astrofoto.js'] }));
  addIdx({ type: 'pagina', title: 'Guia de astrofotografia', sub: 'Equipamento, técnicas, calculadoras', url: '/astrofotografia/index.html', keys: 'astrofotografia fotografia câmara exposição npf regra 500 empilhamento siril via láctea telescópio' });
}

// as 88 constelações (vista própria dentro da aplicação)
{
  const cx = JSON.parse(readFileSync(join(ROOT, 'data/curated/constelacoes.json'), 'utf8'));
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nameIdx = cx._meta.star_fields.indexOf('name'), conIdx = cx._meta.star_fields.indexOf('con');
  for (const c of cx.constellations) {
    const named = cx.stars.filter((s) => s[conIdx] === c.id && s[nameIdx]).map((s) => s[nameIdx]).slice(0, 8);
    addIdx({ type: 'ceu_constelacao', title: c.name, sub: `Constelação · ${c.la} (${c.id}) · melhor em ${MES[c.month - 1]}`, url: `/#constelacoes/${c.id}`, keys: [c.la, c.gen, c.id, ...named, ...c.messier].join(' ') });
  }
  addIdx({ type: 'pagina', title: 'As 88 constelações', sub: 'Catálogo, cartas e o que ver esta noite', url: '/#constelacoes', keys: 'constelações estrelas carta celeste esta noite zodíaco uai' });
}

// páginas-índice na pesquisa
addIdx({ type: 'pagina', title: 'Sistema Solar, corpo a corpo', sub: 'Planetas, planetas anões, luas e regiões', url: '/universo/index.html', keys: 'universo planetas anões luas' });
addIdx({ type: 'pagina', title: 'Base de dados de missões', sub: `${missoes.length} missões`, url: '/missoes/index.html', keys: 'missões sondas nasa esa jaxa' });
addIdx({ type: 'pagina', title: 'Calendário celeste (todas as páginas)', sub: 'Eventos com página própria', url: '/eventos/index.html', keys: 'eventos calendário' });
addIdx({ type: 'pagina', title: 'Glossário', sub: 'Termos de astronomia', url: '/glossario/index.html', keys: 'glossário termos conceitos definições' });

writeFileSync(join(ROOT, 'data/search-index.json'), JSON.stringify({ _meta: { generated_at: new Date().toISOString(), count: index.length }, items: index }));

// ---------------------------------------------------------------- sitemap
const today = new Date().toISOString().slice(0, 10);
const urls = ['/', ...written];
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod>${u === '/' ? '<changefreq>hourly</changefreq><priority>1.0</priority>' : u.endsWith('/index.html') ? '<changefreq>daily</changefreq><priority>0.8</priority>' : ''}</url>`).join('\n')}
</urlset>
`);
for (const f of ['index.html', 'admin.html']) {
  const file = join(ROOT, f); if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  const out = html.replace(/(src|href|data-src)="\/?((?:js|css|vendor)\/[^"?#]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"/g, (m, attr, rel) => `${attr}="${ver(rel).replace(/^\//, f === 'index.html' && !m.includes('="/') ? '' : '/')}"`);
  if (out !== html) writeFileSync(file, out);
}
console.log(`Páginas: ${written.length} · índice de pesquisa: ${index.length} entradas`);
