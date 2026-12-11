/* =====================================================================
   COSMOS — camada de dados ao vivo e Centro de Controlo
   Depende de: vendor/astronomy-2.1.19.min.js (Astronomy) e
               vendor/satellite-5.0.0.min.js (satellite)
   e das funções/constantes globais do script principal em index.html
   (CATEGORIES, CONTINENTS, latLngToXY, pathFromCoords, navigate,
    renderCategoryGrid, updateAllCountdowns, showToast…).

   Regra editorial: cada dado mostra a sua fonte, a hora da última
   atualização e o tipo — ao vivo, cálculo, periódico, previsão,
   simulação ou histórico. Nada simulado é apresentado como real.
   ===================================================================== */
(function () {
  'use strict';

  const TZ = 'Europe/Lisbon';
  const LISBOA = { lat: 38.7223, lon: -9.1393, h: 0.06 }; // km
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const DATA = {};
  window.__COSMOS = DATA;

  // ------------------------------------------------------------ formatos
  function fmtDate(iso, precision) {
    const d = new Date(iso);
    if (precision === 'mês') return d.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric', timeZone: TZ });
    if (['trimestre', 'semestre', 'ano', 'quarter 4'].includes(precision)) return `${d.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric', timeZone: TZ })} (aprox.)`;
    return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
  }
  const fmtShort = iso => new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', timeZone: TZ });
  const fmtTime = iso => new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const preciseTime = p => !p || ['minuto', 'segundo', 'hora', 'horas'].includes(p);

  function ago(iso) {
    if (!iso) return 'nunca';
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 0) return 'agora';
    if (s < 90) return 'há menos de 2 min';
    if (s < 3600) return `há ${Math.round(s / 60)} min`;
    if (s < 86400 * 2) return `há ${Math.round(s / 3600)} h`;
    return `há ${Math.round(s / 86400)} dias`;
  }
  function countdown(iso) {
    let diff = new Date(iso).getTime() - Date.now();
    const past = diff < 0; diff = Math.abs(diff);
    const d = Math.floor(diff / 86400e3), h = Math.floor(diff % 86400e3 / 3600e3), m = Math.floor(diff % 3600e3 / 60e3), s = Math.floor(diff % 60e3 / 1e3);
    const p = n => String(n).padStart(2, '0');
    const txt = d > 0 ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}:${p(m)}:${p(s)}`;
    return past ? `há ${txt}` : txt;
  }

  // ------------------------------------------------------------ etiquetas
  const KINDS = {
    aovivo: ['Ao vivo', 'live', 'Calculado agora, no teu browser, a partir de dados orbitais publicados.'],
    calculo: ['Cálculo', 'calc', 'Resultado de cálculo astronómico (Astronomy Engine).'],
    periodico: ['Periódico', 'periodic', 'Recolhido automaticamente de uma fonte oficial a intervalos regulares.'],
    previsao: ['Previsão', 'forecast', 'Data ou valor previsto; pode mudar.'],
    simulacao: ['Simulação', 'sim', 'Modelo ilustrativo simplificado — não representa a posição real.'],
    historico: ['Histórico', 'hist', 'Acontecimento passado, documentado.'],
    curado: ['Curado', 'periodic', 'Introduzido manualmente a partir de uma fonte citada.'],
    feed: ['Periódico', 'periodic', 'Recolhido automaticamente de uma fonte oficial.'],
  };
  function badge(kind) {
    const [label, cls, title] = KINDS[kind] || KINDS.periodico;
    return `<span class="kbadge kbadge-${cls}" title="${esc(title)}">${label}</span>`;
  }
  // Linha de fonte: nome, link e frescura. Marca como desatualizado se passou do limite.
  function srcLine(meta, { staleHours = 30, extra = '' } = {}) {
    if (!meta) return `<div class="src-line">Fonte indisponível.</div>`;
    const when = meta.fetched_at || meta.generated_at || meta.updated;
    const stale = when && (Date.now() - new Date(when).getTime()) / 3600e3 > staleHours;
    return `<div class="src-line">Fonte: ${meta.source_url ? `<a href="${esc(meta.source_url)}" target="_blank" rel="noopener">${esc(meta.source)}</a>` : esc(meta.source || '—')}
      · atualizado <span class="${stale ? 'stale' : ''}" title="${esc(when || '')}">${ago(when)}${stale ? ' (pode estar desatualizado)' : ''}</span>${extra}</div>`;
  }

  async function getJson(name) {
    try {
      const r = await (window.cosmosFetch || fetch)(`data/${name}`, { cache: 'no-cache' }, 20000);
      if (!r.ok) return null;
      return await r.json();
    } catch { return null; }
  }

  // ================================================================ CALENDÁRIO
  const GLYPH = { eclipses: '◐', meteoros: '☄', luas: '○', missoes: '▲', estacoes: '◒', planetas: '◉', cometas: '✶' };

  // Lançamentos de satélites têm painel próprio; não entram nos destaques "do céu".
  const isSkyEvent = e => !(e._cat.key === 'missoes' && e.method === 'feed');
  function allEvents() {
    return (typeof CATEGORIES !== 'undefined' ? CATEGORIES : []).flatMap(c => c.events.map((e, i) => ({ ...e, _cat: c, _idx: i })));
  }
  // Próximo evento "forte": data precisa (não lançamentos "algures em dezembro").
  window.getNextEvent = function () {
    const now = Date.now();
    return allEvents()
      .filter(e => new Date(e.date).getTime() > now && preciseTime(e.precision) && e.visibleFromPT !== false && isSkyEvent(e))
      .sort((a, b) => new Date(a.date) - new Date(b.date))[0] || null;
  };
  window.getUpcomingEvents = function (n = 5) {
    const now = Date.now();
    return allEvents()
      .filter(e => new Date(e.date).getTime() > now && preciseTime(e.precision) && e.visibleFromPT !== false && isSkyEvent(e))
      .sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, n);
  };
  window.renderNextEvent = function () {
    const next = getNextEvent();
    const t = $('#nextEventTitle'), d = $('#nextEventDesc'), m = $('#nextEventMeta');
    if (!next) { if (t) t.textContent = 'Sem eventos disponíveis'; if (d) d.textContent = 'Não foi possível carregar o calendário. Tenta recarregar a página.'; return; }
    if (t) t.innerHTML = `<a href="#calendario/${next._cat.key}/${next._idx}" style="color:inherit;text-decoration:none">${esc(next.title)}</a>`;
    if (d) d.textContent = (next.description || next.short || '').slice(0, 280) + ((next.description || '').length > 280 ? '…' : '');
    if (m) m.innerHTML = `<span><strong>${fmtDate(next.date).toUpperCase()}</strong></span><span>${fmtTime(next.date)} · hora de Portugal</span><span>${esc(next._cat.name)}</span>${badge(next.method === 'calculo' ? 'calculo' : next.forecast ? 'previsao' : 'periodico')}`;
  };
  window.renderUpcoming = function () {
    const el = $('#upcomingList');
    if (!el) return;
    el.innerHTML = getUpcomingEvents(5).map(e => `<li><a class="upcoming-item" href="#calendario/${e._cat.key}/${e._idx}">
      <div class="upcoming-date"><strong>${fmtShort(e.date)}</strong>${new Date(e.date).getFullYear()}</div>
      <div class="upcoming-glyph" aria-hidden="true">${GLYPH[e._cat.key] || '•'}</div>
      <div><div class="upcoming-title">${esc(e.title)}</div><div class="upcoming-sub">${esc(e.short || '')}</div></div>
    </a></li>`).join('') || '<li class="upcoming-item"><div></div><div></div><div class="upcoming-sub">Sem eventos carregados.</div></li>';
  };
  window.updateCountdown = function () {
    const next = getNextEvent();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v).padStart(2, '0'); };
    if (!next) return;
    let diff = new Date(next.date).getTime() - Date.now();
    if (diff <= 0) { renderNextEvent(); renderUpcoming(); return; }
    const d = Math.floor(diff / 86400e3); diff -= d * 86400e3;
    const h = Math.floor(diff / 3600e3); diff -= h * 3600e3;
    const mi = Math.floor(diff / 60e3); diff -= mi * 60e3;
    set('c-days', d); set('c-hours', h); set('c-mins', mi); set('c-secs', Math.floor(diff / 1e3));
  };

  // Bloco extra na página de evento: fonte, precisão e (eclipses) tabela por cidade.
  window.eventExtras = function (ev) {
    let html = '';
    if (ev.cities && ev.cities.length) {
      html += `<div class="src-line">A hora indicada acima é o máximo global do eclipse. As horas em Portugal estão na tabela.</div>`;
      html += `<table class="city-table"><thead><tr><th>Cidade</th><th>Tipo</th><th>Sol coberto</th><th>Início</th><th>Máximo</th><th>Fim</th></tr></thead><tbody>
        ${ev.cities.map(c => `<tr><td>${esc(c.city)}</td><td>${esc(c.kind)}</td><td>${nf(c.obscuration * 100, 1)}%</td><td>${fmtTime(c.begin)}</td><td>${fmtTime(c.peak)}</td><td>${fmtTime(c.end)}</td></tr>`).join('')}
      </tbody></table><div class="src-line">Horas de Portugal. Se a hora de fim coincidir com o pôr do Sol, o Sol põe-se ainda eclipsado.</div>`;
    }
    const kind = ev.method === 'calculo' ? 'calculo' : ev.method === 'curado' ? (ev.forecast ? 'previsao' : 'historico') : (ev.forecast ? 'previsao' : 'periodico');
    const prec = ev.precision ? `Precisão da data: ${esc(ev.precision)}.` : '';
    html += `<div class="event-source">${badge(kind)} Fonte: ${ev.sourceUrl ? `<a href="${esc(ev.sourceUrl)}" target="_blank" rel="noopener">${esc(ev.source)}</a>` : esc(ev.source || '—')}. ${prec}
      ${ev.method === 'calculo' ? 'Calculado para Lisboa; noutros pontos do país os horários diferem alguns minutos.' : ''}
      ${ev.forecast && ev.method !== 'calculo' ? 'Data prevista — confirma junto da fonte antes de planear.' : ''}</div>`;
    return html;
  };
  window.eventDateLabel = (ev) => fmtDate(ev.date, ev.precision);
  window.eventTimeLabel = (ev) => preciseTime(ev.precision) ? `${fmtTime(ev.date)}` : '—';

  // ================================================================ ÓRBITAS (SGP4)
  const SAT = window.satellite;
  const recs = {};
  function satrec(o) { return recs[o.key] || (recs[o.key] = SAT.twoline2satrec(o.line1, o.line2)); }
  function satState(o, date = new Date()) {
    if (!SAT) return null;
    const pv = SAT.propagate(satrec(o), date);
    if (!pv || !pv.position || typeof pv.position === 'boolean') return null;
    const gmst = SAT.gstime(date);
    const gd = SAT.eciToGeodetic(pv.position, gmst);
    const v = pv.velocity;
    return {
      lat: SAT.degreesLat(gd.latitude), lon: SAT.degreesLong(gd.longitude), alt: gd.height,
      speed: Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) * 3600, eci: pv.position, gmst,
    };
  }
  // Direção do Sol (vetor unitário, referencial equatorial) — suficiente para saber se o satélite está iluminado.
  function sunDir(date) {
    const v = window.Astronomy.GeoVector(window.Astronomy.Body.Sun, date, false);
    const L = Math.hypot(v.x, v.y, v.z);
    return { x: v.x / L, y: v.y / L, z: v.z / L };
  }
  function sunlit(eci, date) {
    const s = sunDir(date), RE = 6371;
    const dot = eci.x * s.x + eci.y * s.y + eci.z * s.z;
    if (dot > 0) return true;
    const perp = Math.sqrt(Math.max(0, (eci.x ** 2 + eci.y ** 2 + eci.z ** 2) - dot * dot));
    return perp > RE;
  }
  function sunAltAt(date, lat, lon) {
    const A = window.Astronomy;
    const obs = new A.Observer(lat, lon, 0);
    const eq = A.Equator(A.Body.Sun, date, obs, true, true);
    return A.Horizon(date, obs, eq.ra, eq.dec, 'normal').altitude;
  }
  // Passagens visíveis da ISS sobre um local, nos próximos dias.
  function visiblePasses(o, obs = LISBOA, days = 4) {
    if (!SAT || !window.Astronomy) return [];
    const obsGd = { latitude: obs.lat * Math.PI / 180, longitude: obs.lon * Math.PI / 180, height: obs.h };
    const passes = []; let cur = null;
    const start = Date.now(), end = start + days * 86400e3;
    for (let t = start; t < end; t += 20e3) {
      const date = new Date(t);
      const pv = SAT.propagate(satrec(o), date);
      if (!pv.position) continue;
      const look = SAT.ecfToLookAngles(obsGd, SAT.eciToEcf(pv.position, SAT.gstime(date)));
      const el = look.elevation * 180 / Math.PI;
      if (el > 10) {
        if (!cur) cur = { start: date, max: el, maxAt: date, azStart: look.azimuth * 180 / Math.PI, visible: false };
        if (el > cur.max) { cur.max = el; cur.maxAt = date; }
        cur.end = date; cur.azEnd = look.azimuth * 180 / Math.PI;
        if (!cur.visible && sunAltAt(date, obs.lat, obs.lon) < -6 && sunlit(pv.position, date)) cur.visible = true;
      } else if (cur) {
        if (cur.visible) passes.push(cur);
        cur = null; t += 30 * 60e3; // salta o resto da órbita
      }
    }
    return passes;
  }
  // Local preferido (o mesmo do planeador de observação e do mapa do céu).
  function prefLoc() {
    let l = null; try { l = JSON.parse(localStorage.getItem('cosmos-planetas-local') || 'null'); } catch { /* ignora */ }
    return l && Number.isFinite(l.lat) ? { lat: l.lat, lon: l.lon, h: 0.05, name: l.name || 'Local escolhido', tz: l.tz || TZ } : { ...LISBOA, name: 'Lisboa', tz: TZ };
  }
  const PONTOS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const compass = az => PONTOS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];

  function regionHint(lat, lng) {
    if (lat > 66) return 'Ártico';
    if (lat < -60) return 'Oceano Antártico';
    if (lat > 35 && lat < 72 && lng > -11 && lng < 40) return 'Europa';
    if (lat > 5 && lat < 55 && lng > 40 && lng < 150) return 'Ásia';
    if (lat > -35 && lat < 37 && lng > -18 && lng < 52) return 'África';
    if (lat > 15 && lat < 72 && lng > -170 && lng < -52) return 'América do Norte';
    if (lat < 15 && lat > -56 && lng > -82 && lng < -34) return 'América do Sul';
    if (lat > -45 && lat < -10 && lng > 112 && lng < 155) return 'Austrália';
    if (lng > -70 && lng < 20) return 'Oceano Atlântico';
    if (lng > 20 && lng < 120) return 'Oceano Índico';
    return 'Oceano Pacífico';
  }

  // Mapa reutilizável (página Satélites e Centro de Controlo).
  function buildMap(svg) {
    if (!svg || svg.dataset.built) return;
    svg.dataset.built = '1';
    let h = '<g class="night-layer"></g>';
    for (let lng = -180; lng <= 180; lng += 30) { const x = (lng + 180) / 360 * 800; h += `<line class="graticule${lng === 0 ? ' graticule-major' : ''}" x1="${x}" y1="0" x2="${x}" y2="400"/>`; }
    for (let lat = -90; lat <= 90; lat += 30) { const y = (90 - lat) / 180 * 400; h += `<line class="graticule${lat === 0 ? ' graticule-major' : ''}" x1="0" y1="${y}" x2="800" y2="${y}"/>`; }
    Object.values(typeof CONTINENTS !== 'undefined' ? CONTINENTS : {}).forEach(c => { h += `<path class="continent" d="${window.pathFromCoords(c)}"/>`; });
    const [px, py] = window.latLngToXY(39.5, -8);
    h += `<circle cx="${px}" cy="${py}" r="2.5" fill="var(--corona)"/><text x="${px + 5}" y="${py + 3}" fill="var(--corona)" font-family="Space Mono" font-size="8">PT</text>`;
    h += '<g class="track-layer"></g><g class="obj-layer"></g>';
    svg.innerHTML = h;
  }
  // Zona noturna: pontos onde o Sol está abaixo do horizonte (grelha 4°).
  function drawNight(svg, date) {
    const layer = svg.querySelector('.night-layer'); if (!layer || !window.Astronomy) return;
    const A = window.Astronomy;
    const eq = A.Equator(A.Body.Sun, date, new A.Observer(0, 0, 0), true, false);
    const gst = A.SiderealTime(date); // horas
    const decR = eq.dec * Math.PI / 180;
    let rects = '';
    for (let lon = -180; lon < 180; lon += 4) {
      for (let lat = -88; lat < 90; lat += 4) {
        // altura do Sol no centro da célula (lat+2, lon+2)
        const ha = (gst * 15 + (lon + 2) - eq.ra * 15) * Math.PI / 180;
        const latR = (lat + 2) * Math.PI / 180;
        const alt = Math.asin(Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(ha));
        if (alt < 0) { const [x, y] = window.latLngToXY(lat + 4, lon); rects += `<rect class="night" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(800 / 90 + 0.3).toFixed(1)}" height="${(400 / 45 + 0.3).toFixed(1)}"/>`; }
      }
    }
    layer.innerHTML = rects;
  }
  function drawTrack(svg, o) {
    const layer = svg.querySelector('.track-layer'); if (!layer) return;
    let segs = [], seg = [], prevX = null;
    for (let m = 0; m <= 95; m += 1) {
      const s = satState(o, new Date(Date.now() + m * 60e3)); if (!s) continue;
      const [x, y] = window.latLngToXY(s.lat, s.lon);
      if (prevX !== null && Math.abs(x - prevX) > 400) { segs.push(seg); seg = []; }
      seg.push(`${x.toFixed(1)},${y.toFixed(1)}`); prevX = x;
    }
    segs.push(seg);
    layer.innerHTML = segs.filter(s => s.length > 1).map(s => `<polyline class="track" points="${s.join(' ')}"/>`).join('');
  }
  function drawObjects(svg, objs) {
    const layer = svg.querySelector('.obj-layer'); if (!layer) return;
    layer.innerHTML = objs.map(o => {
      const s = satState(o); if (!s) return '';
      const [x, y] = window.latLngToXY(s.lat, s.lon);
      return `<circle class="obj-${o.key}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${o.key === 'iss' ? 5 : 3.5}"/>
        <text class="obj-label" x="${(x + 7).toFixed(1)}" y="${(y + 3).toFixed(1)}">${esc(o.short)}</text>`;
    }).join('');
  }

  // ---------- página Satélites: ISS calculada a partir do TLE (substitui a simulação antiga)
  let issTimer = null;
  window.startISSTracker = async function () {
    if (!DATA.tle) DATA.tle = await getJson('tle.json');
    const svg = document.getElementById('worldMap');
    if (svg && !svg.dataset.built) { svg.classList.add('ctrl-map'); buildMap(svg); }
    const iss = DATA.tle?.objects?.find(o => o.key === 'iss');
    const status = $('#issStatus'), ind = $('#issIndicator'), note = $('#simNotice'), src = $('#issSource');
    if (!iss || !SAT) {
      if (status) status.textContent = 'INDISPONÍVEL';
      if (ind) ind.className = 'live-indicator error';
      if (note) { note.style.display = 'block'; note.innerHTML = 'Sem elementos orbitais disponíveis neste momento. A posição da ISS não é mostrada para não apresentar dados inventados.'; }
      ['issLat', 'issLng', 'issAlt', 'issVel', 'issOver'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = 'sem dados'; });
      return;
    }
    if (note) { note.style.display = 'block'; note.className = 'simulation-notice'; note.innerHTML = `<strong>Como calculamos:</strong> posição obtida em tempo real no teu browser com o modelo SGP4 (o mesmo usado pelo NORAD) a partir dos elementos orbitais publicados pelo CelesTrak em ${esc(fmtDate(iss.epoch))}, ${esc(fmtTime(iss.epoch))}. Erro típico: poucos quilómetros.`; }
    if (src) src.textContent = `CelesTrak · elementos de ${fmtShort(iss.epoch)}`;
    const tick = () => {
      const s = satState(iss); if (!s) return;
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set('issLat', `${s.lat >= 0 ? '+' : ''}${s.lat.toFixed(2)}°`);
      set('issLng', `${s.lon >= 0 ? '+' : ''}${s.lon.toFixed(2)}°`);
      const alt = document.getElementById('issAlt'); if (alt) alt.innerHTML = `${nf(s.alt)}<span class="iss-data-unit">km</span>`;
      const vel = document.getElementById('issVel'); if (vel) vel.innerHTML = `${nf(s.speed)}<span class="iss-data-unit">km/h</span>`;
      set('issOver', regionHint(s.lat, s.lon));
      if (status) status.textContent = 'AO VIVO · CALCULADO';
      if (ind) ind.className = 'live-indicator';
      if (svg) { drawObjects(svg, DATA.tle.objects); }
    };
    if (svg) { drawNight(svg, new Date()); drawTrack(svg, iss); }
    tick();
    clearInterval(issTimer); issTimer = setInterval(tick, 1000);
  };

  // ================================================================ LUA (cálculo)
  window.renderMoon = function () {
    const A = window.Astronomy, canvas = document.getElementById('moonCanvas');
    if (!A || !canvas) return;
    const now = new Date();
    const angle = A.MoonPhase(now);                       // 0 = Lua nova, 180 = cheia
    const illum = A.Illumination(A.Body.Moon, now).phase_fraction;
    const km = A.GeoMoon(now).Length() * A.KM_PER_AU;
    const nomes = [[11.25, 'Lua nova'], [78.75, 'Crescente'], [101.25, 'Quarto crescente'], [168.75, 'Crescente gibosa'], [191.25, 'Lua cheia'], [258.75, 'Minguante gibosa'], [281.25, 'Quarto minguante'], [348.75, 'Minguante'], [360, 'Lua nova']];
    const nome = nomes.find(([lim]) => angle < lim)[1];
    // Desenho: cada pixel do disco é iluminado se a normal apontar para o Sol.
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, r = Math.min(W, H) / 2 - 8, cx = W / 2, cy = H / 2;
    const img = ctx.createImageData(W, H);
    const th = angle * Math.PI / 180, sx = Math.sin(th), sz = -Math.cos(th); // Sol à direita quando crescente (hemisfério norte)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - cx) / r, dy = (y - cy) / r, d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const dz = Math.sqrt(1 - d2), lit = dx * sx + dz * sz;
      const tex = 0.88 + 0.12 * Math.sin(x * 0.37 + y * 0.21) * Math.cos(y * 0.29 - x * 0.11);
      const b = lit > 0 ? (0.55 + 0.45 * Math.min(1, lit * 3)) * tex : 0.09;
      const i = (y * W + x) * 4;
      img.data[i] = 242 * b; img.data[i + 1] = 236 * b; img.data[i + 2] = 224 * b; img.data[i + 3] = d2 > 0.985 ? 255 * (1 - d2) / 0.015 : 255;
    }
    ctx.clearRect(0, 0, W, H); ctx.putImageData(img, 0, 0);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('moonPhaseName', nome);
    set('moonIllum', `${nf(illum * 100, 1)}%`);
    set('moonDistance', `${nf(km)} km`);
    const prevNew = A.SearchMoonPhase(0, A.MakeTime(new Date(now.getTime() - 30 * 86400e3)), 31);
    let age = prevNew ? (now - prevNew.date) / 86400e3 : null;
    if (age != null && age > 29.6) age -= 29.53;
    set('moonAge', age != null ? `${nf(age, 1)} dias` : '—');
    const full = A.SearchMoonPhase(180, now, 40), nw = A.SearchMoonPhase(0, now, 40);
    set('nextFull', full ? `${fmtShort(full.date)} ${fmtTime(full.date)}` : '—');
    set('nextNew', nw ? `${fmtShort(nw.date)} ${fmtTime(nw.date)}` : '—');
    const sub = document.querySelector('.moon-widget-sub');
    if (sub) sub.innerHTML = `${badge('calculo')} Astronomy Engine · hora de Portugal`;
  };

  // ================================================================ APOD
  function apodMedia(a, cls = 'ratio-wide') {
    if (!a) return `<div class="media-frame ${cls}"><div class="panel-empty" style="border:none">Imagem do dia indisponível.</div></div>`;
    if (a.media_type === 'image' && a.url) return `<div class="media-frame ${cls}"><img src="${esc(a.url)}" alt="${esc(a.title)}" loading="lazy" referrerpolicy="no-referrer"></div>`;
    if (a.video_url && /\.(mp4|webm)(\?|$)/i.test(a.video_url)) return `<div class="media-frame ${cls}"><video src="${esc(a.video_url)}" controls muted playsinline preload="metadata" ${a.url ? `poster="${esc(a.url)}"` : ''}></video></div>`;
    if (a.video_url) return `<div class="media-frame ${cls}"><iframe src="${esc(a.video_url)}" title="${esc(a.title)}" style="width:100%;height:100%;border:0" allowfullscreen loading="lazy"></iframe></div>`;
    return `<div class="media-frame ${cls}"><div class="panel-empty" style="border:none">Hoje a imagem do dia não tem pré-visualização.</div></div>`;
  }
  window.loadAPOD = async function () {
    const a = DATA.apod || (DATA.apod = await getJson('apod.json'));
    const wrap = document.querySelector('.apod-image-wrap');
    if (wrap) wrap.outerHTML = `<div class="apod-image-wrap" style="padding:0;background:none;border:none">${apodMedia(a)}</div>`;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    if (!a) { set('apodTitle', 'Imagem do dia indisponível de momento'); set('apodDate', ''); return; }
    set('apodTitle', a.title);
    set('apodDate', fmtDate(a.date + 'T12:00:00Z').toUpperCase());
    const link = document.getElementById('apodLink'); if (link) link.href = a.page_url || 'https://science.nasa.gov/apod/';
    // descrição e crédito (a explicação original da NASA está em inglês; não publicamos tradução automática)
    let ex = document.getElementById('apodExplain');
    if (!ex && document.getElementById('apodDate')) { ex = document.createElement('div'); ex.id = 'apodExplain'; ex.className = 'apod-explain'; document.getElementById('apodDate').after(ex); }
    if (ex) ex.innerHTML = `${a.copyright ? `<p class="apod-credit">Crédito e direitos: ${esc(String(a.copyright).replace(/\s+/g, ' ').trim())}</p>` : a.tier === 'api.nasa.gov' ? '<p class="apod-credit">Imagem de domínio público (NASA)</p>' : '<p class="apod-credit">Crédito e direitos indicados na página da NASA.</p>'}
      ${a.explanation ? `<details><summary>Explicação original da NASA (em inglês)</summary><p lang="en">${esc(a.explanation)}</p></details>` : ''}`;
    const sub = document.querySelector('.apod-widget-sub');
    if (sub) sub.innerHTML = `${badge('periodico')} Astronomy Picture of the Day · atualizado ${ago(a._meta?.fetched_at)}`;
  };

  // ================================================================ SATÉLITES (página)
  window.updateSatelliteUI = function (sat) {
    const box = document.getElementById('satLive');
    if (!box) return;
    if (!sat) { box.innerHTML = '<div class="panel-empty">Contagem de satélites indisponível.</div>'; return; }
    const star = sat.constellations.find(c => c.key === 'starlink');
    const max = Math.max(...sat.constellations.map(c => c.count));
    box.innerHTML = `
      <div class="sat-totals">
        <div class="sat-total"><span class="sat-total-num"><em>${nf(sat.totals.active)}</em></span><div class="sat-total-label">Satélites ativos</div>
          <p class="sat-total-desc">Objetos classificados como ativos no catálogo público do CelesTrak.</p></div>
        <div class="sat-total"><span class="sat-total-num corona"><em>${star ? nf(star.count) : '—'}</em></span><div class="sat-total-label">Só Starlink</div>
          <p class="sat-total-desc">${star ? `${nf(star.pct, 1)}% de todos os satélites ativos pertencem a uma única constelação.` : ''}</p></div>
        <div class="sat-total"><span class="sat-total-num"><em>${sat.constellations.length - 1}</em></span><div class="sat-total-label">Constelações seguidas aqui</div>
          <p class="sat-total-desc">Contadas pelo nome de cada satélite no catálogo; o resto aparece em "outros".</p></div>
      </div>
      <div class="sat-breakdown"><h3>Distribuição por constelação</h3>
        ${sat.constellations.map(c => `<div class="sat-bar-row"><span class="sat-bar-label">${esc(c.name)}<small style="display:block;color:var(--text-muted);font-size:.7rem">${esc(c.operator)}</small></span>
          <div class="sat-bar" style="--pct:${(c.count / max * 100).toFixed(1)}%;${c.key === 'starlink' ? '--bar-color:var(--corona)' : ''}"></div><span class="sat-bar-val">${nf(c.count)}</span></div>`).join('')}
        ${srcLine(sat._meta, { staleHours: 50 })}
      </div>`;
  };

  // ================================================================ SATÉLITES · passagens visíveis
  function renderPasses() {
    const box = document.getElementById('passOut'); if (!box) return;
    const objs = DATA.tle?.objects || [];
    if (!objs.length || !SAT) { box.innerHTML = '<div class="panel-empty">Elementos orbitais indisponíveis de momento.</div>'; return; }
    const here = prefLoc();
    document.getElementById('passLoc').textContent = `${here.name} (${nf(Math.abs(here.lat), 2)}° ${here.lat >= 0 ? 'N' : 'S'}, ${nf(Math.abs(here.lon), 2)}° ${here.lon >= 0 ? 'E' : 'O'})`;
    const key = document.getElementById('passObj').value, days = +document.getElementById('passDays').value;
    const o = objs.find(x => x.key === key) || objs[0];
    box.innerHTML = '<div class="panel-empty">A calcular…</div>';
    setTimeout(() => {
      const list = visiblePasses(o, here, days);
      const t = d => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: here.tz });
      const age = (Date.now() - new Date(o.epoch).getTime()) / 864e5;
      box.innerHTML = list.length ? `<div class="tbl-scroll" tabindex="0" role="region" aria-label="Passagens visíveis"><table class="pass-tbl"><caption class="sr-only">Passagens visíveis de ${esc(o.short || o.name)}, local: ${esc(here.name)}</caption>
        <thead><tr><th scope="col">Dia</th><th scope="col">Aparece</th><th scope="col">Altura máxima</th><th scope="col">Desaparece</th><th scope="col">Duração</th></tr></thead><tbody>
        ${list.map(p => `<tr><th scope="row">${p.start.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: here.tz })}</th><td>${t(p.start)} · ${compass(p.azStart)}</td><td>${Math.round(p.max)}° às ${t(p.maxAt)}</td><td>${t(p.end)} · ${compass(p.azEnd)}</td><td>${Math.max(1, Math.round((p.end - p.start) / 60e3))} min</td></tr>`).join('')}
        </tbody></table></div>
        <p class="src-line">Horas locais (${esc(here.tz)}). Só passagens com o céu escuro (Sol abaixo de −6°), o satélite iluminado pelo Sol e acima de 10°. Elementos orbitais com ${nf(age, 1)} dia${age >= 2 ? 's' : ''}: ${age > 3 ? 'a previsão pode desviar-se alguns minutos, confirma no próprio dia.' : 'previsão fiável para os próximos dias.'}</p>`
        : `<div class="panel-empty">Nenhuma passagem visível de ${esc(o.short || o.name)} nos próximos ${days} dias (local: ${esc(here.name)}).${o.key === 'hst' && Math.abs(here.lat) > 33 ? ' O Hubble orbita com uma inclinação de 28,5° e quase nunca se vê acima de 10° a latitudes superiores a cerca de 33°.' : ' Acontece quando o satélite só passa de dia ou na sombra da Terra.'}</div>`;
    }, 30);
  }
  function initPasses() {
    if (initPasses.done || !document.getElementById('passOut')) return; initPasses.done = true;
    const sel = document.getElementById('passObj');
    sel.innerHTML = (DATA.tle?.objects || []).map(o => `<option value="${esc(o.key)}">${esc(o.name)}${o.short ? ' (' + esc(o.short) + ')' : ''}</option>`).join('');
    sel.addEventListener('change', renderPasses);
    document.getElementById('passDays').addEventListener('change', renderPasses);
    document.getElementById('passGeo').addEventListener('click', () => {
      const msg = document.getElementById('passMsg');
      if (!navigator.geolocation) { msg.textContent = 'Este browser não permite obter a localização.'; return; }
      msg.textContent = 'A obter a localização…';
      navigator.geolocation.getCurrentPosition(p => {
        const l = { name: 'A minha localização', lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, tzKnown: true };
        try { localStorage.setItem('cosmos-planetas-local', JSON.stringify(l)); } catch { /* ignora */ }
        msg.textContent = ''; window.dispatchEvent(new CustomEvent('cosmos:local', { detail: l }));
      }, () => { msg.textContent = 'Localização recusada ou indisponível. Escolhe o local no planeador de observação.'; }, { timeout: 15000, maximumAge: 600000 });
    });
    renderPasses();
  }
  window.__COSMOS_PASSES = (l, days = 1) => { const iss = (DATA.tle?.objects || []).find(o => o.key === 'iss'); return iss ? visiblePasses(iss, { lat: l.lat, lon: l.lon, h: 0.05 }, days) : []; };
  window.addEventListener('cosmos:local', () => { renderPasses(); if (!document.getElementById('page-controlo')?.hidden) renderControl(); });
  window.addEventListener('cosmos:route', e => { if (e.detail === 'satelites') initPasses(); });

  // ================================================================ MISSÕES (página)
  function updateMissions() {
    const imgs = DATA.missionImages?.images || {};
    document.querySelectorAll('[data-mission]').forEach(card => {
      const id = card.dataset.mission, im = imgs[id];
      const img = card.querySelector('.mission-image'), fb = card.querySelector('.mission-image-fallback'), cr = card.querySelector('.mission-credit');
      if (im && img) {
        img.src = im.src; img.style.display = 'block'; if (fb) fb.style.display = 'none';
        img.onerror = () => { img.style.display = 'none'; if (fb) fb.style.display = 'flex'; };
        if (cr) {
          const autor = im.author ? `${esc(im.author)} · ` : '';
          const lic = im.license ? (im.license_url ? `<a href="${esc(im.license_url)}" target="_blank" rel="noopener">${esc(im.license)}</a> · ` : `${esc(im.license)} · `) : '';
          cr.innerHTML = `Imagem: ${autor}${lic}<a href="${esc(im.file_page)}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
        }
      }
    });
    // Voyager: distância real (JPL Horizons) extrapolada com a velocidade radial.
    const pr = DATA.probes?.probes || [];
    const v1 = pr.find(p => p.key === 'voyager1'), v2 = pr.find(p => p.key === 'voyager2');
    const vEl = document.getElementById('voyagerLive');
    if (vEl) {
      if (v1 && v2) {
        const km = p => p.distance_km + (p.range_rate_kms || 0) * (Date.now() - new Date(p.epoch).getTime()) / 1000;
        vEl.innerHTML = `<span>V1: <strong>${nf(km(v1) / 1e9, 2)} mil M km</strong></span><span>V2: <strong>${nf(km(v2) / 1e9, 2)} mil M km</strong></span>`;
      } else vEl.innerHTML = '<span>Distâncias: <strong>a aguardar dados do JPL</strong></span>';
    }
  }

  // ================================================================ CENTRO DE CONTROLO
  let ctrlTimer = null;
  window.initControl = function () {
    renderControl();
    clearInterval(ctrlTimer);
    ctrlTimer = setInterval(() => {
      if (document.getElementById('page-controlo')?.hidden) return;
      tickControl();
    }, 1000);
  };

  function panel(id, title, sub, kind, body, cls = '') {
    return `<section class="panel ${cls}" id="${id}" aria-labelledby="${id}-h">
      <div class="panel-head"><div><h2 id="${id}-h">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${badge(kind)}</div>
      <div class="panel-body">${body}</div></section>`;
  }

  function renderControl() {
    const root = document.getElementById('ctrlGrid'); if (!root) return;
    const D = DATA;
    const parts = [];

    // --- ISS e estações
    const objs = D.tle?.objects || [];
    parts.push(panel('p-orbit', 'Estações e telescópios em órbita', 'Posição calculada a cada segundo a partir das órbitas publicadas.', 'aovivo', objs.length ? `
      <div class="ctrl-map-wrap"><svg class="ctrl-map" id="ctrlMap" viewBox="0 0 800 400" role="img" aria-label="Mapa-múndi com a posição da ISS, da Tiangong e do Hubble"></svg></div>
      <div class="map-legend"><span><i style="background:var(--status-green)"></i>ISS · trajetória nos próximos 95 min</span><span><i style="background:var(--status-amber)"></i>Tiangong</span><span><i style="background:var(--tech-blue)"></i>Hubble</span><span><i style="background:rgba(0,0,0,.6);border:1px solid #333"></i>Noite</span></div>
      <div class="stat-row" style="margin-top:16px">
        <div class="stat"><span class="stat-label">ISS · latitude</span><span class="stat-value" id="c-iss-lat">—</span></div>
        <div class="stat"><span class="stat-label">ISS · longitude</span><span class="stat-value" id="c-iss-lon">—</span></div>
        <div class="stat"><span class="stat-label">Altitude</span><span class="stat-value" id="c-iss-alt">—</span><span class="stat-unit">km</span></div>
        <div class="stat"><span class="stat-label">Velocidade</span><span class="stat-value" id="c-iss-vel">—</span><span class="stat-unit">km/h</span></div>
        <div class="stat"><span class="stat-label">Por cima de</span><span class="stat-value" id="c-iss-over" style="font-size:1rem">—</span></div>
      </div>
      ${srcLine(D.tle?._meta, { staleHours: 30, extra: ` · modelo SGP4 (satellite.js) · elementos da ISS de ${D.tle?.objects?.[0] ? fmtShort(D.tle.objects[0].epoch) : '—'}` })}`
      : '<div class="panel-empty">Elementos orbitais indisponíveis.</div>', 'panel-wide'));

    // --- Passagens visíveis da ISS no local preferido
    const iss = objs.find(o => o.key === 'iss');
    const here = prefLoc();
    const passes = iss ? visiblePasses(iss, here) : [];
    const tHere = d => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: here.tz });
    parts.push(panel('p-passes', 'Ver a ISS a olho nu', `Próximos 4 dias, céu escuro, ISS iluminada pelo Sol e acima de 10°. Local: <strong>${esc(here.name)}</strong>. <a href="#satelites">Outro local ou satélite →</a>`, 'previsao',
      passes.length ? `<ul class="rowlist">${passes.slice(0, 6).map(p => `<li><div><div class="r-title">${p.start.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'short', timeZone: here.tz })}</div>
        <div class="r-sub">Aparece a ${compass(p.azStart)} às ${tHere(p.start)} · altura máxima ${Math.round(p.max)}° às ${tHere(p.maxAt)} · desaparece a ${compass(p.azEnd)}</div></div>
        <div class="r-right">${tHere(p.start)}<small>${Math.round((p.end - p.start) / 60e3)} min</small></div></li>`).join('')}</ul>
        <div class="src-line">Calculado no teu browser, em hora local (${esc(here.tz)}). A precisão degrada-se com a idade dos elementos orbitais; confirma no próprio dia.</div>`
        : `<div class="panel-empty">${iss ? `Sem passagens visíveis no local escolhido (${esc(here.name)}) nos próximos 4 dias (acontece quando a ISS só passa de dia ou na sombra da Terra).` : 'Elementos orbitais indisponíveis.'}</div>`, 'panel-third'));

    // --- Próximos lançamentos
    const L = (D.launches?.launches || []).filter(l => new Date(l.net).getTime() > Date.now() - 3 * 3600e3);
    const n0 = L[0];
    const pillCls = s => s === 'Go' ? 'pill-go' : 'pill-tbc';
    parts.push(panel('p-launch', 'Próximos lançamentos', 'Todos os lançamentos orbitais previstos no mundo. <a href="/lancamentos/index.html">Calendário completo →</a>', 'previsao', n0 ? `
      <div class="launch-next">${n0.image ? `<img src="${esc(n0.image)}" alt="" loading="lazy">` : '<div></div>'}
        <div><span class="pill ${pillCls(n0.status)}">${esc(n0.status_label || '—')}</span><h3>${esc(n0.mission || n0.name)}</h3>
          <div class="r-sub">${esc(n0.rocket || '')} · ${esc(n0.provider || '')}<br>${esc(n0.pad_location || '')}</div>
          <div class="launch-cd" id="c-launch-cd" data-net="${esc(n0.net)}">—</div>
          <div class="r-sub">${preciseTime(n0.net_precision) ? `${fmtDate(n0.net)} · ${fmtTime(n0.net)} (hora de Portugal)` : `Data aproximada: ${fmtDate(n0.net, n0.net_precision)}`}</div></div></div>
      <ul class="rowlist">${L.slice(1, 7).map(l => `<li><div><div class="r-title">${esc(l.mission || l.name)}</div><div class="r-sub"><span class="pill ${pillCls(l.status)}">${esc(l.status_label || '—')}</span>${esc(l.rocket || '')} · ${esc(l.pad_location || '')}</div></div>
        <div class="r-right">${preciseTime(l.net_precision) ? `${fmtShort(l.net)}<small>${fmtTime(l.net)}</small>` : `${new Date(l.net).toLocaleDateString('pt-PT', { month: 'short', year: 'numeric', timeZone: TZ })}<small>aprox.</small>`}</div></li>`).join('')}</ul>
      ${srcLine(D.launches._meta, { staleHours: 8 })}` : '<div class="panel-empty">Lista de lançamentos indisponível.</div>', 'panel-two-thirds'));

    // --- Clima espacial
    const sw = D.spaceWeather;
    const kpNow = sw?.kp?.[sw.kp.length - 1];
    const kpTxt = k => k >= 7 ? 'tempestade forte' : k >= 5 ? 'tempestade geomagnética' : k >= 4 ? 'agitado' : 'calmo';
    const bars = sw ? [...sw.kp.slice(-16).map(k => ({ ...k, f: false })), ...(sw.forecast || []).slice(0, 8).map(k => ({ ...k, f: true }))] : [];
    parts.push(panel('p-sw', 'Clima espacial', 'Atividade geomagnética da Terra (índice Kp, 0–9). Kp ≥ 5 é tempestade; em Portugal, auroras só com Kp ≥ 8 e raramente. <a href="/sol/index.html">Monitor solar e auroras →</a>', 'periodico', sw && kpNow ? `
      <div class="stat-row"><div class="stat"><span class="stat-label">Kp agora</span><span class="stat-value">${nf(kpNow.kp, 1)}</span><span class="stat-unit">${kpTxt(kpNow.kp)}</span></div>
        <div class="stat"><span class="stat-label">Medição</span><span class="stat-value" style="font-size:1rem">${fmtShort(kpNow.time)} ${fmtTime(kpNow.time)}</span></div></div>
      <div class="kp-bars" role="img" aria-label="Índice Kp das últimas 48 horas e previsão">${bars.map(b => `<div class="kp-bar ${b.kp >= 7 ? 'kp-7' : b.kp >= 5 ? 'kp-5' : ''} ${b.f ? 'forecast' : ''}" style="height:${Math.max(4, b.kp / 9 * 100)}%" title="${fmtShort(b.time)} ${fmtTime(b.time)} · Kp ${b.kp}${b.f ? ' (previsão)' : ''}"></div>`).join('')}</div>
      <div class="kp-axis"><span>48 h atrás</span><span>agora</span><span>previsão 24 h</span></div>
      ${sw.scales?.current ? `<div class="scales">${['G', 'S', 'R'].map(k => `<span class="scale ${sw.scales.current[k] > 0 ? 'on' : ''}" title="${{ G: 'Tempestade geomagnética', S: 'Tempestade de radiação solar', R: 'Apagão de rádio' }[k]}">${k} <b>${sw.scales.current[k]}</b></span>`).join('')}<span class="r-sub" style="align-self:center">Escalas NOAA (0 = nada a registar, 5 = extremo)</span></div>` : ''}
      ${srcLine(sw._meta, { staleHours: 8 })}` : '<div class="panel-empty">Dados de clima espacial indisponíveis.</div>', 'panel-third'));

    // --- APOD
    const a = D.apod;
    parts.push(panel('p-apod', 'Imagem astronómica do dia', 'Escolhida e explicada por astrónomos profissionais (NASA).', 'periodico', a ? `
      ${apodMedia(a)}<div class="media-title">${esc(a.title)}</div>
      <div class="media-text clamp" lang="en">${esc(a.explanation || '')}</div>
      <div class="media-cap">${a.copyright ? `Crédito: ${esc(a.copyright)} · ` : ''}${fmtDate(a.date + 'T12:00:00Z')} · texto original em inglês · <a href="${esc(a.page_url || 'https://science.nasa.gov/apod/')}" target="_blank" rel="noopener" style="color:var(--corona)">ver na NASA →</a></div>
      ${srcLine(a._meta, { staleHours: 36 })}` : '<div class="panel-empty">Imagem do dia indisponível.</div>', 'panel-two-thirds'));

    // --- Marte
    const M = D.mars;
    const rover = (r, nome, loc) => r ? `<div><div class="media-frame ratio-square"><img src="${esc(r.image)}" alt="Imagem em bruto do ${nome}, sol ${r.sol}" loading="lazy"></div>
      <div class="media-cap"><strong>${nome}</strong> · ${loc}<br>Sol ${nf(r.sol)}${r.taken_utc ? ` · ${fmtShort(r.taken_utc + (r.taken_utc.endsWith('Z') ? '' : 'Z'))}` : ''} · ${esc(r.camera || '')}<br>${esc(r.credit || '')} · <a href="${esc(r.page)}" target="_blank" rel="noopener" style="color:var(--corona)">mais imagens</a></div></div>`
      : `<div class="panel-empty">${nome}: sem imagem recente.</div>`;
    parts.push(panel('p-mars', 'Marte, agora', 'As imagens mais recentes enviadas pelos rovers, em bruto (sem processamento).', 'periodico', M ? `
      <div class="mars-pair">${rover(M.perseverance, 'Perseverance', 'cratera Jezero')}${rover(M.curiosity, 'Curiosity', 'cratera Gale')}</div>
      <div class="src-line">Um "sol" é um dia marciano (24 h 39 min), contado desde a aterragem.</div>${srcLine(M._meta, { staleHours: 50 })}` : '<div class="panel-empty">Imagens de Marte indisponíveis.</div>', 'panel-third'));

    // --- Sondas
    const P = D.probes;
    parts.push(panel('p-probes', 'Onde estão as sondas', 'Distância à Terra (JPL Horizons), atualizada continuamente a partir da velocidade medida.', 'periodico', P?.probes?.length ? `
      <div class="table-scroll"><table class="probe-table"><thead><tr><th>Sonda</th><th>Distância à Terra</th><th>Tempo do sinal</th><th>Variação</th></tr></thead><tbody>
      ${P.probes.map(p => `<tr><td>${esc(p.name)}<small>${esc(p.agency)} · lançada ${new Date(p.launched).getFullYear()}</small></td>
        <td class="num" data-probe="${esc(p.key)}">${nf(p.distance_km / 1e6, 1)} M km<small>${nf(p.distance_au, 3)} UA</small></td>
        <td class="num">${p.light_time_s > 3600 ? `${nf(p.light_time_s / 3600, 1)} h` : `${nf(p.light_time_s / 60, 1)} min`}<small>à velocidade da luz</small></td>
        <td class="num">${p.range_rate_kms >= 0 ? '+' : ''}${nf(p.range_rate_kms, 2)} km/s<small>${p.range_rate_kms >= 0 ? 'a afastar-se' : 'a aproximar-se'}</small></td></tr>`).join('')}
      </tbody></table></div>${srcLine(P._meta, { staleHours: 50 })}` : '<div class="panel-empty">A aguardar a primeira recolha automática ao JPL Horizons.<br>Os dados aparecem aqui depois da próxima atualização do site.</div>', 'panel-two-thirds'));

    // --- Asteroides
    const CA = (D.closeApproaches?.approaches || []).filter(x => new Date(x.date) > Date.now()).slice(0, 7);
    parts.push(panel('p-neo', 'Asteroides próximos', 'Próximas passagens a menos de ~19 distâncias lunares, de objetos com ≥ ~30 m.', 'previsao', CA.length ? `
      <ul class="rowlist">${CA.map(x => `<li><div><div class="r-title"><a href="/asteroides/index.html">${esc(x.designation)}</a></div>
        <div class="r-sub">~${esc(x.diameter_label)} · ${nf(x.v_rel_kms, 1)} km/s</div></div>
        <div class="r-right">${nf(x.dist_ld, 1)} LD<small>${fmtShort(x.date)} ${new Date(x.date).getFullYear()}</small></div></li>`).join('')}</ul>
      <div class="src-line">LD = distância Terra–Lua (384 400 km). Nenhuma destas passagens tem risco de impacto. <a href="/asteroides/index.html">Órbitas, classes e lista de vigilância de impacto →</a></div>${srcLine(D.closeApproaches._meta, { staleHours: 50 })}`
      : '<div class="panel-empty">A aguardar a primeira recolha automática ao JPL (Small-Body Database).</div>', 'panel-third'));

    // --- Notícias
    const N = D.news?.articles || [];
    parts.push(panel('p-news', 'Notícias e comunicados', 'Agências espaciais e imprensa especializada. Títulos no idioma original (inglês).', 'periodico', N.length ? `
      <ul class="rowlist">${N.slice(0, 8).map(n => `<li><div><div class="r-title" lang="en"><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a></div><div class="r-sub">${esc(n.site || '')}</div></div>
        <div class="r-right">${fmtShort(n.published_at)}<small>${ago(n.published_at)}</small></div></li>`).join('')}</ul>${srcLine(D.news._meta, { staleHours: 8 })}`
      : '<div class="panel-empty">Notícias indisponíveis.</div>', 'panel-two-thirds'));

    // --- Próximos no céu (calendário calculado)
    const up = getUpcomingEvents(6);
    parts.push(panel('p-sky', 'A seguir no céu de Portugal', 'Do calendário calculado (eclipses, Lua, planetas, meteoros).', 'calculo', up.length ? `
      <ul class="rowlist">${up.map(e => `<li><a class="row-a" href="#calendario/${e._cat.key}/${e._idx}"><div><div class="r-title">${esc(e.title)}</div><div class="r-sub">${esc(e.short || '')}</div></div>
        <div class="r-right">${fmtShort(e.date)}<small data-cd="${esc(e.date)}">—</small></div></a></li>`).join('')}</ul>
      <div class="src-line"><a href="#calendario">Calendário completo →</a></div>` : '<div class="panel-empty">Calendário indisponível.</div>', 'panel-third'));

    // --- Estado das fontes
    const F = D.status?.feeds || {};
    parts.push(panel('p-status', 'Estado das fontes de dados', 'Transparência: de onde vem cada dado e quando foi recolhido pela última vez.', 'periodico', Object.keys(F).length ? `
      <div class="table-scroll"><table class="probe-table"><thead><tr><th>Dados</th><th>Fonte</th><th>Tipo</th><th>Último dado válido</th><th>Estado</th></tr></thead><tbody>
      ${Object.values(F).map(f => `<tr><td>${esc(f.label)}</td><td>${f.source_url ? `<a href="${esc(f.source_url)}" target="_blank" rel="noopener" style="color:var(--text)">${esc(f.source)}</a>` : esc(f.source)}</td>
        <td>${badge(f.kind)}</td><td class="num">${f.last_success ? `${fmtShort(f.last_success)} ${fmtTime(f.last_success)}<small>${ago(f.last_success)}</small>` : '—'}</td>
        <td>${f.ok === true ? '<span class="feed-ok">● a funcionar</span>' : f.ok === false ? `<span class="feed-bad" title="${esc(f.error || '')}">● última tentativa falhou</span><small style="display:block;color:var(--text-muted)">mostra-se o último dado válido</small>` : '<span class="feed-wait">● a aguardar</span>'}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="src-line">Os dados são recolhidos automaticamente a cada 3 horas. Se uma fonte falhar, o site continua a mostrar o último valor válido com a respetiva data.</div>` : '<div class="panel-empty">Estado indisponível.</div>', 'panel-wide'));

    root.innerHTML = parts.join('');
    const map = document.getElementById('ctrlMap');
    if (map && objs.length) { buildMap(map); drawNight(map, new Date()); if (iss) drawTrack(map, iss); }
    tickControl();
    if (typeof window.updateAllCountdowns === 'function') window.updateAllCountdowns();
  }

  let lastSlow = 0;
  function tickControl() {
    const objs = DATA.tle?.objects || [];
    const iss = objs.find(o => o.key === 'iss');
    const map = document.getElementById('ctrlMap');
    if (iss) {
      const s = satState(iss);
      if (s) {
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('c-iss-lat', `${s.lat >= 0 ? '+' : ''}${s.lat.toFixed(2)}°`); set('c-iss-lon', `${s.lon >= 0 ? '+' : ''}${s.lon.toFixed(2)}°`);
        set('c-iss-alt', nf(s.alt)); set('c-iss-vel', nf(s.speed)); set('c-iss-over', regionHint(s.lat, s.lon));
      }
      if (map) drawObjects(map, objs);
    }
    const cd = document.getElementById('c-launch-cd');
    if (cd) cd.textContent = new Date(cd.dataset.net) > Date.now() ? `T− ${countdown(cd.dataset.net)}` : 'Janela a decorrer ou concluído';
    if (Date.now() - lastSlow > 60e3 && map && iss) { lastSlow = Date.now(); drawNight(map, new Date()); drawTrack(map, iss); }
    document.querySelectorAll('[data-probe]').forEach(td => {
      const p = DATA.probes?.probes?.find(x => x.key === td.dataset.probe); if (!p) return;
      const km = p.distance_km + (p.range_rate_kms || 0) * (Date.now() - new Date(p.epoch).getTime()) / 1000;
      td.innerHTML = `${nf(km / 1e6, km > 1e9 ? 0 : 1)} M km<small>${nf(km / 149597870.7, 3)} UA · ${nf(km)} km</small>`;
    });
  }

  // ================================================================ PÁGINA INICIAL — "Agora no cosmos"
  function renderNowStrip() {
    const el = document.getElementById('nowStrip'); if (!el) return;
    const a = DATA.apod, L = (DATA.launches?.launches || []).filter(l => new Date(l.net) > Date.now() && preciseTime(l.net_precision));
    const sw = DATA.spaceWeather, k = sw?.kp?.[sw.kp.length - 1];
    el.innerHTML = `
      <div class="now-card" onclick="navigate('controlo')">${badge('periodico')}${apodMedia(a)}<h3>${esc(a?.title || 'Imagem do dia')}</h3><div class="muted">Imagem astronómica do dia · NASA</div></div>
      <div class="now-stack">
        <div class="now-card" onclick="navigate('controlo')">${badge('aovivo')}<h3>ISS agora</h3><div class="big" id="now-iss">—</div><div class="muted" id="now-iss-sub">Calculado a partir da órbita publicada</div></div>
        <div class="now-card" onclick="navigate('controlo')">${badge('periodico')}<h3>Clima espacial</h3><div class="big">${k ? `Kp ${nf(k.kp, 1)}` : '—'}</div><div class="muted">${k ? (k.kp >= 5 ? 'Tempestade geomagnética em curso' : 'Campo magnético da Terra calmo') : 'Indisponível'}</div></div>
      </div>
      <div class="now-stack">
        <div class="now-card" onclick="navigate('controlo')">${badge('previsao')}<h3>Próximo lançamento</h3>${L[0] ? `<div class="big" id="now-launch" data-net="${esc(L[0].net)}">—</div><div class="muted">${esc(L[0].mission || L[0].name)} · ${esc(L[0].rocket || '')}</div>` : '<div class="muted">Indisponível</div>'}</div>
        <div class="now-card" onclick="navigate('sistema-solar')">${badge('calculo')}<h3>Lua hoje</h3><div class="big" id="now-moon">—</div><div class="muted" id="now-moon-sub"></div></div>
      </div>`;
    tickNow();
  }
  function tickNow() {
    const iss = DATA.tle?.objects?.find(o => o.key === 'iss');
    const s = iss && satState(iss);
    const e1 = document.getElementById('now-iss');
    if (e1 && !s && DATA.tle !== undefined) { e1.textContent = 'Sem dados'; const sub = document.getElementById('now-iss-sub'); if (sub) sub.textContent = 'Elementos orbitais indisponíveis de momento.'; }
    if (e1 && s) { e1.textContent = regionHint(s.lat, s.lon); document.getElementById('now-iss-sub').textContent = `${s.lat.toFixed(1)}°, ${s.lon.toFixed(1)}° · ${nf(s.alt)} km de altitude`; }
    const e2 = document.getElementById('now-launch'); if (e2) e2.textContent = `T− ${countdown(e2.dataset.net)}`;
    const e3 = document.getElementById('now-moon');
    if (e3 && window.Astronomy && !e3.dataset.done) {
      const A = window.Astronomy, ill = A.Illumination(A.Body.Moon, new Date()).phase_fraction, ang = A.MoonPhase(new Date());
      e3.textContent = `${nf(ill * 100)}% iluminada`; e3.dataset.done = '1';
      document.getElementById('now-moon-sub').textContent = ang < 180 ? 'Em fase crescente' : 'Em fase minguante';
    }
  }

  // ================================================================ ARQUIVO (curado, com fonte e estado)
  const ST_LABEL = { verificado: '', a_verificar: 'A verificar', revisao: 'Revisão científica necessária', corrigido: 'Corrigido', desatualizado: 'Desatualizado' };
  function renderArchive(arc) {
    const el = document.getElementById('archiveList');
    if (!el) return;
    if (!arc?.entries?.length) { el.innerHTML = '<li class="historic-entry"><div class="historic-content"><p>Não foi possível carregar o arquivo. Recarrega a página.</p></div></li>'; return; }
    const all = [...arc.entries].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    // filtros da cronologia: categoria, época e pesquisa
    let tools = document.getElementById('archiveTools');
    if (!tools) {
      tools = document.createElement('div'); tools.id = 'archiveTools'; tools.className = 'archive-tools';
      const cats = [...new Set(all.map(e => e.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
      tools.innerHTML = `<div class="filters" role="group" aria-label="Filtrar por categoria"><button type="button" aria-pressed="true" data-arcat="">Todas</button>${cats.map(c => `<button type="button" aria-pressed="false" data-arcat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        <div class="archive-row"><label class="pn-date">Época <select id="archiveEra"><option value="">Todas</option><option value="0-1956">Antes da era espacial (até 1956)</option><option value="1957-1999">Era espacial (1957–1999)</option><option value="2000-2019">2000–2019</option><option value="2020-9999">Desde 2020</option></select></label>
        <label class="pn-date">Pesquisar <input type="search" id="archiveQ" placeholder="Ex.: Lua, Hubble, eclipse"></label><span class="muted" id="archiveN" role="status"></span></div>`;
      el.parentNode.insertBefore(tools, el);
      tools.addEventListener('click', ev => { const b = ev.target.closest('[data-arcat]'); if (!b) return; tools.querySelectorAll('[data-arcat]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderArchive(arc); });
      tools.querySelector('#archiveEra').addEventListener('change', () => renderArchive(arc));
      tools.querySelector('#archiveQ').addEventListener('input', () => renderArchive(arc));
    }
    const cat = tools.querySelector('[data-arcat][aria-pressed="true"]')?.dataset.arcat || '';
    const era = tools.querySelector('#archiveEra').value, q = tools.querySelector('#archiveQ').value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const list = all.filter(e => {
      const y = +String(e.date).slice(0, 4);
      if (cat && e.category !== cat) return false;
      if (era) { const [a, b] = era.split('-').map(Number); if (y < a || y > b) return false; }
      if (q && !(e.title + ' ' + e.description + ' ' + (e.category || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q)) return false;
      return true;
    });
    tools.querySelector('#archiveN').textContent = `${list.length} de ${all.length} entradas`;
    if (!list.length) { el.innerHTML = '<li class="historic-entry"><div class="historic-content"><p>Nenhuma entrada com estes filtros.</p></div></li>'; return; }
    el.innerHTML = list.map(e => {
      const st = ST_LABEL[e.status] ? `<span class="archive-status st-${esc(e.status)}" title="${esc(e.review_note || '')}">${esc(ST_LABEL[e.status])}</span>` : '';
      const src = (e.sources || []).map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join(' · ');
      const hist = (e.history || []).at(-1);
      return `<li class="historic-entry" id="arquivo-${esc(e.id)}">
        <div class="historic-year">${esc(String(e.date).slice(0, 4))}<span>${esc(e.date_label || '')}</span></div>
        <div class="historic-glyph">${esc(e.glyph || '•')}</div>
        <div class="historic-content"><h4>${esc(e.title)}${st}</h4><p>${esc(e.description)}</p>
          <div class="archive-src">Fonte: ${src || '—'} · revisto a ${esc(e.last_verified || '—')}${hist ? ` · <span title="${esc(hist.change)}">última alteração ${esc(hist.date)}</span>` : ''}<button type="button" class="report-link" data-report="${esc(e.id)}" data-title="${esc(e.title)}">Comunicar erro</button></div></div>
        <div class="historic-cat">${esc(e.category || '')}</div>
      </li>`;
    }).join('');
    const lg = document.getElementById('archiveLegend');
    if (lg) lg.textContent = `Arquivo curado à mão · ${all.length} entradas · revisto a ${arc._meta?.last_review || '—'}. Cada entrada indica a fonte primária e o estado de verificação.`;
  }

  // ================================================================ COMUNICAR ERRO
  function setupReports() {
    const dlg = document.getElementById('reportDialog');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    const form = document.getElementById('reportForm'), st = document.getElementById('reportStatus'), btn = document.getElementById('reportSend');
    let target = null;
    document.addEventListener('click', ev => {
      const b = ev.target.closest('[data-report]');
      if (!b) return;
      target = { ref: b.dataset.report, title: b.dataset.title, page: location.hash.slice(1) || 'home' };
      document.getElementById('reportAbout').textContent = `Sobre: ${target.title}`;
      st.textContent = ''; form.reset(); btn.disabled = false; dlg.showModal();
    });
    document.getElementById('reportCancel').addEventListener('click', () => dlg.close());
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (!target || typeof API_BASE === 'undefined') return;
      btn.disabled = true; st.textContent = 'A enviar…';
      try {
        const r = await (window.cosmosFetch || fetch)(`${API_BASE}/api/reports`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ref: target.ref, page: target.page, title: target.title, message: document.getElementById('reportText').value.trim(), source_url: document.getElementById('reportUrl').value.trim() || null }),
        }, 60000);
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
        st.textContent = 'Obrigado. O relatório foi registado para revisão editorial.';
        setTimeout(() => dlg.close(), 1800);
      } catch (err) {
        st.textContent = err.message === 'too_many_reports' ? 'Demasiados relatórios seguidos. Tenta daqui a uns minutos.' : 'Não foi possível enviar agora. Tenta mais tarde.';
        btn.disabled = false;
      }
    });
  }

  // ================================================================ ACESSIBILIDADE DOS CARTÕES
  // Cartões e linhas que navegam com onclick passam a ser focáveis e ativáveis com Enter/Espaço.
  function enhanceClickables(root = document) {
    root.querySelectorAll('[onclick]:not(a):not(button):not([tabindex])').forEach(el => {
      el.tabIndex = 0;
      if (!el.getAttribute('role')) el.setAttribute('role', 'link');
    });
  }
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const el = ev.target;
    if (el instanceof HTMLElement && el.matches('[onclick][role="link"], [onclick][role="button"]')) { ev.preventDefault(); el.click(); }
  });
  new MutationObserver(() => enhanceClickables()).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });

  // ================================================================ ARRANQUE
  async function boot() {
    const [events, sat, apod, tle, launches, news, sw, ca, probes, mars, mimg, status, archive] = await Promise.all([
      getJson('events.json'), getJson('satellites.json'), getJson('apod.json'), getJson('tle.json'), getJson('launches.json'),
      getJson('news.json'), getJson('space-weather.json'), getJson('close-approaches.json'), getJson('probes.json'),
      getJson('mars-photos.json'), getJson('mission-images.json'), getJson('status.json'), getJson('curated/archive.json'),
    ]);
    Object.assign(DATA, { events, sat, apod, tle, launches, news, spaceWeather: sw, closeApproaches: ca, probes, mars, missionImages: mimg, status });
    if (events?.categories) { CATEGORIES.length = 0; events.categories.forEach(c => CATEGORIES.push(c)); }
    else {
      const bento = document.getElementById('catBento');
      if (bento) bento.innerHTML = '<div class="panel-empty" style="grid-column:1/-1">Não foi possível carregar o calendário. Verifica a ligação e recarrega a página.</div>';
    }
    if (typeof window.renderCategoryGrid === 'function') window.renderCategoryGrid();
    renderNextEvent(); renderUpcoming(); updateCountdown();
    updateSatelliteUI(sat); updateMissions(); if ((location.hash.slice(1).split('/')[0]) === 'satelites') initPasses(); renderNowStrip(); renderArchive(archive); setupReports();
    const calSrc = document.getElementById('calSource');
    if (calSrc && events?._meta) calSrc.innerHTML = `${badge('calculo')} Gerado ${ago(events._meta.generated_at)} com ${esc(events._meta.engine)} para ${esc(events._meta.reference_observer)}. Lançamentos e asteroides vêm de fontes oficiais, indicadas em cada evento.`;
    enhanceClickables();
    window.__COSMOS_UTIL = { esc, nf, fmtDate, fmtShort, fmtTime, ago, countdown, badge, TZ };
    window.dispatchEvent(new Event('cosmos:data'));
    window.navigate(); // renderiza a rota atual já com os dados (inclui ligações diretas a eventos)
    setInterval(() => { updateCountdown(); tickNow(); }, 1000);
  }

  boot();
})();
