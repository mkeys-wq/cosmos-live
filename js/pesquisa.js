/* COSMOS · Pesquisa global, favoritos, histórico e modos de visualização.
   Tudo fica neste navegador (localStorage); não há conta nem envio de dados. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  // ---------- armazenamento local seguro ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cosmos.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('cosmos.' + k, JSON.stringify(v)); } catch { /* modo privado */ } }
  };

  // ---------- modos de visualização ----------
  const MODES = { escuro: 'Escuro', claro: 'Claro', noite: 'Noturno (vermelho)' };
  function applyPrefs() {
    const p = store.get('prefs', {});
    const mode = MODES[p.mode] ? p.mode : 'escuro';
    document.documentElement.dataset.theme = mode;
    document.documentElement.classList.toggle('reduce-motion', !!p.reduceMotion);
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const rm = $('prefMotion'); if (rm) rm.checked = !!p.reduceMotion;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = mode === 'claro' ? '#F6F3EC' : mode === 'noite' ? '#000000' : '#0B0D14';
  }
  function setPref(k, v) { const p = store.get('prefs', {}); p[k] = v; store.set('prefs', p); applyPrefs(); }
  window.__COSMOS_PREFS = { set: setPref, get: () => store.get('prefs', {}) };
  applyPrefs(); // antes do resto, para não piscar

  // ---------- índice ----------
  const TYPE = {
    pagina: 'Página', seccao: 'Secção', planeta: 'Planeta', anao: 'Planeta anão', lua: 'Lua', estrela: 'Estrela', regiao: 'Região',
    missao: 'Missão', evento: 'Evento', satelite: 'Satélite', asteroide: 'Asteroide', arquivo: 'Arquivo', academia: 'Academia',
    constelacao: 'Satélites', ceu_constelacao: 'Constelação', exoplaneta: 'Exoplaneta', conceito: 'Glossário', profundo: 'Universo profundo'
  };
  const PAGE_NAMES = {
    home: 'Início', 'sistema-solar': 'Universo · Sistema Solar', constelacoes: 'Universo · Constelações', missoes: 'Missões', controlo: 'Centro de Controlo',
    satelites: 'Satélites e ISS', atmosfera: 'Atmosfera', oceanos: 'Oceanos', planeta: 'Planeta Terra agora',
    academia: 'Academia COSMOS', calendario: 'Calendário celeste', observar: 'Céu e observação', arquivo: 'Arquivo histórico',
    comunidade: 'Comunidade', fontes: 'Fontes e metodologia'
  };
  const PAGE_KEYS = {
    'sistema-solar': 'planetas lua sol apod imagem do dia universo', controlo: 'kp clima espacial erupções solares iss tiangong lançamentos dashboard',
    satelites: 'iss tiangong starlink órbita tle passagens', atmosfera: 'meteorologia tempo previsão ipma avisos vento chuva',
    oceanos: 'mar ondas marés correntes temperatura da água clorofila salinidade', planeta: 'gibs satélite incêndios nuvens gelo vegetação globo 3d',
    academia: 'aprender cursos questionários quiz professores alunos', calendario: 'eclipses chuvas de meteoros luas cheias superlua solstício equinócio conjunção',
    observar: 'onde observar bortle poluição luminosa planetas esta noite céu escuro', arquivo: 'história marcos missões históricas',
    comunidade: 'testemunhos fotografias observações', fontes: 'metodologia fontes licenças dados'
  };
  let INDEX = [];
  let CURATED = null; // índice gerado (páginas próprias, glossário, arquivo, Academia)
  const onRoot = () => location.pathname === '/' || location.pathname.endsWith('/index.html');

  function headingTarget(h, page) {
    const holder = h.closest('[id]:not(.page)') || h;
    if (!h.id && !holder.id) h.id = 'q-' + page + '-' + norm(h.textContent).replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    return h.id || holder.id;
  }

  function buildIndex() {
    const D = window.__COSMOS || {};
    const out = [];
    const add = (o) => { if (o.title && o.title.trim().length > 1) out.push({ ...o, n: norm(o.title), k: norm(o.keys || '') }); };

    Object.entries(PAGE_NAMES).forEach(([r, t]) => add({ type: 'pagina', title: t, href: '#' + r, keys: PAGE_KEYS[r] || '' }));

    document.querySelectorAll('main > section.page[id^="page-"]').forEach((sec) => {
      const page = sec.id.slice(5);
      sec.querySelectorAll('h2, h3').forEach((h) => {
        if (h.closest('#detailView, #categoryView, dialog, .mission, [hidden]:not(.page)')) return;
        const title = h.textContent.replace(/\s+/g, ' ').trim();
        if (!title || title.length > 90) return;
        add({ type: 'seccao', title, sub: PAGE_NAMES[page] || '', href: '#' + page, target: headingTarget(h, page) });
      });
    });

    if (CURATED) CURATED.forEach((o) => add(o));
    else (typeof CATEGORIES !== 'undefined' ? CATEGORIES : []).forEach((cat) => (cat.events || []).forEach((ev, i) => {
      add({ type: 'evento', title: ev.title, keys: (ev.tags || []).join(' ') + ' ' + (ev.short || ''), sub: [cat.name, ev.date ? new Date(ev.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Lisbon' }) : ''].filter(Boolean).join(' · '), href: `#calendario/${cat.key}/${i}`, when: ev.date });
    }));

    (D.tle?.objects || []).forEach((o) => add({ type: 'satelite', title: o.name, sub: [o.short, 'NORAD ' + o.id].filter(Boolean).join(' · '), href: '#satelites', keys: o.short + ' ' + o.key }));
    (D.sat?.constellations || []).forEach((c) => add({ type: 'constelacao', title: c.name, sub: [c.operator, c.count ? `${c.count.toLocaleString('pt-PT')} satélites` : ''].filter(Boolean).join(' · '), href: '#satelites', keys: 'constelação satélites' }));
    (D.closeApproaches?.approaches || []).forEach((a) => add({ type: 'asteroide', title: a.designation, sub: ['Passa a ' + (a.dist_ld != null ? a.dist_ld.toLocaleString('pt-PT') + ' distâncias lunares' : 'distância segura'), a.date ? new Date(a.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Lisbon' }) : '', a.diameter_label].filter(Boolean).join(' · '), href: '#controlo', keys: 'asteroide aproximação neo' }));

    const seen = new Set();
    INDEX = out.filter((o) => { const key = o.type + '|' + o.n + '|' + (o.url || o.href); if (seen.has(key)) return false; seen.add(key); return true; });
    loadCurated();
  }

  let curatedLoading = false;
  async function loadCurated() {
    if (CURATED || curatedLoading) return; curatedLoading = true;
    const get = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [idx, arc, aca] = await Promise.all([get('/data/search-index.json'), get('/data/curated/archive.json'), get('/data/curated/academia.json')]);
    const extra = [...(idx?.items || [])];
    (arc?.entries || []).forEach((e) => extra.push({ type: 'arquivo', title: e.title || e.name, sub: [e.date_label || e.date, e.category].filter(Boolean).join(' · '), href: '#arquivo' }));
    (aca?.paths || []).forEach((p) => extra.push({ type: 'academia', title: p.title, sub: ['Percurso', p.level, p.duration_min ? p.duration_min + ' min' : ''].filter(Boolean).join(' · '), href: '#academia', keys: p.summary || '' }));
    if (!idx) { curatedLoading = false; if (!extra.length) return; }
    CURATED = extra.filter((o) => o.title);
    buildIndex();
    if (dlg?.open) render();
  }

  function score(item, q, words) {
    let s = 0;
    for (const w of words) {
      if (item.n.startsWith(w)) s += 6;
      else if (item.n.includes(' ' + w) || item.n.includes('-' + w)) s += 4;
      else if (item.n.includes(w)) s += 2;
      else if (item.k.startsWith(w) || item.k.includes(' ' + w)) s += 1;
      else return 0;
    }
    if (item.n === q) s += 10;
    if (item.type === 'pagina') s += 1.5;
    if (item.url && item.type !== 'conceito') s += 1; // páginas próprias primeiro
    if (item.type === 'evento' && item.when && new Date(item.when) < Date.now()) s -= 1;
    return s;
  }
  function search(q) {
    const nq = norm(q); const words = nq.split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return INDEX.map((it) => [score(it, nq, words), it]).filter(([s]) => s > 0)
      .sort((a, b) => b[0] - a[0] || a[1].title.length - b[1].title.length).slice(0, 30).map(([, it]) => it);
  }

  // ---------- favoritos e histórico ----------
  const idOf = (it) => (it.url || it.href) + (it.target ? '|' + it.target : '') + '|' + it.title;
  const slim = (it) => ({ type: it.type, title: it.title, sub: it.sub || '', href: it.href || null, url: it.url || null, target: it.target || null });
  const favs = () => store.get('favoritos', []);
  const isFav = (it) => favs().some((f) => idOf(f) === idOf(it));
  function toggleFav(it) {
    let f = favs();
    f = isFav(it) ? f.filter((x) => idOf(x) !== idOf(it)) : [slim(it), ...f].slice(0, 40);
    store.set('favoritos', f);
  }
  function pushHistory(it) {
    const h = store.get('historico', []).filter((x) => idOf(x) !== idOf(it));
    store.set('historico', [{ ...slim(it), at: Date.now() }, ...h].slice(0, 12));
  }

  // ---------- interface ----------
  let dlg, input, list, status, results = [], active = -1;

  function injectUI() {
    const nav = document.querySelector('body > nav');
    if (!nav || $('searchOpen')) return;
    const tools = document.createElement('div');
    tools.className = 'nav-tools';
    tools.innerHTML = `
      <button type="button" class="nav-tool" id="searchOpen" aria-haspopup="dialog" aria-keyshortcuts="Control+K /" title="Pesquisar (Ctrl+K ou /)">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <span>Pesquisar</span><kbd>Ctrl K</kbd>
      </button>
      <button type="button" class="nav-tool" id="prefsOpen" aria-haspopup="dialog" title="Modo de visualização e preferências">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
        <span class="sr-only">Modo de visualização</span>
      </button>`;
    nav.insertBefore(tools, $('menuToggle'));

    dlg = document.createElement('dialog');
    dlg.id = 'searchDialog'; dlg.className = 'search-dialog';
    dlg.setAttribute('aria-label', 'Pesquisa global');
    dlg.innerHTML = `
      <div class="search-box">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <input id="searchInput" type="search" autocomplete="off" spellcheck="false" aria-controls="searchList" aria-describedby="searchHelp"
          placeholder="Planetas, missões, eventos, satélites, asteroides…" aria-label="Pesquisar no COSMOS">
        <button type="button" class="search-close" id="searchClose">Esc<span class="sr-only"> · fechar</span></button>
      </div>
      <div class="sr-only" id="searchStatus" role="status" aria-live="polite"></div>
      <ul id="searchList" class="search-list" aria-label="Resultados"></ul>
      <p class="search-foot" id="searchHelp">↑↓ para escolher · Enter para abrir · ☆ guarda nos favoritos. Favoritos e histórico ficam só neste navegador.</p>`;
    document.body.appendChild(dlg);

    const pd = document.createElement('dialog');
    pd.id = 'prefsDialog'; pd.className = 'prefs-dialog';
    pd.setAttribute('aria-labelledby', 'prefsTitle');
    pd.innerHTML = `
      <h2 id="prefsTitle">Visualização</h2>
      <div class="prefs-modes" role="group" aria-label="Modo de cor">
        ${Object.entries(MODES).map(([k, v]) => `<button type="button" data-mode="${k}" aria-pressed="false"><span class="mode-sw mode-sw-${k}" aria-hidden="true"></span>${v}</button>`).join('')}
      </div>
      <p class="prefs-note">O modo noturno deixa todo o ecrã em vermelho, incluindo imagens e mapas, para não perder a adaptação ao escuro durante a observação. Baixa também o brilho do ecrã.</p>
      <label class="prefs-check"><input type="checkbox" id="prefMotion"> Reduzir animações</label>
      <div class="prefs-actions">
        <button type="button" id="prefsClearHist">Apagar histórico de pesquisa</button>
        <button type="button" id="prefsClose" class="primary">Fechar</button>
      </div>`;
    document.body.appendChild(pd);

    input = $('searchInput'); list = $('searchList'); status = $('searchStatus');
    $('searchOpen').addEventListener('click', openSearch);
    $('searchClose').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    input.addEventListener('input', () => { active = -1; render(); });
    input.addEventListener('keydown', onKey);
    list.addEventListener('click', onListClick);

    $('prefsOpen').addEventListener('click', () => { applyPrefs(); pd.showModal(); });
    $('prefsClose').addEventListener('click', () => pd.close());
    pd.addEventListener('click', (e) => { if (e.target === pd) pd.close(); });
    pd.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setPref('mode', b.dataset.mode)));
    $('prefMotion').addEventListener('change', (e) => setPref('reduceMotion', e.target.checked));
    $('prefsClearHist').addEventListener('click', (e) => { store.set('historico', []); e.target.textContent = 'Histórico apagado'; });
    applyPrefs();

    document.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openSearch(); }
      else if (e.key === '/' && !typing && !dlg.open) { e.preventDefault(); openSearch(); }
    });
  }

  function openSearch() {
    if (!INDEX.length) buildIndex();
    input.value = ''; active = -1; render();
    dlg.showModal(); input.focus();
  }

  function row(it, i) {
    const fav = isFav(it);
    return `<li id="sr-${i}" class="search-item${i === active ? ' active' : ''}">
      <a class="search-go" href="${esc(it.url || (onRoot() ? it.href : '/' + it.href))}" data-i="${i}">
        <span class="search-type t-${it.type}">${TYPE[it.type] || ''}</span>
        <span class="search-txt"><span class="search-title">${esc(it.title)}</span>${it.sub ? `<span class="search-sub">${esc(it.sub)}</span>` : ''}</span>
      </a>
      <button type="button" class="search-fav" data-fav="${i}" aria-pressed="${fav}" aria-label="Favorito: ${esc(it.title)}">${fav ? '★' : '☆'}</button>
    </li>`;
  }

  function render() {
    const q = input.value;
    let html = '';
    if (!q.trim()) {
      const f = favs(), h = store.get('historico', []).filter((x) => !f.some((y) => idOf(y) === idOf(x))).slice(0, 8);
      results = [...f, ...h];
      if (f.length) html += `<li class="search-group" aria-hidden="true">Favoritos</li>` + f.map((it, i) => row(it, i)).join('');
      if (h.length) html += `<li class="search-group" aria-hidden="true">Consultados recentemente</li>` + h.map((it, i) => row(it, i + f.length)).join('');
      if (!results.length) html = `<li class="search-empty">Escreve para pesquisar em todo o COSMOS, por exemplo “Júpiter”, “eclipse 2026”, “ISS”, “Perseverance” ou “marés”.</li>`;
      status.textContent = '';
    } else {
      results = search(q);
      html = results.length ? results.map((it, i) => row(it, i)).join('')
        : `<li class="search-empty">Nada encontrado para “${esc(q)}”. Experimenta outra palavra ou consulta o <a href="#calendario">calendário</a> e as <a href="#missoes">missões</a>.</li>`;
      status.textContent = results.length ? `${results.length} resultado${results.length > 1 ? 's' : ''}` : 'Sem resultados';
    }
    list.innerHTML = html;
  }

  function onKey(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!results.length) return;
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      render(); $('sr-' + active)?.scrollIntoView({ block: 'nearest' });
      const it = results[active]; status.textContent = `${it.title}${it.sub ? ', ' + it.sub : ''} (${TYPE[it.type] || ''}), ${active + 1} de ${results.length}`;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = results[active >= 0 ? active : 0]; if (it) go(it);
    }
  }
  function onListClick(e) {
    const fb = e.target.closest('[data-fav]');
    if (fb) { e.stopPropagation(); toggleFav(results[+fb.dataset.fav]); render(); input.focus(); return; }
    const a = e.target.closest('a[data-i]');
    if (a) { e.preventDefault(); go(results[+a.dataset.i]); return; }
    if (e.target.closest('a')) dlg.close();
  }

  function go(it) {
    pushHistory(it); dlg.close();
    if (it.url) {
      const u = new URL(it.url, location.origin);
      if (u.pathname === location.pathname && u.hash) { location.hash = u.hash; return; }
      location.href = it.url; return;
    }
    if (!onRoot()) { location.href = '/' + it.href + (it.target ? '' : ''); return; }
    const finish = () => {
      if (!it.target) return;
      const el = document.getElementById(it.target); if (!el) return;
      el.scrollIntoView({ behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth', block: 'start' });
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      el.classList.add('search-hit'); setTimeout(() => el.classList.remove('search-hit'), 2400);
    };
    if (location.hash === it.href) finish();
    else { location.hash = it.href.slice(1); setTimeout(finish, 350); }
  }

  // ---------- arranque ----------
  function init() { injectUI(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.addEventListener('cosmos:data', () => { INDEX = []; if (dlg?.open) { buildIndex(); render(); } });
  let readyP = null;
  window.__COSMOS_SEARCH = {
    search: (q) => { if (!INDEX.length) buildIndex(); return search(q); }, buildIndex,
    ready: () => readyP || (readyP = (async () => { if (!INDEX.length) buildIndex(); for (let i = 0; i < 100 && !CURATED; i++) await new Promise((r) => setTimeout(r, 100)); return !!CURATED; })()),
  };
})();

/* Ligações do site interativo para as páginas próprias geradas (/missoes/, /eventos/). */
(function () {
  'use strict';
  const slugify = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  const MIS = { bepicolombo: 'bepicolombo', 'europa-clipper': 'europa-clipper', roman: 'roman', perseverance: 'perseverance', curiosity: 'curiosity', jwst: 'jwst', voyager: 'voyager-1', 'artemis-2': 'artemis-2', hubble: 'hubble', parker: 'parker', 'osiris-apex': 'osiris-apex' };
  function missionLinks() {
    document.querySelectorAll('.mission[data-mission]').forEach((m) => {
      const slug = MIS[m.dataset.mission];
      if (!slug || m.querySelector('.mission-page')) return;
      const a = document.createElement('a');
      a.className = 'mission-page'; a.href = `/missoes/${slug}.html`;
      a.textContent = 'Ficha completa da missão →';
      (m.querySelector('.mission-body') || m).appendChild(a);
    });
  }
  let evMap = null;
  function eventSlugs() {
    if (evMap || typeof CATEGORIES === 'undefined' || !CATEGORIES.length) return evMap;
    evMap = {}; const used = new Set();
    CATEGORIES.forEach((cat) => cat.events.forEach((ev, i) => {
      let slug = `${String(ev.date).slice(0, 10)}-${slugify(ev.title)}`;
      if (used.has(slug)) slug += '-' + cat.key;
      used.add(slug); evMap[cat.key + '/' + i] = slug;
    }));
    return evMap;
  }
  function eventLink() {
    const m = location.hash.match(/^#calendario\/([^/]+)\/(\d+)$/);
    const det = document.getElementById('detailView');
    if (!m || !det || det.hidden) return;
    const map = eventSlugs(); const slug = map && map[m[1] + '/' + m[2]];
    if (!slug || det.querySelector('.event-page-link')) return;
    const p = document.createElement('p');
    p.className = 'event-page-link';
    p.innerHTML = `<a href="/eventos/${slug}.html">Página própria deste acontecimento, para partilhar ou guardar →</a>`;
    const back = det.querySelector('.detail-back');
    (back ? back.parentNode : det).insertBefore(p, back ? back.nextSibling : det.firstChild);
  }
  const later = (f) => setTimeout(f, 60);
  window.addEventListener('hashchange', () => later(eventLink));
  window.addEventListener('cosmos:data', () => { evMap = null; later(eventLink); later(missionLinks); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => later(missionLinks)); else later(missionLinks);
})();
