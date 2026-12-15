/* COSMOS · Fase 3 visual — Atmosfera e Oceanos.
   WeatherMap: mapa de Portugal com as observações das estações do IPMA (temperatura, vento, humidade, chuva) e os avisos.
   Gráficos da cidade: observações do IPMA (últimas 24 h) e previsão do modelo (Open-Meteo, CC BY 4.0) nas mesmas escalas,
   sempre distinguidas (linha cheia = observação, tracejado = previsão). OceanMap: previsão oficial do IPMA nos pontos da costa
   e corrente à superfície do modelo (Open-Meteo / Copernicus Marine). Diagramas educativos identificados como tal. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => n == null || !Number.isFinite(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const DIR = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSO: 202.5, SO: 225, OSO: 247.5, O: 270, ONO: 292.5, NO: 315, NNO: 337.5, W: 270, NW: 315, SW: 225 };
  const get = (f) => (window.cosmosFetch ? window.cosmosFetch('data/' + f, {}, 20000) : fetch('data/' + f)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  let ATM = null, OM = null, OC = null, P = null;
  // Leaflet é carregado só quando é preciso (como no Planeta Agora e no planeador)
  let LP = null;
  const leaflet = () => window.L ? Promise.resolve() : LP ||= new Promise((ok, fail) => {
    if (!document.querySelector('link[href*="leaflet.css"]')) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet-1.9.4/leaflet.css'; document.head.appendChild(css); }
    const js = document.createElement('script'); js.src = 'vendor/leaflet-1.9.4/leaflet.js'; js.onload = ok; js.onerror = () => { LP = null; fail(new Error('leaflet')); }; document.head.appendChild(js);
  });
  const load = () => P ||= Promise.all([get('atmosfera.json'), get('openmeteo.json'), get('oceanos.json')]).then(([a, o, c]) => { ATM = a; OM = o; OC = c; });
  const hoursAgo = (iso) => (Date.now() - Date.parse(iso)) / 3600e3;
  const OSM = () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 12, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' });
  const REGIONS = { continente: [[36.8, -9.8], [42.2, -6.1]], madeira: [[32.55, -17.35], [33.15, -16.2]], acores: [[36.8, -31.4], [39.8, -24.9]] };
  const tempColor = (t) => t == null ? '#666' : t < 0 ? '#6f8fe8' : t < 5 ? '#7fb2ee' : t < 10 ? '#8fd3e0' : t < 15 ? '#9fe0a8' : t < 20 ? '#e6df8a' : t < 25 ? '#f0b467' : t < 30 ? '#ee8a4e' : '#e05a4a';
  const waveColor = (h) => h == null ? '#666' : h < 1 ? '#7fd3c0' : h < 2 ? '#8fc4ee' : h < 3 ? '#e6df8a' : h < 4 ? '#f0b467' : h < 6 ? '#ee8a4e' : '#e05a4a';
  const sstColor = (t) => t == null ? '#666' : t < 14 ? '#6f8fe8' : t < 16 ? '#8fc4ee' : t < 18 ? '#9fe0a8' : t < 20 ? '#e6df8a' : t < 22 ? '#f0b467' : '#ee8a4e';
  const warnRank = { red: 3, orange: 2, yellow: 1 };
  const WLABEL = { red: 'vermelho', orange: 'laranja', yellow: 'amarelo' };
  const arrow = (deg, col = '#e9eef6') => `<svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true"><g transform="rotate(${(deg + 180) % 360})"><path d="M0 -9 L4 4 L0 1.5 L-4 4Z" fill="${col}"/></g></svg>`;

  // =============================================================== ATMOSFERA · mapa
  let wxMap = null, wxLayer = null, wxVar = 'temp';
  function cityWarn(c) {
    const area = (c.area || '').toUpperCase();
    return (ATM.warnings || []).filter((w) => (w.area_id || '').toUpperCase() === area && Date.parse(w.end) > Date.now()).sort((a, b) => warnRank[b.level] - warnRank[a.level])[0];
  }
  function markerHtml(c) {
    const o = c.observation, old = o && hoursAgo(o.time) > 3;
    let v = '—', col = '#555', extra = '';
    if (wxVar === 'temp' && o?.temperature_c != null) { v = nf(o.temperature_c, 1) + '°'; col = tempColor(o.temperature_c); }
    if (wxVar === 'vento' && o?.wind_kmh != null) { v = nf(o.wind_kmh) + ' km/h'; col = '#8fc4ee'; extra = o.wind_dir && DIR[o.wind_dir] != null ? arrow(DIR[o.wind_dir]) : ''; }
    if (wxVar === 'humidade' && o?.humidity_pct != null) { v = nf(o.humidity_pct) + '%'; col = `hsl(200 70% ${80 - o.humidity_pct * 0.35}%)`; }
    if (wxVar === 'chuva' && o) { const mm = (o.series_24h || []).reduce((s, p) => s + (p.precip || 0), 0); v = nf(mm, 1) + ' mm'; col = mm > 10 ? '#5b82e8' : mm > 1 ? '#8fc4ee' : '#9aa3b5'; }
    if (wxVar === 'avisos') { const w = cityWarn(c); v = w ? esc(w.type) : 'sem avisos'; col = w ? { yellow: '#f2d14b', orange: '#f0913a', red: '#e0443a' }[w.level] : '#5a6a5a'; }
    return `<div class="wx-pin${old ? ' old' : ''}" style="--c:${col}">${extra}<b>${v}</b><span>${esc(c.name)}</span></div>`;
  }
  function drawWx() {
    if (!wxMap) return;
    wxLayer?.remove(); wxLayer = L.layerGroup().addTo(wxMap);
    ATM.cities.forEach((c, i) => {
      const m = L.marker([c.lat, c.lon], { icon: L.divIcon({ className: 'wx-icon', html: markerHtml(c), iconSize: null }), keyboard: true, title: c.name, alt: c.name });
      m.on('click', () => selectCity(i)); m.addTo(wxLayer);
    });
    const obs = ATM.cities.map((c) => c.observation?.time).filter(Boolean).sort().at(-1);
    $('wxNote').innerHTML = wxVar === 'chuva' ? 'Precipitação acumulada nas últimas 24 horas, medida nas estações automáticas do IPMA.'
      : wxVar === 'avisos' ? `Aviso mais grave em vigor no distrito ou ilha de cada cidade (IPMA). ${(ATM.warnings || []).length} avisos no total.`
      : `Última observação das estações automáticas do IPMA${obs ? ', ' + new Date(obs).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' }) : ''}. Valores com contorno tracejado: observação com mais de 3 horas.`;
  }
  function initWxMap() {
    if (wxMap || !$('wxMap') || !window.L) return;
    wxMap = L.map('wxMap', { zoomSnap: 0.25, scrollWheelZoom: false }); OSM().addTo(wxMap);
    wxMap.fitBounds(REGIONS.continente);
    document.querySelectorAll('[data-wxvar]').forEach((b) => b.addEventListener('click', () => { wxVar = b.dataset.wxvar; document.querySelectorAll('[data-wxvar]').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawWx(); }));
    document.querySelectorAll('[data-wxreg]').forEach((b) => b.addEventListener('click', () => { wxMap.fitBounds(REGIONS[b.dataset.wxreg]); document.querySelectorAll('[data-wxreg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    drawWx();
  }

  // =============================================================== ATMOSFERA · gráficos da cidade
  function selectCity(i) { const b = document.querySelector(`#atmCities [data-i="${i}"]`); if (b) b.click(); else drawCharts(i); }
  function curCity() { const b = document.querySelector('#atmCities [aria-pressed="true"]'); return b ? +b.dataset.i : 0; }
  function drawCharts(i = curCity()) {
    const box = $('wxCharts'); if (!box || !ATM?.cities?.[i] || !window.CosmosChart) return;
    const c = ATM.cities[i], om = OM?.cities?.find((x) => x.name === c.name), now = Date.now();
    const obs = (c.observation?.series_24h || []).map((p) => [Date.parse(p.t), p.temp]);
    const fc = (om?.hourly || []).map((h) => ({ ...h, ts: Date.parse(h.t) })).filter((h) => h.ts >= now - 3600e3);
    $('wxChartsCity').textContent = c.name;
    box.innerHTML = `<div class="wx-ch"><h3 class="cx-h3">Temperatura · últimas 24 h e próximas 48 h</h3><div id="wxCT"></div></div>
      <div class="wx-ch"><h3 class="cx-h3">Precipitação</h3><div id="wxCP"></div></div>
      <div class="wx-ch"><h3 class="cx-h3">Vento · previsão</h3><div id="wxCW"></div></div>
      <div class="wx-ch"><h3 class="cx-h3">Humidade relativa · previsão</h3><div id="wxCH"></div></div>
      <div class="wx-ch"><h3 class="cx-h3">Próximos 5 dias · IPMA</h3><div id="wxCD"></div></div>
      <p class="sky-note">Observação: estação ${esc(c.observation?.station || '—')} (IPMA, dados não validados). Previsão hora a hora: modelo meteorológico via <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0) para ${esc(c.name)}. A previsão diária e os avisos são os oficiais do IPMA. A pressão atmosférica não está incluída porque estas estações não a publicam de forma regular.</p>`;
    const CC = window.CosmosChart;
    CC.time($('wxCT'), { unit: '°C', minSpan: 6, label: `Temperatura em ${c.name}`, series: [
      { name: 'Observada (IPMA)', kind: 'observacao', color: '#FFB577', points: obs, dots: true },
      { name: 'Prevista (modelo)', kind: 'previsao', color: '#7bb4e3', dash: true, points: fc.slice(0, 48).map((h) => [h.ts, h.temp]) }] });
    CC.time($('wxCP'), { unit: '%', yMin: 0, yMax: 100, rightUnit: 'mm', label: `Precipitação em ${c.name}`, series: [
      { name: 'Probabilidade (modelo)', kind: 'previsao', color: '#9fe3ea', dash: true, unit: '%', points: fc.slice(0, 48).map((h) => [h.ts, h.pop]) }],
      bars: [{ name: 'Medida (IPMA)', kind: 'observacao', color: '#FFB577', unit: 'mm', points: (c.observation?.series_24h || []).map((p) => [Date.parse(p.t), p.precip]) },
        { name: 'Prevista (modelo)', kind: 'previsao', color: '#5b82e8', unit: 'mm', points: fc.slice(0, 48).map((h) => [h.ts, h.precip]) }], barMin: 2 });
    CC.time($('wxCW'), { unit: 'km/h', yMin: 0, label: `Vento em ${c.name}`, series: [
      { name: 'Vento médio', kind: 'previsao', color: '#7bb4e3', points: fc.slice(0, 48).map((h) => [h.ts, h.wind]) },
      { name: 'Rajadas', kind: 'previsao', color: '#e8975e', dash: true, points: fc.slice(0, 48).map((h) => [h.ts, h.gust]) }],
      arrows: { points: fc.slice(0, 48).filter((_, k) => k % 3 === 0).map((h) => [h.ts, h.wdir]) } });
    CC.time($('wxCH'), { unit: '%', yMin: 0, yMax: 100, label: `Humidade em ${c.name}`, series: [{ name: 'Humidade relativa', kind: 'previsao', color: '#9fe3ea', points: fc.slice(0, 48).map((h) => [h.ts, h.rh]) }] });
    const D = (c.daily || []).slice(0, 5); const lo = Math.min(...D.map((d) => d.tmin)), hi = Math.max(...D.map((d) => d.tmax));
    $('wxCD').innerHTML = `<ol class="wx-days">${D.map((d) => `<li><span class="wx-dn">${new Date(d.date + 'T12:00:00Z').toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric' })}</span>
      <span class="wx-range" role="img" aria-label="mínima ${nf(d.tmin)} °C, máxima ${nf(d.tmax)} °C"><i style="left:${((d.tmin - lo) / ((hi - lo) || 1) * 100).toFixed(0)}%;right:${(100 - (d.tmax - lo) / ((hi - lo) || 1) * 100).toFixed(0)}%"></i></span>
      <span class="wx-mm">${nf(d.tmin)}° / ${nf(d.tmax)}°</span><span class="wx-rp" title="probabilidade de precipitação">${nf(d.rain_prob)}%</span><span class="wx-w">${esc(d.weather)}${d.wind_dir ? ` · vento ${esc(d.wind_class || '').toLowerCase()} de ${esc(d.wind_dir)}` : ''}</span></li>`).join('')}</ol>`;
  }

  // =============================================================== OCEANOS · mapa
  let ocMap = null, ocLayer = null, ocVar = 'ondas', ocDay = 0;
  function nearestCoast(lat, lon) { let b = null, bd = 1e9; for (const c of OM?.coast || []) { const d = (c.lat - lat) ** 2 + ((c.lon - lon) * Math.cos(lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; b = c; } } return bd < 0.5 ? b : null; }
  function drawOc() {
    if (!ocMap) return;
    ocLayer?.remove(); ocLayer = L.layerGroup().addTo(ocMap);
    if (ocVar === 'corrente') {
      for (const c of OM?.coast || []) {
        const h = (c.hourly || []).filter((x) => Date.parse(x.t) <= Date.now()).at(-1); if (!h || h.cur == null) continue;
        L.marker([c.model_lat ?? c.lat, c.model_lon ?? c.lon], { icon: L.divIcon({ className: 'wx-icon', html: `<div class="wx-pin" style="--c:#7bb4e3">${arrow(((h.cdir ?? 0) + 180) % 360, '#9fe3ea')}<b>${nf(h.cur / 3.6, 2)} m/s</b><span>${esc(c.name)}</span></div>`, iconSize: null }), title: c.name })
          .on('click', () => ocDetail(c.name, c.lat, c.lon)).addTo(ocLayer);
      }
      $('ocMapNote').innerHTML = 'Corrente à superfície agora, segundo o modelo oceânico (Open-Meteo / Copernicus Marine). A seta aponta para onde a água se desloca. <span class="kbadge kbadge-forecast">Modelo</span>';
      return;
    }
    for (const l of OC?.locations || []) {
      const d = l.days?.[ocDay]; if (!d) continue;
      const v = ocVar === 'ondas' ? d.wave_max_m : d.sst_max_c;
      const col = ocVar === 'ondas' ? waveColor(v) : sstColor(v);
      const lab = ocVar === 'ondas' ? `${nf(d.wave_max_m, 1)} m` : `${nf(d.sst_max_c, 1)}°`;
      L.marker([l.lat, l.lon], { icon: L.divIcon({ className: 'wx-icon', html: `<div class="wx-pin" style="--c:${col}">${ocVar === 'ondas' && DIR[d.wave_dir] != null ? arrow(DIR[d.wave_dir]) : ''}<b>${lab}</b><span>${esc(l.name.replace(/, costa$/i, ''))}</span></div>`, iconSize: null }), title: l.name })
        .on('click', () => ocDetail(l.name, l.lat, l.lon)).addTo(ocLayer);
    }
    $('ocMapNote').innerHTML = `${ocVar === 'ondas' ? 'Altura significativa máxima da ondulação prevista (a seta indica para onde se propaga)' : 'Temperatura máxima da água à superfície prevista'} para ${['hoje', 'amanhã', 'depois de amanhã'][ocDay]}. Previsão oficial do IPMA. <span class="kbadge kbadge-official">Oficial · IPMA</span>`;
  }
  function ocDetail(name, lat, lon) {
    const box = $('ocCharts'); if (!box || !window.CosmosChart) return;
    const c = nearestCoast(lat, lon); const l = (OC?.locations || []).find((x) => x.name === name) || (OC?.locations || []).reduce((a, x) => (!a || Math.hypot(x.lat - lat, x.lon - lon) < Math.hypot(a.lat - lat, a.lon - lon) ? x : a), null);
    $('ocChartsLoc').textContent = name.replace(/, costa$/i, '');
    box.innerHTML = `${l ? `<div class="metric-row">${(l.days || []).slice(0, 3).map((d, i) => `<div class="metric"><span class="metric-k">${['Hoje', 'Amanhã', 'Depois'][i]} · IPMA</span><span class="metric-v">${nf(d.wave_min_m, 1)}–${nf(d.wave_max_m, 1)} m</span><span class="metric-s">período ${nf(d.period_min_s)}–${nf(d.period_max_s)} s · de ${esc(d.wave_dir)} · água ${nf(d.sst_max_c, 1)} °C</span></div>`).join('')}</div>` : ''}
      ${c ? `<div class="wx-ch"><h3 class="cx-h3">Ondas e temperatura da água · 3 dias · modelo</h3><div id="ocWv"></div></div><div class="wx-ch"><h3 class="cx-h3">Nível do mar (maré) e corrente · modelo</h3><div id="ocLv"></div></div>
        <p class="sky-note">Séries do modelo oceânico (Open-Meteo, a partir do Copernicus Marine) no ponto de grelha mais próximo de ${esc(c.name)} (${nf(c.model_lat ?? c.lat, 2)}°, ${nf(c.model_lon ?? c.lon, 2)}°). Servem para ver a evolução; para navegação usa o IPMA e o Instituto Hidrográfico.</p>` : '<p class="muted">Sem série do modelo para este ponto.</p>'}`;
    if (!c) return;
    const H = (c.hourly || []).map((h) => ({ ...h, ts: Date.parse(h.t) }));
    window.CosmosChart.time($('ocWv'), { unit: 'm', yMin: 0, rightUnit: '', label: `Ondas em ${c.name}`, series: [{ name: 'Altura das ondas', kind: 'modelo', color: '#7bb4e3', points: H.map((h) => [h.ts, h.wave]) }] });
    const sst = H.filter((h) => h.sst != null);
    if (sst.length) { const el = document.createElement('div'); $('ocWv').append(el); window.CosmosChart.time(el, { unit: '°C', height: 180, minSpan: 2, label: `Temperatura da água em ${c.name}`, series: [{ name: 'Temperatura da água', kind: 'modelo', color: '#FFB577', points: sst.map((h) => [h.ts, h.sst]) }] }); }
    window.CosmosChart.time($('ocLv'), { unit: 'm', label: `Nível do mar em ${c.name}`, series: [{ name: 'Nível do mar', kind: 'modelo', color: '#9fe3ea', points: H.map((h) => [h.ts, h.level]) }, { name: 'Corrente (m/s)', kind: 'modelo', color: '#e8975e', dash: true, unit: 'm/s', points: H.map((h) => [h.ts, h.cur != null ? +(h.cur / 3.6).toFixed(2) : null]) }],
      arrows: { points: H.filter((_, k) => k % 4 === 0 && _.cdir != null).map((h) => [h.ts, (h.cdir + 180) % 360]) } });
  }
  function initOcMap() {
    if (ocMap || !$('ocMap') || !window.L) return;
    ocMap = L.map('ocMap', { zoomSnap: 0.25, scrollWheelZoom: false }); OSM().addTo(ocMap);
    ocMap.fitBounds([[32.4, -17.6], [42.3, -6.0]]);
    document.querySelectorAll('[data-ocvar]').forEach((b) => b.addEventListener('click', () => { ocVar = b.dataset.ocvar; document.querySelectorAll('[data-ocvar]').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawOc(); }));
    document.querySelectorAll('[data-ocday]').forEach((b) => b.addEventListener('click', () => { ocDay = +b.dataset.ocday; document.querySelectorAll('[data-ocday]').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawOc(); }));
    document.querySelectorAll('[data-ocreg]').forEach((b) => b.addEventListener('click', () => ocMap.fitBounds(REGIONS[b.dataset.ocreg] || [[32.4, -17.6], [42.3, -6.0]])));
    drawOc();
    const lis = (OC?.locations || []).find((l) => /^Lisboa/.test(l.name)); if (lis) ocDetail(lis.name, lis.lat, lis.lon);
  }

  // =============================================================== diagramas educativos
  const EDU = {
    ciclo: { t: 'Ciclo da água', a: 'aprender-nuvens', svg: `<svg viewBox="0 0 600 300" class="edu-svg" role="img" aria-label="Diagrama: a água evapora do oceano, condensa em nuvens, cai como precipitação nas montanhas e regressa ao mar pelos rios e pelo subsolo.">
      <defs><marker id="eduA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#FFB577"/></marker></defs>
      <rect x="0" y="230" width="600" height="70" fill="#123a5e"/><path d="M0 230 L330 230 L380 150 L430 110 L480 160 L530 130 L600 170 L600 300 L0 300Z" fill="#203226"/><path d="M0 232 Q80 226 160 232 T330 232" stroke="#5b9be0" fill="none"/>
      <circle cx="70" cy="50" r="24" fill="#ffd27a"/>
      <g class="edu-cloud"><ellipse cx="250" cy="70" rx="60" ry="22" fill="#c9d4e3"/><ellipse cx="290" cy="58" rx="40" ry="20" fill="#dbe3ee"/></g>
      <g class="edu-cloud b"><ellipse cx="450" cy="60" rx="55" ry="22" fill="#9fa9b8"/><ellipse cx="480" cy="50" rx="35" ry="18" fill="#b4bdca"/></g>
      <path class="edu-flow" d="M150 225 C150 170 190 120 220 95" marker-end="url(#eduA)"/><text x="105" y="185">evaporação</text>
      <path class="edu-flow" d="M320 70 C360 60 380 60 400 62" marker-end="url(#eduA)"/><text x="315" y="45">vento transporta o vapor</text>
      <g class="edu-rain">${[430, 445, 460, 475, 490].map((x) => `<line x1="${x}" y1="85" x2="${x - 6}" y2="110"/>`).join('')}</g><text x="500" y="105">precipitação</text>
      <path class="edu-flow" d="M470 160 C420 200 380 220 340 228" marker-end="url(#eduA)"/><text x="385" y="205">escoamento (rios)</text>
      <path class="edu-flow dim" d="M500 200 C450 260 380 265 320 255" marker-end="url(#eduA)"/><text x="410" y="282">infiltração e águas subterrâneas</text>
      <text x="230" y="118">condensação</text></svg>` },
    pressao: { t: 'Altas e baixas pressões', a: 'aprender-pressao', svg: `<svg viewBox="0 0 600 300" class="edu-svg" role="img" aria-label="Diagrama: no hemisfério norte o vento roda no sentido dos ponteiros do relógio à volta de um anticiclone, onde o ar desce, e no sentido contrário à volta de uma depressão, onde o ar sobe.">
      <defs><marker id="eduB" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#7bb4e3"/></marker></defs>
      ${[1, 2, 3].map((k) => `<ellipse cx="160" cy="150" rx="${k * 42}" ry="${k * 32}" class="edu-iso"/><ellipse cx="440" cy="150" rx="${k * 42}" ry="${k * 32}" class="edu-iso"/>`).join('')}
      <g class="edu-spin cw"><path d="M160 64 A110 86 0 0 1 270 150" class="edu-wind" marker-end="url(#eduB)"/><path d="M160 236 A110 86 0 0 1 50 150" class="edu-wind" marker-end="url(#eduB)"/></g>
      <g class="edu-spin ccw"><path d="M440 64 A110 86 0 0 0 330 150" class="edu-wind" marker-end="url(#eduB)"/><path d="M440 236 A110 86 0 0 0 550 150" class="edu-wind" marker-end="url(#eduB)"/></g>
      <text x="160" y="158" class="edu-big" text-anchor="middle" fill="#FFB577">A</text><text x="440" y="158" class="edu-big" text-anchor="middle" fill="#7bb4e3">B</text>
      <text x="160" y="280" text-anchor="middle">Anticiclone: o ar desce, céu limpo</text><text x="440" y="280" text-anchor="middle">Depressão: o ar sobe, nuvens e chuva</text>
      <text x="300" y="24" text-anchor="middle">Hemisfério norte, visto de cima · linhas: isóbaras</text></svg>` },
    frentes: { t: 'Frentes fria e quente', a: 'aprender-pressao', svg: `<svg viewBox="0 0 600 300" class="edu-svg" role="img" aria-label="Diagrama em corte: numa frente fria o ar frio entra por baixo do quente e obriga-o a subir depressa, formando nuvens altas e aguaceiros; numa frente quente o ar quente sobe devagar sobre o frio, com nuvens extensas e chuva fraca.">
      <rect x="0" y="260" width="600" height="40" fill="#203226"/>
      <path d="M40 260 L40 160 Q120 150 200 260Z" fill="rgba(91,130,232,.55)"/><text x="60" y="245">ar frio</text>
      <path d="M200 260 Q130 170 60 120" class="edu-flow"/><ellipse cx="150" cy="70" rx="40" ry="40" fill="#9fa9b8"/><ellipse cx="185" cy="80" rx="30" ry="28" fill="#b4bdca"/>
      <g class="edu-rain">${[135, 150, 165, 180].map((x) => `<line x1="${x}" y1="112" x2="${x - 6}" y2="150"/>`).join('')}</g>
      <text x="215" y="235" fill="#FFB577">ar quente</text><text x="40" y="24">Frente fria: aguaceiros fortes, trovoada</text>
      <path d="M560 260 L560 230 Q460 200 330 260Z" fill="rgba(91,130,232,.55)"/><text x="480" y="252">ar frio</text>
      <path d="M330 255 Q440 200 580 150" class="edu-flow"/><ellipse cx="470" cy="160" rx="110" ry="18" fill="#c9d4e3"/>
      <g class="edu-rain">${[420, 440, 460, 480, 500].map((x) => `<line x1="${x}" y1="180" x2="${x - 4}" y2="210"/>`).join('')}</g>
      <text x="330" y="24">Frente quente: chuva contínua e fraca</text><text x="350" y="130" fill="#FFB577">ar quente sobe devagar</text></svg>` },
    termohalina: { t: 'Circulação termohalina', a: 'aprender-correntes', svg: `<svg viewBox="0 0 600 300" class="edu-svg" role="img" aria-label="Diagrama esquemático: a água quente da superfície viaja para o Atlântico Norte, arrefece, fica mais salgada e densa, afunda e regressa pelo fundo para sul, subindo noutros oceanos.">
      <defs><marker id="eduC" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>
      <rect x="20" y="40" width="560" height="220" rx="6" fill="#0d2238"/><text x="30" y="30">Corte norte–sul do Atlântico (esquema)</text>
      <text x="40" y="60">Sul</text><text x="520" y="60">Norte</text>
      <path d="M60 90 L520 90" class="edu-warm" marker-end="url(#eduC)"/><text x="200" y="80" fill="#FFB577">água quente à superfície (Corrente do Golfo)</text>
      <path d="M540 100 L540 220" class="edu-cold" marker-end="url(#eduC)"/><text x="400" y="160" fill="#9fe3ea">arrefece, mais salgada:</text><text x="400" y="176" fill="#9fe3ea">fica mais densa e afunda</text>
      <path d="M530 235 L70 235" class="edu-cold" marker-end="url(#eduC)"/><text x="190" y="252" fill="#9fe3ea">água fria e profunda regressa para sul</text>
      <path d="M50 225 L50 100" class="edu-warm dim" marker-end="url(#eduC)"/><text x="62" y="170">sobe noutros oceanos</text></svg>` },
    enso: { t: 'El Niño e La Niña', a: 'aprender-enso', svg: `<svg viewBox="0 0 600 300" class="edu-svg" role="img" aria-label="Diagrama do Pacífico equatorial: em condições normais os ventos alísios empurram a água quente para oeste e a água fria sobe junto à América do Sul; em El Niño os alísios enfraquecem e a água quente espalha-se para leste.">
      <text x="20" y="22" class="edu-tab-t">Pacífico equatorial, visto em corte (esquema)</text>
      <g class="edu-enso" data-s="normal"><text x="20" y="48" fill="#FFB577">Normal / La Niña</text>
        <path d="M40 70 L560 70 L560 92 Q300 105 40 150Z" fill="rgba(240,180,103,.45)"/><path d="M560 92 Q520 110 470 140" class="edu-cold"/>
        <path d="M520 62 L120 62" class="edu-flow"/><text x="250" y="58">← ventos alísios fortes (de leste para oeste)</text><text x="60" y="110">água quente acumula-se a oeste</text><text x="400" y="132" fill="#9fe3ea">água fria sobe (afloramento)</text></g>
      <g class="edu-enso" data-s="nino" transform="translate(0 130)"><text x="20" y="38" fill="#e8975e">El Niño</text>
        <path d="M40 60 L560 60 L560 110 Q300 115 40 120Z" fill="rgba(238,138,78,.55)"/>
        <path d="M480 52 L300 52" class="edu-flow dim"/><text x="320" y="48">← alísios fracos</text><text x="150" y="95">água quente espalha-se para leste</text></g>
      <text x="40" y="290">Austrália / Indonésia</text><text x="440" y="290">América do Sul</text></svg>` },
  };
  function edu(boxId, keys) {
    const box = $(boxId); if (!box || box.dataset.on) return; box.dataset.on = '1';
    box.innerHTML = `<div class="plan-row edu-tabs" role="tablist" aria-label="Diagramas">${keys.map((k, i) => `<button type="button" class="sky-city" role="tab" aria-selected="${!i}" data-edu="${k}">${esc(EDU[k].t)}</button>`).join('')}</div><div class="edu-stage"></div>`;
    const show = (k) => { box.querySelector('.edu-stage').innerHTML = `${EDU[k].svg}<p class="sky-note"><span class="kbadge">Diagrama educativo</span> Esquema simplificado para explicar o fenómeno: não representa dados nem a situação atual. <a href="#${EDU[k].a}" class="edu-more" data-open="${EDU[k].a}">Ler a explicação →</a></p>`; box.querySelectorAll('[data-edu]').forEach((b) => b.setAttribute('aria-selected', b.dataset.edu === k)); };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-edu]'); if (b) show(b.dataset.edu);
      const a = e.target.closest('[data-open]'); if (a) { e.preventDefault(); const d = $(a.dataset.open); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }
    });
    show(keys[0]);
  }

  // =============================================================== arranque
  async function initAtm() {
    await load(); if (!ATM?.cities?.length) { if ($('wxMap')) $('wxMap').innerHTML = '<div class="home-empty">Dados do IPMA indisponíveis de momento.</div>'; return; }
    const ch = $('wxCharts');
    if ('IntersectionObserver' in window && ch) { const ph = ch.querySelector(':scope > .home-empty'); if (ph) ph.textContent = 'Os gráficos são desenhados quando esta parte da página fica visível.'; const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); drawCharts(); } }, { rootMargin: '600px 0px' }); io.observe(ch); } else drawCharts();
    try { await leaflet(); initWxMap(); setTimeout(() => wxMap?.invalidateSize(), 50); } catch { $('wxMap').innerHTML = '<div class="home-empty">Não foi possível carregar o mapa.</div>'; }
    if (!initAtm.wired) { initAtm.wired = true; $('atmCities')?.addEventListener('click', () => setTimeout(() => drawCharts(), 0)); window.addEventListener('cosmos:data', () => setTimeout(() => drawCharts(), 0)); }
    edu('eduAtm', ['ciclo', 'pressao', 'frentes']);
  }
  async function initOc() {
    await load(); if (!OC?.locations?.length) { if ($('ocMap')) $('ocMap').innerHTML = '<div class="home-empty">Dados do mar indisponíveis de momento.</div>'; return; }
    try { await leaflet(); initOcMap(); setTimeout(() => ocMap?.invalidateSize(), 50); } catch { $('ocMap').innerHTML = '<div class="home-empty">Não foi possível carregar o mapa.</div>'; }
    edu('eduOc', ['termohalina', 'enso']);
  }
  const route = () => location.hash.slice(1).split('/')[0];
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'atmosfera') initAtm(); if (e.detail === 'oceanos') initOc(); });
  const start = () => { if (route() === 'atmosfera') initAtm(); if (route() === 'oceanos') initOc(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  window.__COSMOS_WX = { get wxMap() { return wxMap; }, get ocMap() { return ocMap; }, drawCharts, ocDetail };
})();
