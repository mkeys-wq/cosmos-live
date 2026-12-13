/* COSMOS · Galeria científica (ScientificImageGallery) e linha temporal das missões (Timeline).
   Imagens: NASA Image and Video Library (images.nasa.gov, API pública). Só entram imagens cujo título ou descrição
   nomeie a missão; cada uma mostra o título original, o centro da NASA, a data e a ligação para os créditos completos.
   Marcos das missões: data/curated/missoes.json (revisto à mão, com fontes). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  // q: pesquisa na NASA; must: expressão que o título/descrição tem de conter; since: só imagens a partir deste ano
  const GAL = [
    { id: 'jwst', name: 'James Webb', q: 'Webb telescope', must: /\bwebb\b|jwst/i, since: 2022 },
    { id: 'hubble', name: 'Hubble', q: 'Hubble', must: /hubble/i, since: 2023 },
    { id: 'perseverance', name: 'Perseverance', q: 'Perseverance rover', must: /perseverance/i, since: 2021 },
    { id: 'curiosity', name: 'Curiosity', q: 'Curiosity rover Mars', must: /curiosity/i, since: 2019 },
    { id: 'juno', name: 'Juno', q: 'Juno Jupiter', must: /\bjuno\b|junocam/i, since: 2016 },
    { id: 'europa-clipper', name: 'Europa Clipper', q: 'Europa Clipper', must: /europa clipper/i, since: 2020 },
    { id: 'parker', name: 'Parker Solar Probe', q: 'Parker Solar Probe', must: /parker solar probe/i, since: 2018 },
    { id: 'artemis', name: 'Artemis', q: 'Artemis II', must: /artemis/i, since: 2022 },
    { id: 'iss', name: 'ISS', q: 'International Space Station Earth view', must: /space station|\biss\b|expedition/i, since: 2024 },
    { id: 'voyager', name: 'Voyager', q: 'Voyager', must: /voyager/i, since: 0 },
  ];
  const cache = new Map();
  async function search(g) {
    if (cache.has(g.id)) return cache.get(g.id);
    const p = (async () => {
      const qs = new URLSearchParams({ q: g.q, media_type: 'image', page_size: '60' });
      if (g.since) qs.set('year_start', String(g.since));
      const url = 'https://images-api.nasa.gov/search?' + qs;
      const r = await (window.cosmosFetch ? window.cosmosFetch(url, {}, 10000) : fetch(url));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const items = (await r.json())?.collection?.items || [];
      return items.map((it) => { const d = it.data?.[0] || {}; return { id: d.nasa_id, title: d.title, desc: (d.description || '').replace(/<[^>]+>/g, '').slice(0, 400), date: (d.date_created || '').slice(0, 10), center: d.center, credit: d.secondary_creator || d.photographer || '', thumb: it.links?.find((l) => l.rel === 'preview')?.href || it.links?.[0]?.href }; })
        .filter((x) => x.thumb && x.id && g.must.test(`${x.title} ${x.desc}`))
        .filter((x, i, arr) => arr.findIndex((y) => y.title === x.title) === i) // sem títulos repetidos (séries da mesma ocasião)
        .map((x) => ({ ...x, inTitle: g.must.test(x.title) }))
        .sort((a, b) => (b.inTitle - a.inTitle) || b.date.localeCompare(a.date)).slice(0, 18); // primeiro as que a nomeiam no título
    })();
    cache.set(g.id, p); p.catch(() => cache.delete(g.id));
    return p;
  }
  const big = (u) => u.replace(/~(thumb|small|medium)\.jpg$/i, '~large.jpg');
  const orig = (u) => u.replace(/~(thumb|small|medium|large)\.jpg$/i, '~orig.jpg');
  const fdate = (d) => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${+dd} ${MESES[+m - 1]} ${y}`; };

  // ---------- lightbox ----------
  let LB = null;
  function lightbox(list, i) {
    if (!LB) {
      LB = document.createElement('dialog'); LB.className = 'lb'; LB.setAttribute('aria-label', 'Imagem ampliada');
      LB.innerHTML = `<div class="lb-in"><button type="button" class="lb-x sky-city" aria-label="Fechar">✕</button>
        <button type="button" class="lb-prev sky-city" aria-label="Imagem anterior">←</button><button type="button" class="lb-next sky-city" aria-label="Imagem seguinte">→</button>
        <figure class="lb-fig"><div class="lb-imgwrap"><img alt=""></div><figcaption></figcaption></figure></div>`;
      document.body.append(LB);
      LB.querySelector('.lb-x').addEventListener('click', () => LB.close());
      LB.addEventListener('click', (e) => { if (e.target === LB) LB.close(); });
      LB.querySelector('.lb-prev').addEventListener('click', () => show(LB._i - 1));
      LB.querySelector('.lb-next').addEventListener('click', () => show(LB._i + 1));
      LB.querySelector('.lb-imgwrap').addEventListener('click', () => LB.classList.toggle('lb-zoom'));
      LB.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(LB._i - 1); if (e.key === 'ArrowRight') show(LB._i + 1); });
    }
    function show(k) {
      const L = LB._list; LB._i = (k + L.length) % L.length; const x = L[LB._i];
      LB.classList.remove('lb-zoom');
      const img = LB.querySelector('img'); img.src = x.large || big(x.thumb); img.alt = x.title || '';
      img.onerror = () => { if (img.src !== x.thumb) img.src = x.thumb; };
      LB.querySelector('figcaption').innerHTML = `<strong>${esc(x.title)}</strong>${x.date ? ` · ${fdate(x.date)}` : ''}<br>${esc(x.creditLine || `NASA${x.center ? ' ' + x.center : ''}${x.credit ? ' · ' + x.credit : ''}`)} · <a href="${esc(x.page || `https://images.nasa.gov/details/${encodeURIComponent(x.id)}`)}" target="_blank" rel="noopener">créditos e original</a>${x.id && !x.page ? ` · <a href="${esc(orig(x.thumb))}" target="_blank" rel="noopener">resolução máxima</a>` : ''}
        ${x.desc ? `<p class="lb-desc">${esc(x.desc)}${x.desc.length >= 400 ? '…' : ''} <span class="muted">(texto original em inglês)</span></p>` : ''}
        <span class="muted">${LB._i + 1} de ${L.length} · toca na imagem para ampliar</span>`;
      LB.querySelector('.lb-prev').hidden = LB.querySelector('.lb-next').hidden = L.length < 2;
    }
    LB._list = list; show(i);
    if (!LB.open) LB.showModal();
  }

  // ---------- galeria por missão ----------
  async function renderGallery(g) {
    const grid = $('galGrid'); grid.setAttribute('aria-busy', 'true');
    grid.innerHTML = Array.from({ length: 6 }, () => '<li class="gal-ph" aria-hidden="true"></li>').join('');
    $('galNote').textContent = '';
    try {
      const list = await search(g);
      grid.removeAttribute('aria-busy');
      if (!list.length) { grid.innerHTML = '<li class="home-empty">Sem imagens recentes desta missão na biblioteca de imagens da NASA.</li>'; return; }
      grid.innerHTML = list.map((x, i) => `<li><button type="button" class="gal-item" data-i="${i}" aria-label="Ampliar: ${esc(x.title)}"><img src="${esc(x.thumb)}" alt="" loading="lazy" decoding="async" onerror="this.closest('li').remove()"><span class="gal-cap">${esc(x.title)}<small>${fdate(x.date)} · NASA${x.center ? ' ' + esc(x.center) : ''}</small></span></button></li>`).join('');
      grid.onclick = (e) => { const b = e.target.closest('.gal-item'); if (b) lightbox(list, +b.dataset.i); };
      $('galNote').innerHTML = `${list.length} imagens mais recentes da NASA Image and Video Library que nomeiam ${esc(g.name)}${g.since ? `, desde ${g.since}` : ''}. Títulos e descrições originais, em inglês.`;
    } catch {
      grid.removeAttribute('aria-busy');
      grid.innerHTML = `<li class="home-empty">A biblioteca de imagens da NASA não respondeu. <button type="button" class="sky-city" id="galRetry">Tentar de novo</button></li>`;
      $('galRetry')?.addEventListener('click', () => renderGallery(g));
    }
  }
  function initGallery() {
    const tabs = $('galTabs'); if (!tabs || tabs.dataset.on) return; tabs.dataset.on = '1';
    tabs.innerHTML = GAL.map((g, i) => `<button type="button" class="sky-city" role="tab" aria-selected="${i === 0}" data-g="${g.id}" tabindex="${i === 0 ? 0 : -1}">${esc(g.name)}</button>`).join('');
    tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; tabs.querySelectorAll('[data-g]').forEach((x) => { x.setAttribute('aria-selected', x === b); x.tabIndex = x === b ? 0 : -1; }); renderGallery(GAL.find((g) => g.id === b.dataset.g)); });
    tabs.addEventListener('keydown', (e) => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const bs = [...tabs.querySelectorAll('[data-g]')]; const i = bs.indexOf(document.activeElement); const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; n.focus(); n.click(); });
    // só carregar quando a galeria aparece no ecrã
    const go = () => renderGallery(GAL[0]);
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '400px' }); io.observe(tabs); } else go();
  }
  // imagens dos cartões das missões (Wikimedia) também se ampliam
  function wireCards() {
    document.querySelectorAll('#page-missoes .mission .mission-image').forEach((img) => {
      if (img.dataset.lb) return; img.dataset.lb = '1'; img.tabIndex = 0; img.setAttribute('role', 'button');
      const open = () => {
        if (img.style.display === 'none' || !img.src) return;
        const card = img.closest('.mission'), cr = card.querySelector('.mission-credit');
        const link = [...(cr?.querySelectorAll('a') || [])].find((a) => /commons\.wikimedia/.test(a.href));
        lightbox([{ title: card.querySelector('h3')?.textContent || '', thumb: img.src, large: img.src, creditLine: (cr?.textContent || '').replace(/\s+/g, ' ').trim(), page: link?.href || img.src }], 0);
      };
      img.addEventListener('click', open); img.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      img.setAttribute('aria-label', 'Ampliar imagem: ' + (img.alt || ''));
    });
  }

  // ---------- próximos marcos (linha temporal) ----------
  async function initTimeline() {
    const box = $('misTimeline'); if (!box || box.dataset.on) return; box.dataset.on = '1';
    let d; try { d = await (await fetch('data/curated/missoes.json')).json(); } catch { box.innerHTML = '<p class="muted">Marcos das missões indisponíveis.</p>'; return; }
    const today = new Date().toISOString().slice(0, 10);
    const mid = (t) => t.length === 4 ? t + '-07-01' : t.length === 7 ? t + '-15' : t; // posição de uma data imprecisa: o meio do período
    const end = (t) => t.length === 4 ? t + '-12-31' : t.length === 7 ? t + '-28' : t; // data imprecisa: conta até ao fim do período
    const ev = d.missoes.flatMap((m) => (m.timeline || []).filter((t) => end(t.date) > today).map((t) => ({ ...t, m }))).sort((a, b) => mid(a.date).localeCompare(mid(b.date)));
    if (!ev.length) { box.innerHTML = '<p class="muted">Sem marcos futuros registados.</p>'; return; }
    const y0 = new Date().getUTCFullYear(), y1 = Math.max(...ev.map((e) => +e.date.slice(0, 4))) + 1;
    const W = 900, L = 20, R = 20, X = (s) => { const [y, m = '7', dd = '15'] = s.split('-'); return L + (+y + (+m - 1) / 12 + (+dd - 1) / 365 - y0) / (y1 - y0) * (W - L - R); };
    const label = (s) => { const [y, m, dd] = s.split('-'); return dd ? `${+dd} ${MESES[+m - 1]} ${y}` : m ? `${MESES[+m - 1]} ${y}` : y; };
    const yrs = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i);
    box.innerHTML = `<svg viewBox="0 0 ${W} 70" class="tl-svg" role="img" aria-label="Linha temporal de ${ev.length} marcos previstos, de ${y0} a ${y1 - 1}">
        <line x1="${L}" x2="${W - R}" y1="34" y2="34" class="tl-ax"/>
        ${yrs.map((y) => `<line x1="${X(y + '-01-01')}" x2="${X(y + '-01-01')}" y1="28" y2="40" class="tl-ax"/><text x="${X(y + '-01-01')}" y="60" text-anchor="middle" class="tl-y">${y}</text>`).join('')}
        <line x1="${X(today)}" x2="${X(today)}" y1="8" y2="44" class="tl-now"/><text x="${X(today) + 4}" y="14" class="tl-y">hoje</text>
        ${ev.map((e, i) => `<g><circle cx="${X(e.date).toFixed(1)}" cy="34" r="${e.date.length < 10 ? 6 : 5}" class="tl-dot${e.date.length < 10 ? ' tl-prev' : ''}"/><text x="${X(e.date).toFixed(1)}" y="${i % 2 ? 22 : 52}" text-anchor="middle" class="tl-n">${i + 1}</text></g>`).join('')}
      </svg>
      <ol class="tl-cards">${ev.map((e, i) => `<li><a href="/missoes/${esc(e.m.slug)}.html"><span class="tl-num">${i + 1}</span><span class="tl-date">${label(e.date)}${e.date.length < 10 ? ' · previsto' : ''}</span><strong>${esc(e.m.name)}</strong><span>${esc(e.text)}</span></a></li>`).join('')}</ol>
      <p class="sky-note">Datas das agências espaciais (a fonte de cada missão está na respetiva página). Datas sem dia são previsões e podem mudar.</p>`;
  }

  function init() { initGallery(); wireCards(); initTimeline(); }
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'missoes') init(); });
  window.addEventListener('cosmos:data', () => { if (location.hash.slice(1).split('/')[0] === 'missoes') wireCards(); });
  const start = () => { if (location.hash.slice(1).split('/')[0] === 'missoes') init(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  window.CosmosGallery = { lightbox, search };
})();
