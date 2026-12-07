// COSMOS · Atmosfera, Oceanos, Planeta Terra (Planeta Agora) e Academia.
// Dados: data/atmosfera.json e data/oceanos.json (IPMA), data/gibs.json (NASA GIBS),
// space-weather.json (NOAA) e cálculo das fases da Lua (Astronomy Engine).
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (n, d = 0) => n == null || Number.isNaN(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const TZ = { 'Funchal': 'Atlantic/Madeira', 'Ponta Delgada': 'Atlantic/Azores', 'Angra do Heroísmo': 'Atlantic/Azores', 'Horta': 'Atlantic/Azores' };
  const tzOf = name => TZ[name] || 'Europe/Lisbon';
  const hm = (iso, tz = 'Europe/Lisbon') => iso ? new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '—';
  const dm = (iso, tz = 'Europe/Lisbon', opt = { weekday: 'short', day: 'numeric', month: 'short' }) => iso ? new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso).toLocaleDateString('pt-PT', { ...opt, timeZone: tz }) : '—';
  const ago = iso => { if (!iso) return 'sem data'; const s = (Date.now() - new Date(iso)) / 1000; return s < 3600 ? `há ${Math.max(1, Math.round(s / 60))} min` : s < 172800 ? `há ${Math.round(s / 3600)} h` : `há ${Math.round(s / 86400)} dias`; };
  const KIND = { observacao: 'Observação por satélite', estimativa: 'Estimativa por satélite', analise: 'Análise (satélites + boias)', referencia: 'Referência cartográfica' };
  const cache = {};
  async function get(name) {
    if (name in cache) return cache[name];
    try { const r = await fetch(`data/${name}`, { cache: 'no-cache' }); cache[name] = r.ok ? await r.json() : null; } catch { cache[name] = null; }
    return cache[name];
  }
  const PENDING = 'Os dados do IPMA ficam disponíveis depois da próxima atualização automática (a cada 3 horas). Entretanto, consulta diretamente o <a href="https://www.ipma.pt/" target="_blank" rel="noopener">IPMA</a>.';

  // ================================================================ ATMOSFERA
  const LVL = { yellow: 'Amarelo', orange: 'Laranja', red: 'Vermelho' };
  function warningsHtml(atm, limit = 50) {
    const w = atm?.warnings || [];
    if (!atm?.parts?.warnings) return `<div class="warn-none">Avisos meteorológicos indisponíveis neste momento. Confirma no <a href="https://www.ipma.pt/pt/otempo/prev-sam/" target="_blank" rel="noopener" style="color:var(--corona)">IPMA</a>.</div>`;
    if (!w.length) return `<div class="warn-none">Sem avisos meteorológicos em vigor (dados do IPMA ${ago(atm._meta?.fetched_at)}).</div>`;
    return w.slice(0, limit).map(a => `<div class="warn ${esc(a.level)}" role="note"><div>
      <h3>Aviso ${esc(LVL[a.level] || a.level)} · ${esc(a.type)} · ${esc(a.area)}</h3>
      <p>${dm(a.start, 'Europe/Lisbon', { day: 'numeric', month: 'short' })} ${hm(a.start)} – ${dm(a.end, 'Europe/Lisbon', { day: 'numeric', month: 'short' })} ${hm(a.end)} (hora de Portugal continental)${a.text ? ` · ${esc(a.text)}` : ''}</p></div></div>`).join('') +
      (w.length > limit ? `<p class="sky-note">E mais ${w.length - limit} avisos. <a href="#atmosfera" data-route="atmosfera" style="color:var(--corona)">Ver todos →</a></p>` : '');
  }
  function spark(series) {
    const pts = (series || []).filter(x => x.temp != null);
    if (pts.length < 3) return '';
    const t = pts.map(x => x.temp), lo = Math.min(...t), hi = Math.max(...t), W = 300, H = 56;
    const xy = pts.map((p, i) => `${(i / (pts.length - 1) * W).toFixed(1)},${(H - 6 - (p.temp - lo) / ((hi - lo) || 1) * (H - 12)).toFixed(1)}`).join(' ');
    return `<svg class="atm-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Temperatura nas últimas ${pts.length} horas: mínima ${nf(lo, 1)} °C, máxima ${nf(hi, 1)} °C">
      <polyline points="${xy}" fill="none" stroke="var(--corona)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
      <p class="sky-note">Últimas ${pts.length} h: entre ${nf(lo, 1)} e ${nf(hi, 1)} °C.</p>`;
  }
  function cityHtml(c, atm) {
    const tz = tzOf(c.name), o = c.observation;
    const age = o ? (Date.now() - new Date(o.time)) / 3600e3 : null;
    let obsHtml;
    if (!o) obsHtml = '<p class="muted">Sem observação recente de uma estação próxima.</p>';
    else {
      const stale = age > 3;
      obsHtml = `<span class="kbadge kbadge-periodic">Observação</span>
        <div class="atm-temp" style="margin-top:10px">${nf(o.temperature_c, 1)}<span style="font-size:1.4rem"> °C</span></div>
        <p class="muted" style="margin-top:6px">Estação ${esc(o.station)} (a ${o.distance_km} km) · observado às ${hm(o.time, tz)} <span class="${stale ? 'stale' : ''}">(${ago(o.time)}${stale ? '; pode não refletir o tempo atual' : ''})</span></p>
        <dl class="atm-now">
          <div><dt>Humidade</dt><dd>${nf(o.humidity_pct)}<small>%</small></dd></div>
          <div><dt>Pressão</dt><dd>${nf(o.pressure_hpa, 1)}<small>hPa</small></dd></div>
          <div><dt>Vento</dt><dd>${nf(o.wind_kmh)}<small>km/h</small> ${esc(o.wind_dir || '')}</dd></div>
          <div><dt>Precipitação (1 h)</dt><dd>${nf(o.precip_mm, 1)}<small>mm</small></dd></div>
        </dl>${spark(o.series_24h)}`;
    }
    const uv = (c.uv || []).find(u => u.index != null);
    const days = c.daily || [];
    return `<div class="atm-grid">
      <div><span class="home-kicker">${esc(c.name)} · agora</span>${obsHtml}
        ${uv ? `<p class="sky-note" style="margin-top:14px">Índice UV previsto para ${dm(uv.date, tz)}: <strong>${nf(uv.index, 1)}</strong>${uv.period ? ` (${esc(uv.period)})` : ''} · <span class="kbadge kbadge-forecast">Previsão</span></p>` : ''}
      </div>
      <div><span class="home-kicker">Previsão para 5 dias</span> <span class="kbadge kbadge-forecast">Previsão</span>
        ${days.length ? `<div class="table-scroll"><table class="data-table" style="margin-top:12px"><thead><tr><th>Dia</th><th>Tempo</th><th>Mín / máx</th><th>Chuva</th><th>Vento</th></tr></thead><tbody>
          ${days.map(d => `<tr><td>${dm(d.date, tz)}</td><td>${esc(d.weather || '—')}</td><td class="num">${nf(d.tmin)}° / ${nf(d.tmax)}°</td><td class="num">${d.rain_prob != null ? nf(d.rain_prob) + '%' : '—'}</td><td>${esc(d.wind_class || '')} ${esc(d.wind_dir || '')}</td></tr>`).join('')}
        </tbody></table></div><p class="sky-note">Previsão do IPMA atualizada ${c.forecast_updated ? ago(c.forecast_updated) : '—'}. Temperaturas em °C; "chuva" é a probabilidade de precipitação.</p>` : '<p class="muted">Previsão indisponível para esta cidade.</p>'}
      </div></div>`;
  }
  async function renderAtmosfera() {
    const atm = await get('atmosfera.json');
    $('atmWarnings').innerHTML = atm ? warningsHtml(atm) : '';
    if (!atm?.cities?.length) { $('atmCity').innerHTML = `<div class="home-empty">${PENDING}</div>`; $('atmCities').innerHTML = ''; return; }
    let idx = 0;
    try { const s = localStorage.getItem('cosmos-atm-city'); const k = atm.cities.findIndex(c => c.name === s); if (k >= 0) idx = k; } catch { /* ignora */ }
    const bar = $('atmCities');
    bar.innerHTML = atm.cities.map((c, i) => `<button type="button" class="sky-city" data-i="${i}" aria-pressed="${i === idx}">${esc(c.name)}</button>`).join('');
    bar.onclick = e => {
      const b = e.target.closest('.sky-city'); if (!b) return;
      bar.querySelectorAll('.sky-city').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      const c = atm.cities[+b.dataset.i];
      try { localStorage.setItem('cosmos-atm-city', c.name); } catch { /* ignora */ }
      $('atmCity').innerHTML = cityHtml(c, atm);
    };
    $('atmCity').innerHTML = cityHtml(atm.cities[idx], atm);
    $('atmSrc').innerHTML = `Fonte: <a href="https://api.ipma.pt/" target="_blank" rel="noopener">IPMA · dados abertos</a> · recolhido ${ago(atm._meta?.fetched_at)}. Observações de estações automáticas (dados não validados); previsões e avisos oficiais. Horas na hora local de cada região.`;
  }

  // ================================================================ OCEANOS
  function tidesHtml() {
    const A = window.Astronomy;
    if (!A) return '';
    const ev = []; let t = new Date(Date.now() - 2 * 86400e3);
    for (let i = 0; i < 6; i++) { const q = A.SearchMoonQuarter(t); ev.push(q); t = new Date(q.time.date.getTime() + 3600e3); }
    const names = ['Lua nova', 'Quarto crescente', 'Lua cheia', 'Quarto minguante'];
    return ev.filter(q => q.time.date > new Date(Date.now() - 86400e3)).slice(0, 4).map(q => {
      const spring = q.quarter === 0 || q.quarter === 2;
      return `<div class="hcard"><span class="kbadge kbadge-calc" style="align-self:flex-start">Cálculo</span><span class="when">${dm(q.time.date.toISOString())} · ${names[q.quarter]}</span>
        <h3>${spring ? 'Marés vivas' : 'Marés mortas'}</h3><p class="muted">${spring ? 'Maior amplitude de maré, em regra um a dois dias depois desta data.' : 'Menor amplitude de maré, por volta desta data.'}</p></div>`;
    }).join('') + `<div class="hcard"><span class="when">Alturas e horas das marés</span><p class="muted">As tabelas de marés oficiais para os portos portugueses são publicadas pelo <a href="https://www.hidrografico.pt/" target="_blank" rel="noopener" style="color:var(--corona)">Instituto Hidrográfico</a>, sem uma API aberta que o COSMOS possa usar. Aqui só se indicam as fases, calculadas a partir da posição da Lua.</p></div>`;
  }
  async function renderOceanos() {
    const oc = await get('oceanos.json');
    $('ocTides').innerHTML = tidesHtml();
    if (!oc?.locations?.length) { $('ocTable').innerHTML = `<div class="home-empty">${PENDING}</div>`; $('ocDays').innerHTML = ''; return; }
    const dates = [...new Set(oc.locations.flatMap(l => l.days.map(d => d.date)))].sort();
    const bar = $('ocDays');
    const label = (d, i) => i === 0 ? `Hoje · ${dm(d)}` : i === 1 ? `Amanhã · ${dm(d)}` : dm(d);
    bar.innerHTML = dates.map((d, i) => `<button type="button" class="sky-city" data-d="${d}" aria-pressed="${i === 0}">${label(d, i)}</button>`).join('');
    const show = date => {
      $('ocTable').innerHTML = `<div class="table-scroll"><table class="data-table"><thead><tr><th>Local</th><th>Ondulação</th><th>Período</th><th>Direção</th><th>Mar total</th><th>Temperatura da água</th></tr></thead><tbody>
        ${oc.locations.map(l => { const d = l.days.find(x => x.date === date); return d ? `<tr><td>${esc(l.name)}</td>
          <td class="num">${nf(d.wave_min_m, 1)}–${nf(d.wave_max_m, 1)} m</td><td class="num">${nf(d.period_min_s)}–${nf(d.period_max_s)} s</td>
          <td class="num">${esc(d.wave_dir || '—')}</td><td class="num">${d.total_sea_max_m != null ? `${nf(d.total_sea_min_m, 1)}–${nf(d.total_sea_max_m, 1)} m` : '—'}</td>
          <td class="num">${nf(d.sst_min_c, 1)}–${nf(d.sst_max_c, 1)} °C</td></tr>` : ''; }).join('')}
      </tbody></table></div>
      <p class="sky-note"><span class="kbadge kbadge-forecast">Previsão</span> Ondulação: altura significativa (média do terço mais alto das ondas). Mar total: ondulação somada ao mar de vento. Direção: de onde vem a ondulação.</p>`;
    };
    bar.onclick = e => { const b = e.target.closest('.sky-city'); if (!b) return; bar.querySelectorAll('.sky-city').forEach(x => x.setAttribute('aria-pressed', String(x === b))); show(b.dataset.d); };
    show(dates[0]);
    $('ocSrc').innerHTML = `Fonte: <a href="https://www.ipma.pt/pt/maritima/" target="_blank" rel="noopener">IPMA · previsão do estado do mar</a> · recolhido ${ago(oc._meta?.fetched_at)}${oc.updated ? `; previsão emitida ${ago(oc.updated)}` : ''}. Para navegação, segue sempre os avisos oficiais.`;
  }

  // ================================================================ PLANETA AGORA
  let map, baseL, overL, refL = {}, gibs, state = {};
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    return new Promise((ok, fail) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet-1.9.4/leaflet.css'; document.head.appendChild(css);
      const js = document.createElement('script'); js.src = 'vendor/leaflet-1.9.4/leaflet.js'; js.onload = ok; js.onerror = fail; document.head.appendChild(js);
    });
  }
  const iso = d => d.toISOString().slice(0, 10);
  function tile(layer, date) {
    const d = layer.default_date && date > layer.default_date ? layer.default_date : date;
    return L.tileLayer(layer.url.replace('{time}', d), {
      maxNativeZoom: layer.max_zoom ?? 8, maxZoom: 10, tileSize: 256, noWrap: false, bounds: [[-85.0511, -180], [85.0511, 180]],
      attribution: '<a href="https://www.earthdata.nasa.gov/" target="_blank" rel="noopener">NASA GIBS</a>' + (layer.group === 'ref' ? ' · © OpenStreetMap' : ''),
      opacity: layer.group === 'overlay' ? 0.85 : 1,
    });
  }
  function infoHtml() {
    const b = gibs.layers.find(l => l.id === state.base), o = gibs.layers.find(l => l.id === state.overlay);
    const one = (l, label) => l ? `<div><strong>${label}: ${esc(l.title)}</strong><br>${esc(KIND[l.kind] || '')}. ${esc(l.what)}<br>Data mostrada: ${esc(l.default_date && state.date > l.default_date ? l.default_date : state.date)}${l.legend ? `<br><img src="${esc(l.legend)}" alt="Legenda de ${esc(l.title)}" loading="lazy">` : ''}</div>` : '';
    return one(b, 'Fundo') + one(o, 'Dados') + '<div>Clica no mapa para ver as coordenadas e, em Portugal, o tempo na cidade mais próxima.</div>';
  }
  function apply() {
    if (baseL) map.removeLayer(baseL);
    if (overL) { map.removeLayer(overL); overL = null; }
    const b = gibs.layers.find(l => l.id === state.base); baseL = tile(b, state.date).addTo(map);
    const o = gibs.layers.find(l => l.id === state.overlay); if (o) overL = tile(o, state.date).addTo(map);
    for (const [id, lay] of Object.entries(refL)) { lay.remove(); delete refL[id]; }
    for (const id of state.refs) { const r = gibs.layers.find(l => l.id === id); if (r) refL[id] = tile(r, state.date).addTo(map); }
    $('pnInfo').innerHTML = infoHtml();
  }
  async function renderPlaneta() {
    gibs = await get('gibs.json');
    const wrap = document.querySelector('.pn-map-wrap');
    if (!gibs?.layers?.length) {
      document.querySelector('.pn-controls').hidden = true;
      document.querySelector('.planet-now').style.gridTemplateColumns = '1fr';
      wrap.innerHTML = '<div class="pn-msg">As camadas de satélite ficam disponíveis depois da próxima atualização diária dos dados.<br>Entretanto, podes explorá-las no <a href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noopener" style="color:var(--corona)">NASA Worldview</a>.</div>';
      return;
    }
    try { await loadLeaflet(); } catch { wrap.innerHTML = '<div class="pn-msg">Não foi possível carregar o mapa. Recarrega a página.</div>'; return; }
    if (map) { map.invalidateSize(); return; }
    const bases = gibs.layers.filter(l => l.group === 'base'), overs = gibs.layers.filter(l => l.group === 'overlay'), refs = gibs.layers.filter(l => l.group === 'ref');
    const latest = bases[0].default_date || iso(new Date(Date.now() - 86400e3));
    state = { base: bases[0].id, overlay: '', refs: refs.filter(r => r.id.startsWith('Coastlines')).map(r => r.id), date: latest };
    const radio = (name, l, checked) => `<label><input type="radio" name="${name}" value="${esc(l.id)}" ${checked ? 'checked' : ''}><span>${esc(l.title)}</span></label>`;
    $('pnBase').innerHTML = bases.map((l, i) => radio('pnb', l, i === 0)).join('');
    $('pnOverlay').innerHTML = `<label><input type="radio" name="pno" value="" checked><span>Nenhuma</span></label>` + overs.map(l => radio('pno', l, false)).join('');
    $('pnRef').innerHTML = refs.map(l => `<label><input type="checkbox" value="${esc(l.id)}" ${state.refs.includes(l.id) ? 'checked' : ''}><span>${esc(l.title)}</span></label>`).join('') || '<span class="muted">—</span>';
    const di = $('pnDate'); di.max = latest; di.min = '2015-11-24'; di.value = latest;
    map = L.map('pnMap', { center: [39.6, -8.0], zoom: 4, minZoom: 2, worldCopyJump: true });
    map.on('click', async e => {
      const { lat, lng } = e.latlng;
      let extra = '';
      const atm = await get('atmosfera.json');
      if (atm?.cities?.length && lat > 30 && lat < 43 && lng > -32 && lng < -6) {
        const c = atm.cities.slice().sort((a, b) => Math.hypot(a.lat - lat, a.lon - lng) - Math.hypot(b.lat - lat, b.lon - lng))[0];
        const o = c.observation, d = c.daily?.[0];
        extra = `<br><strong>${esc(c.name)}</strong> (IPMA): ${o ? `${nf(o.temperature_c, 1)} °C às ${hm(o.time, tzOf(c.name))}` : 'sem observação'}${d ? ` · hoje ${esc(d.weather || '')}, ${nf(d.tmin)}–${nf(d.tmax)} °C` : ''}<br><a href="#atmosfera" data-route="atmosfera">Ver Atmosfera →</a>`;
      }
      L.popup().setLatLng(e.latlng).setContent(`${nf(Math.abs(lat), 2)}° ${lat >= 0 ? 'N' : 'S'}, ${nf(Math.abs(lng), 2)}° ${lng >= 0 ? 'E' : 'O'}${extra}`).openOn(map);
    });
    $('pnBase').onchange = e => { state.base = e.target.value; apply(); };
    $('pnOverlay').onchange = e => { state.overlay = e.target.value; apply(); };
    $('pnRef').onchange = () => { state.refs = [...$('pnRef').querySelectorAll('input:checked')].map(x => x.value); apply(); };
    di.onchange = () => { if (di.value) { state.date = di.value > latest ? latest : di.value; apply(); } };
    $('pnPrevYear').onclick = () => { const d = new Date(state.date + 'T12:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() - 1); state.date = iso(d); di.value = state.date; apply(); };
    $('pnLatest').onclick = () => { state.date = latest; di.value = latest; apply(); };
    apply();
    $('pnSrc').innerHTML = `Imagens e camadas: <a href="https://www.earthdata.nasa.gov/" target="_blank" rel="noopener">NASA Global Imagery Browse Services (GIBS)</a>, lista de camadas atualizada ${ago(gibs._meta?.fetched_at)}. As imagens diárias têm lacunas entre passagens do satélite e zonas sem dados por causa das nuvens.`;
  }
  async function renderTerraLinks() {
    const sw = await get('space-weather.json');
    const kp = sw?.kp?.at?.(-1);
    if ($('terraKp')) $('terraKp').innerHTML = kp ? `Agora (NOAA, ${ago(kp.time)}): <strong>Kp ${nf(kp.kp, 1)}</strong>${kp.kp >= 5 ? ', tempestade geomagnética em curso.' : ', sem tempestade.'} <a href="#controlo" data-route="controlo" style="color:var(--corona)">Centro de Controlo →</a>` : '';
    const A = window.Astronomy;
    if ($('terraTides') && A) {
      let q = A.SearchMoonQuarter(new Date());
      while (q.quarter % 2 !== 0) q = A.NextMoonQuarter(q);
      $('terraTides').innerHTML = `Próxima ${q.quarter === 0 ? 'Lua nova' : 'Lua cheia'}: <strong>${dm(q.time.date.toISOString(), 'Europe/Lisbon', { day: 'numeric', month: 'long' })}</strong>; marés vivas esperadas nos dias seguintes (cálculo). <a href="#oceanos" data-route="oceanos" style="color:var(--corona)">Oceanos →</a>`;
    }
  }

  // ================================================================ PÁGINA INICIAL: Portugal agora
  async function renderHomePT() {
    const el = $('homePT'); if (!el) return;
    const [atm, oc] = await Promise.all([get('atmosfera.json'), get('oceanos.json')]);
    if (!atm && !oc) { el.innerHTML = `<div class="hcard"><p class="muted">${PENDING}</p></div>`; return; }
    const cards = [];
    if (atm) {
      const n = atm.warnings?.length || 0, top = atm.warnings?.[0];
      cards.push(`<div class="hcard"><span class="kbadge kbadge-periodic" style="align-self:flex-start">Oficial · IPMA</span><span class="when">Avisos meteorológicos</span>
        <div class="big">${atm.parts?.warnings ? n : '—'}</div><p class="muted">${!atm.parts?.warnings ? 'Indisponíveis neste momento.' : n ? `Em vigor. O mais grave: ${esc(LVL[top.level] || top.level)}, ${esc(top.type)} (${esc(top.area)}).` : 'Nenhum aviso em vigor.'}</p></div>`);
      const cs = ['Lisboa', 'Porto', 'Faro'].map(n => atm.cities?.find(c => c.name === n)).filter(Boolean);
      cards.push(`<div class="hcard"><span class="kbadge kbadge-periodic" style="align-self:flex-start">Observação</span><span class="when">Temperatura agora</span>
        ${cs.map(c => `<p><strong>${esc(c.name)}</strong> ${c.observation ? `${nf(c.observation.temperature_c, 1)} °C <span class="muted">às ${hm(c.observation.time)}</span>` : '<span class="muted">sem dado</span>'}</p>`).join('')}
        <p class="muted">Estações automáticas do IPMA.</p></div>`);
    }
    if (oc?.locations?.length) {
      const l = oc.locations.find(x => x.name === 'Lisboa') || oc.locations[0], d = l.days[0];
      cards.push(`<div class="hcard"><span class="kbadge kbadge-forecast" style="align-self:flex-start">Previsão</span><span class="when">Mar hoje · ${esc(l.name)}</span>
        <div class="big">${nf(d.wave_min_m, 1)}–${nf(d.wave_max_m, 1)} m</div><p class="muted">Ondulação de ${esc(d.wave_dir || '—')}, período ${nf(d.period_min_s)}–${nf(d.period_max_s)} s, água a ${nf(d.sst_min_c, 1)}–${nf(d.sst_max_c, 1)} °C.</p></div>`);
    }
    el.innerHTML = cards.join('');
  }

  // ================================================================ ACADEMIA: abrir a explicação certa
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-anchor]'); if (!a) return;
    const id = a.dataset.anchor;
    setTimeout(() => { const d = document.getElementById(id); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('summary')?.focus({ preventScroll: true }); } }, 120);
  });

  // ================================================================ ROTAS
  const done = {};
  const onRoute = r => {
    if (r === 'atmosfera' && !done.atm) { done.atm = 1; renderAtmosfera(); }
    if (r === 'oceanos' && !done.oc) { done.oc = 1; renderOceanos(); }
    if (r === 'planeta') { done.pn = done.pn || renderPlaneta(); if (map) map.invalidateSize(); if (!done.tl) { done.tl = 1; renderTerraLinks(); } }
  };
  window.addEventListener('cosmos:route', e => onRoute(e.detail));
  window.addEventListener('cosmos:data', () => { renderHomePT(); onRoute((location.hash.slice(1).split('/')[0]) || 'home'); }, { once: true });
  if (window.__COSMOS_UTIL) { renderHomePT(); onRoute((location.hash.slice(1).split('/')[0]) || 'home'); }
})();
