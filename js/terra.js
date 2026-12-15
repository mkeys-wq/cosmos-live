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
  // Intervalo mín–máx; quando os dois valores coincidem mostra-se só um (evita "5–5 s").
  const rng = (a, b, d = 0) => a == null && b == null ? '—' : nf(a, d) === nf(b, d) || b == null ? nf(a ?? b, d) : `${nf(a, d)}–${nf(b, d)}`;
  const ago = iso => { if (!iso) return 'sem data'; const s = (Date.now() - new Date(iso)) / 1000; return s < 3600 ? `há ${Math.max(1, Math.round(s / 60))} min` : s < 172800 ? `há ${Math.round(s / 3600)} h` : `há ${Math.round(s / 86400)} dias`; };
  const KIND = { observacao: 'Observação por satélite', estimativa: 'Estimativa por satélite', analise: 'Análise (satélites + boias)', referencia: 'Referência cartográfica' };
  const cache = {};
  async function get(name) {
    if (name in cache) return cache[name];
    try { const r = await (window.cosmosFetch || fetch)(`data/${name}`, { cache: 'no-cache' }, 20000); cache[name] = r.ok ? await r.json() : null; } catch { cache[name] = null; }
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
          <div><dt>Pressão</dt><dd>${o.pressure_hpa == null ? '<span class="muted" style="font-size:1rem">sem dados</span>' : `${nf(o.pressure_hpa, 1)}<small>hPa</small>`}</dd></div>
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
  const DIR8 = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const dir8 = deg => deg == null ? '' : DIR8[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  function hourlyHtml(name, om) {
    const c = om?.cities?.find(x => x.name === name);
    if (!c) return '';
    const tz = tzOf(name), now = Date.now() - 3600e3;
    const H = c.hourly.filter(h => new Date(h.t).getTime() >= now).slice(0, 24);
    if (!H.length) return '';
    return `<div class="atm-hourly" style="margin-top:28px"><span class="home-kicker">Próximas 24 horas · ${esc(name)}</span> <span class="kbadge kbadge-forecast">Previsão de modelo</span>
      <div class="hourly" role="list" tabindex="0" aria-label="Previsão hora a hora; desliza para ver mais horas">${H.map(h => `<div role="listitem"><span class="h">${hm(h.t, tz)}</span><span class="t">${nf(h.temp)}°</span>
        <span class="w">${esc(h.weather || '')}</span><span title="Probabilidade de precipitação">${h.pop != null ? `☂ ${nf(h.pop)}%` : ''}</span>
        <span title="Vento médio e rajada">${nf(h.wind)}${h.gust != null ? `/${nf(h.gust)}` : ''} km/h ${dir8(h.wdir)}</span>${h.uv >= 1 ? `<span title="Índice UV">UV ${nf(h.uv)}</span>` : ''}</div>`).join('')}</div>
      <p class="sky-note">Previsão automática de modelos numéricos (ECMWF e serviços meteorológicos nacionais, combinados pelo <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>, CC BY 4.0), recolhida ${ago(om._meta?.fetched_at)}. Não é a previsão oficial do IPMA, que está na tabela acima. Vento: médio / rajada.</p></div>`;
  }
  async function renderAtmosfera() {
    const [atm, om] = await Promise.all([get('atmosfera.json'), get('openmeteo.json')]);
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
      $('atmCity').innerHTML = cityHtml(c, atm) + hourlyHtml(c.name, om);
    };
    $('atmCity').innerHTML = cityHtml(atm.cities[idx], atm) + hourlyHtml(atm.cities[idx].name, om);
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
  function tideBox(c) {
    const tz = tzOf(c.name), now = Date.now();
    const next = c.tides.filter(t => new Date(t.time).getTime() > now - 3600e3).slice(0, 8);
    const cur = c.hourly.filter(h => new Date(h.t).getTime() <= now).at(-1) || c.hourly[0];
    const L = c.hourly.filter(h => h.level != null);
    let chart = '';
    if (L.length > 6) {
      const W = 600, Hh = 120, t0 = new Date(L[0].t).getTime(), t1 = new Date(L.at(-1).t).getTime();
      const lo = Math.min(...L.map(h => h.level)), hi = Math.max(...L.map(h => h.level));
      const X = t => ((new Date(t).getTime() - t0) / (t1 - t0) * W).toFixed(1), Y = v => (Hh - 8 - (v - lo) / ((hi - lo) || 1) * (Hh - 16)).toFixed(1);
      const nx = ((now - t0) / (t1 - t0) * W).toFixed(1);
      chart = `<svg class="atm-spark" style="height:120px" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Nível do mar previsto em ${esc(c.name)} durante três dias, entre ${nf(lo, 1)} e ${nf(hi, 1)} metros">
        <polyline points="${L.map(h => `${X(h.t)},${Y(h.level)}`).join(' ')}" fill="none" stroke="#7bb4e3" stroke-width="2" vector-effect="non-scaling-stroke"/>
        ${now > t0 && now < t1 ? `<line x1="${nx}" x2="${nx}" y1="0" y2="${Hh}" stroke="var(--corona)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>` : ''}</svg>`;
    }
    return `<div class="atm-grid"><div>
        <span class="home-kicker">Ao largo de ${esc(c.name)}</span> <span class="kbadge kbadge-forecast">Modelo</span>
        ${cur ? `<dl class="atm-now"><div><dt>Corrente à superfície</dt><dd>${nf(cur.cur != null ? cur.cur / 3.6 : null, 2)}<small>m/s</small> ${cur.cdir != null ? `para ${dir8(cur.cdir)}` : ''}</dd></div>
          <div><dt>Temperatura da água</dt><dd>${nf(cur.sst, 1)}<small>°C</small></dd></div></dl>` : ''}
        ${chart}<p class="sky-note">Linha tracejada: agora. A corrente indica para onde a água se desloca.</p></div>
      <div><span class="home-kicker">Próximas preia-mares e baixa-mares</span>
        ${next.length ? `<table class="data-table" style="margin-top:12px"><thead><tr><th>Dia</th><th>Hora</th><th>Maré</th><th>Altura*</th></tr></thead><tbody>
          ${next.map(t => `<tr><td>${dm(t.time, tz)}</td><td class="num">${hm(t.time, tz)}</td><td>${t.type === 'preia-mar' ? 'Preia-mar' : 'Baixa-mar'}</td><td class="num">${nf(t.height_m, 2)} m</td></tr>`).join('')}
        </tbody></table><p class="sky-note">* Altura em relação ao nível médio do mar, não ao zero hidrográfico das tabelas de marés. Horas estimadas com cerca de 15 minutos de incerteza na interpolação, mais o erro do modelo.</p>`
        : '<p class="muted">O modelo não tem nível do mar para este ponto.</p>'}
      </div></div>`;
  }
  async function renderTidesModel() {
    const om = await get('openmeteo.json');
    const sel = $('ocTideLoc'), box = $('ocTideBox');
    const list = (om?.coast || []).filter(c => c.hourly?.length);
    if (!list.length) { sel.closest('label').hidden = true; box.innerHTML = `<div class="home-empty">O modelo de marés e correntes fica disponível depois da próxima atualização automática (a cada 3 horas).</div>`; return; }
    sel.innerHTML = list.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join('');
    const def = list.findIndex(c => c.name === 'Lisboa');
    sel.value = String(def >= 0 ? def : 0);
    const show = () => { box.innerHTML = tideBox(list[+sel.value]) + `<p class="home-src">Fonte: <a href="https://open-meteo.com/en/docs/marine-weather-api" target="_blank" rel="noopener">Open-Meteo.com</a> (modelos Copernicus Marine e ECMWF, CC BY 4.0), recolhido ${ago(om._meta?.fetched_at)}. Não serve para navegação costeira.</p>`; };
    sel.onchange = show; show();
  }
  async function renderOceanos() {
    const oc = await get('oceanos.json');
    $('ocTides').innerHTML = tidesHtml();
    renderTidesModel();
    if (!oc?.locations?.length) { $('ocTable').innerHTML = `<div class="home-empty">${PENDING}</div>`; $('ocDays').innerHTML = ''; return; }
    const dates = [...new Set(oc.locations.flatMap(l => l.days.map(d => d.date)))].sort();
    const bar = $('ocDays');
    const label = (d, i) => i === 0 ? `Hoje · ${dm(d)}` : i === 1 ? `Amanhã · ${dm(d)}` : dm(d);
    bar.innerHTML = dates.map((d, i) => `<button type="button" class="sky-city" data-d="${d}" aria-pressed="${i === 0}">${label(d, i)}</button>`).join('');
    const show = date => {
      $('ocTable').innerHTML = `<div class="table-scroll"><table class="data-table"><thead><tr><th>Local</th><th>Ondulação</th><th>Período</th><th>Direção</th><th>Mar total</th><th>Temperatura da água</th></tr></thead><tbody>
        ${oc.locations.map(l => { const d = l.days.find(x => x.date === date); return d ? `<tr><td>${esc(l.name)}</td>
          <td class="num">${rng(d.wave_min_m, d.wave_max_m, 1)} m</td><td class="num">${rng(d.period_min_s, d.period_max_s)} s</td>
          <td class="num">${esc(d.wave_dir || '—')}</td><td class="num">${d.total_sea_max_m != null ? `${rng(d.total_sea_min_m, d.total_sea_max_m, 1)} m` : '—'}</td>
          <td class="num">${rng(d.sst_min_c, d.sst_max_c, 1)} °C</td></tr>` : ''; }).join('')}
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
    // Uma camada cuja imagem mais recente no GIBS tem mais de 7 dias não é apresentada como atual.
    const staleNote = l => { if (!l.default_date) return ''; const d = Math.floor((Date.now() - Date.parse(l.default_date + 'T12:00:00Z')) / 86400e3); return d > 7 ? ` <span class="pn-stale">· a NASA ainda não publicou imagens mais recentes desta camada (última: há ${d} dias)</span>` : ''; };
    // resolução: metros por píxel no nível máximo de zoom das imagens (projeção Web Mercator, no equador)
    const res = l => l.max_zoom != null ? (m => m >= 1000 ? `${nf(m / 1000, 1)} km` : `${nf(m)} m`)(156543.03 / 2 ** l.max_zoom) : null;
    const scale = l => l.scale?.stops?.length ? `<div class="pn-scale" role="img" aria-label="Legenda de ${esc(l.title)}${l.scale.units ? ' em ' + esc(l.scale.units) : ''}: de ${esc(l.scale.stops[0].t)} a ${esc(l.scale.stops.at(-1).t)}">
        <span class="pn-bar" style="background:linear-gradient(90deg,${l.scale.stops.map(x => x.c).join(',')})"></span>
        <span class="pn-ends"><span>${esc(l.scale.stops[0].t)}</span><span>${esc(l.scale.stops.at(-1).t)}</span></span></div>` : l.legend ? `<img src="${esc(l.legend)}" alt="Legenda de ${esc(l.title)}" loading="lazy">` : '';
    const one = (l, label) => l ? `<div><strong>${label}: ${esc(l.title)}</strong><br>${esc(KIND[l.kind] || '')}. ${esc(l.what)}
      <dl class="pn-meta"><div><dt>Fonte</dt><dd>NASA GIBS</dd></div><div><dt>Data</dt><dd>${esc(l.default_date && state.date > l.default_date ? l.default_date : state.date)}</dd></div>${res(l) ? `<div><dt>Detalhe máximo</dt><dd>${res(l)} por píxel</dd></div>` : ''}${l.scale?.units ? `<div><dt>Unidade</dt><dd>${esc(l.scale.units)}</dd></div>` : ''}</dl>${staleNote(l)}${scale(l)}</div>` : '';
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
    if (globe && !$('pnGlobe').hidden) { stopAnim(); showGlobe(state.date); }
  }
  async function renderPlaneta() {
    gibs = await get('gibs.json');
    const wrap = document.querySelector('.pn-map-wrap');
    if (!gibs?.layers?.length) {
      document.querySelector('.pn-controls').hidden = true;
      document.querySelector('.pn-view')?.remove();
      document.querySelector('.planet-now').style.gridTemplateColumns = '1fr';
      wrap.innerHTML = '<div class="pn-msg">As camadas de satélite ficam disponíveis depois da próxima atualização diária dos dados.<br>Entretanto, podes explorá-las no <a href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noopener" style="color:var(--corona)">NASA Worldview</a>.</div>';
      return;
    }
    try { await loadLeaflet(); } catch { wrap.innerHTML = '<div class="pn-msg">Não foi possível carregar o mapa. Recarrega a página.</div>'; return; }
    if (map) { map.invalidateSize(); return; }
    const bases = gibs.layers.filter(l => l.group === 'base').sort((a, b) => String(b.default_date || '').localeCompare(String(a.default_date || ''))), overs = gibs.layers.filter(l => l.group === 'overlay'), refs = gibs.layers.filter(l => l.group === 'ref');
    const latest = bases[0].default_date || iso(new Date(Date.now() - 86400e3));
    state = { base: bases[0].id, overlay: '', refs: refs.filter(r => r.id.startsWith('Coastlines')).map(r => r.id), date: latest };
    const radio = (name, l, checked) => `<label><input type="radio" name="${name}" value="${esc(l.id)}" ${checked ? 'checked' : ''}><span>${esc(l.title)}</span></label>`;
    $('pnBase').innerHTML = bases.map((l, i) => radio('pnb', l, i === 0)).join('');
    $('pnOverlay').innerHTML = `<label><input type="radio" name="pno" value="" checked><span>Nenhuma</span></label>` + overs.map(l => radio('pno', l, false)).join('');
    $('pnRef').innerHTML = refs.map(l => `<label><input type="checkbox" value="${esc(l.id)}" ${state.refs.includes(l.id) ? 'checked' : ''}><span>${esc(l.title)}</span></label>`).join('') || '<span class="muted">—</span>';
    const di = $('pnDate'); di.max = latest; di.min = '2015-11-24'; di.value = latest;
    map = L.map('pnMap', { center: [39.6, -8.0], zoom: 4, minZoom: 2, worldCopyJump: true });
    window.__COSMOS_PN = { map, get date() { return state.date; } }; window.dispatchEvent(new CustomEvent('cosmos:pnmap'));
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
    setupGlobeControls();
    $('pnSrc').innerHTML = `Imagens e camadas: <a href="https://www.earthdata.nasa.gov/" target="_blank" rel="noopener">NASA Global Imagery Browse Services (GIBS)</a>, lista de camadas atualizada ${ago(gibs._meta?.fetched_at)}. As imagens diárias têm lacunas entre passagens do satélite e zonas sem dados por causa das nuvens.`;
  }
  let globe = null, globeMod = null, anim = null;
  function wmsUrl(date, w = 2048) {
    const b = gibs.layers.find(l => l.id === state.base), o = gibs.layers.find(l => l.id === state.overlay);
    const lim = [b, o].filter(Boolean).map(l => l.default_date).filter(Boolean).sort()[0];
    const d = lim && date > lim ? lim : date;
    const layers = [b.id, o?.id].filter(Boolean).join(',');
    return { url: gibs.wms.url.replace('{layers}', layers).replace('{w}', String(w)).replace('{h}', String(w / 2)).replace('{time}', d), date: d };
  }
  async function showGlobe(date) {
    const { url, date: d } = wmsUrl(date);
    $('pnAnimDate').textContent = `Imagem de ${d}`;
    const ok = await globe.show(url);
    if (!ok) $('pnAnimDate').textContent = `Não foi possível obter a imagem de ${d}.`;
  }
  async function setView(three) {
    $('pnView2d').setAttribute('aria-pressed', String(!three)); $('pnView3d').setAttribute('aria-pressed', String(three));
    $('pnMap').hidden = three; $('pnGlobe').hidden = !three; $('pnAnim').hidden = !three;
    stopAnim();
    if (!three) { map?.invalidateSize(); return; }
    if (!globe) {
      try { globeMod = globeMod || await import('./globe.js'); }
      catch { $('pnAnim').hidden = true; $('pnGlobe').innerHTML = '<div class="pn-msg">O globo 3D precisa de um browser com WebGL e módulos JavaScript.</div>'; return; }
      try { globe = globeMod.createGlobe($('pnGlobe'), { onError: () => {} }); }
      catch { $('pnAnim').hidden = true; $('pnGlobe').innerHTML = '<div class="pn-msg">Este dispositivo não suporta WebGL. Usa a vista de mapa.</div>'; return; }
    }
    showGlobe(state.date);
  }
  function stopAnim() { if (anim) { clearInterval(anim); anim = null; } const b = $('pnPlay'); if (b) { b.setAttribute('aria-pressed', 'false'); b.textContent = '▶ Animar os últimos 10 dias'; } }
  async function toggleAnim() {
    if (anim) { stopAnim(); showGlobe(state.date); return; }
    const b = $('pnPlay'); b.setAttribute('aria-pressed', 'true'); b.textContent = '❚❚ Parar animação';
    const end = new Date(state.date + 'T12:00:00Z');
    const days = Array.from({ length: 10 }, (_, i) => iso(new Date(end.getTime() - (9 - i) * 86400e3)));
    $('pnAnimDate').textContent = 'A carregar 10 imagens…';
    const urls = days.map(d => wmsUrl(d, 1024));
    const okd = await Promise.all(urls.map(u => globe.preload(u.url).then(() => true, () => false)));
    if (!anim && b.getAttribute('aria-pressed') !== 'true') return;
    const frames = urls.filter((_, i) => okd[i]);
    if (!frames.length) { stopAnim(); $('pnAnimDate').textContent = 'Não foi possível carregar as imagens.'; return; }
    let k = 0;
    const step = async () => { const f = frames[k++ % frames.length]; await globe.show(f.url); $('pnAnimDate').textContent = `Imagem de ${f.date} (${(k - 1) % frames.length + 1}/${frames.length})`; };
    step(); anim = setInterval(step, 1100);
  }
  function setupGlobeControls() {
    if (!gibs?.wms?.ok) { $('pnView3d').hidden = true; $('pnView2d').hidden = true; return; }
    $('pnView2d').onclick = () => setView(false);
    $('pnView3d').onclick = () => setView(true);
    $('pnPlay').onclick = toggleAnim;
    const zl = v => { if (v) $('pnZoomLvl').textContent = `Aproximação ${nf(v, 1)}×`; };
    $('pnZoomIn').onclick = () => zl(globe?.zoom(0.85));
    $('pnZoomOut').onclick = () => zl(globe?.zoom(1.18));
    $('pnGlobe').addEventListener('wheel', () => setTimeout(() => zl(globe?.level()), 50), { passive: true });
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
      cards.push(`<div class="hcard"><span class="kbadge kbadge-periodic" style="align-self:flex-start">Observação</span><span class="when">${cs.some(c => c.observation && (Date.now() - new Date(c.observation.time)) / 3600e3 > 3) ? 'Última temperatura observada' : 'Temperatura agora'}</span>
        ${cs.map(c => { const o = c.observation, old = o && (Date.now() - new Date(o.time)) / 3600e3 > 3; return `<p><strong>${esc(c.name)}</strong> ${o ? `${nf(o.temperature_c, 1)} °C <span class="muted${old ? ' stale' : ''}">às ${hm(o.time)}${old ? ` (${ago(o.time)})` : ''}</span>` : '<span class="muted">sem dado</span>'}</p>`; }).join('')}
        <p class="muted">Estações automáticas do IPMA.</p></div>`);
    }
    if (oc?.locations?.length) {
      const l = oc.locations.find(x => /^Lisboa\b/.test(x.name)) || oc.locations[0], d = l.days[0];
      cards.push(`<div class="hcard"><span class="kbadge kbadge-forecast" style="align-self:flex-start">Previsão</span><span class="when">Mar hoje · ${esc(l.name)}</span>
        <div class="big">${rng(d.wave_min_m, d.wave_max_m, 1)} m</div><p class="muted">Ondulação de ${esc(d.wave_dir || '—')}, período ${rng(d.period_min_s, d.period_max_s)} s, água a ${rng(d.sst_min_c, d.sst_max_c, 1)} °C.</p></div>`);
    }
    el.innerHTML = cards.join('');
  }

  // ================================================================ ACADEMIA: abrir a explicação certa
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-anchor]'); if (!a) return;
    const id = a.dataset.anchor;
    setTimeout(() => { const d = document.getElementById(id); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('summary')?.focus({ preventScroll: true }); } }, 120);
  });

  // ================================================================ ACADEMIA: percursos, questionários, progresso
  const PKEY = 'cosmos-academia-v1';
  const prog = () => { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch { return {}; } };
  const saveProg = p => { try { localStorage.setItem(PKEY, JSON.stringify(p)); return true; } catch { return false; } };
  const pathState = id => prog()[id] || { done: [], best: null, last: null };
  function setPathState(id, st) { const p = prog(); p[id] = st; return saveProg(p); }

  async function renderAcademia() {
    const A = await get('curated/academia.json');
    const parts = location.hash.slice(1).split('/').filter(Boolean);
    const idx = $('acadIndex'), view = $('acadPath');
    if (!A?.paths) { $('acadPaths').innerHTML = '<div class="hcard"><p class="muted">Não foi possível carregar os percursos. Recarrega a página.</p></div>'; return; }
    const path = parts[1] && A.paths.find(p => p.id === parts[1]);
    if (!path) {
      idx.hidden = false; view.hidden = true;
      $('acadPaths').innerHTML = A.paths.map(p => {
        const st = pathState(p.id);
        const pct = Math.round(st.done.length / p.steps.length * 100);
        return `<div class="hcard"><span class="when">${esc(p.level)} · cerca de ${p.duration_min} min</span>
          <h3><a href="#academia/${esc(p.id)}" style="color:inherit;text-decoration:none">${esc(p.title)}</a></h3>
          <p class="muted">${esc(p.summary)}</p>
          <div class="acad-bar" role="progressbar" aria-label="Progresso em ${esc(p.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
          <p class="muted">${st.done.length}/${p.steps.length} temas lidos${st.best != null ? ` · melhor resultado no questionário: ${st.best}/${p.quiz.length}` : ''}</p>
          <p><a class="home-link" href="#academia/${esc(p.id)}">${st.done.length ? 'Continuar' : 'Começar'} →</a> &nbsp; <a class="home-link" href="#academia/${esc(p.id)}/professor">Ficha para professores</a></p></div>`;
      }).join('');
      return;
    }
    idx.hidden = true; view.hidden = false;
    document.title = `${path.title} · Academia COSMOS`;
    if (parts[2] === 'professor') { view.innerHTML = teacherHtml(path); view.querySelector('#acadPrint').onclick = () => window.print(); view.querySelector('h2')?.focus(); return; }
    const st = pathState(path.id);
    const complete = st.done.length === path.steps.length && st.best === path.quiz.length;
    if (parts[2] === 'certificado') {
      if (!complete) { view.innerHTML = `<p class="home-empty">O certificado fica disponível quando leres todos os temas e acertares todas as perguntas do questionário. <a href="#academia/${esc(path.id)}">Voltar ao percurso</a></p>`; return; }
      const when = new Date(st.last?.date || Date.now()).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
      view.innerHTML = `<nav class="breadcrumb no-print" aria-label="Caminho"><a href="#academia">Academia</a> <span class="breadcrumb-sep">/</span> <a href="#academia/${esc(path.id)}">${esc(path.title)}</a> <span class="breadcrumb-sep">/</span> <span>Certificado</span></nav>
        <div class="no-print acad-cert-form"><label class="pn-date">Nome a constar no certificado <input type="text" id="certName" maxlength="60" autocomplete="name" placeholder="O teu nome"></label><button type="button" class="btn-cosmos" id="certPrint">Imprimir ou guardar em PDF</button>
        <p class="muted">O nome fica só neste browser, para imprimir; não é enviado para lado nenhum.</p></div>
        <article class="acad-cert" aria-label="Certificado de conclusão"><p class="cert-kicker">Academia COSMOS</p><h2 tabindex="-1">Certificado de conclusão</h2>
          <p>Certifica-se que</p><p class="cert-name" id="certOut">________________________</p>
          <p>concluiu o percurso <strong>${esc(path.title)}</strong> (${esc(path.level)}, cerca de ${path.duration_min} minutos), leu os ${path.steps.length} temas e respondeu corretamente às ${path.quiz.length} perguntas do questionário.</p>
          <p class="cert-date">${esc(when)}</p><p class="cert-note">Certificado de participação gerado no browser, sem valor oficial nem verificação de identidade.</p></article>`;
      const inp = view.querySelector('#certName'), outN = view.querySelector('#certOut');
      try { inp.value = localStorage.getItem('cosmos.certNome') || ''; } catch { /* ignora */ }
      const upd = () => { outN.textContent = inp.value.trim() || '________________________'; try { localStorage.setItem('cosmos.certNome', inp.value.trim()); } catch { /* ignora */ } };
      inp.addEventListener('input', upd); upd();
      view.querySelector('#certPrint').onclick = () => window.print();
      view.querySelector('h2').focus({ preventScroll: true });
      return;
    }
    view.innerHTML = `<nav class="breadcrumb" aria-label="Caminho"><a href="#academia">Academia</a> <span class="breadcrumb-sep">/</span> <span>${esc(path.title)}</span></nav>
      <h2 class="sec-h2" style="margin-top:12px" tabindex="-1">${esc(path.title)}</h2>
      <p class="page-intro">${esc(path.summary)} <span class="muted">(${esc(path.level)} · cerca de ${path.duration_min} min)</span></p>
      <div class="atm-grid" style="margin-top:24px"><div>
        <span class="home-kicker">Objetivos</span><ul class="acad-obj">${path.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
        <p style="margin-top:18px"><a class="home-link" href="#academia/${esc(path.id)}/professor">Ficha para professores →</a>${complete ? ` &nbsp; <a class="home-link" href="#academia/${esc(path.id)}/certificado">Certificado de conclusão →</a>` : ''}</p>
      </div><div>
        <span class="home-kicker">Temas, por esta ordem</span>
        <ol class="acad-steps">${path.steps.map((x, i) => `<li><label><input type="checkbox" data-step="${i}" ${st.done.includes(i) ? 'checked' : ''}> <span class="sr-only">Marcar como lido:</span></label>
          <a href="#${esc(x.route)}" data-route="${esc(x.route)}" data-anchor="${esc(x.anchor)}" data-step-open="${i}">${esc(x.title)}</a></li>`).join('')}</ol>
        <p class="sky-note">Abrir um tema marca-o como lido. Podes desmarcar.</p>
      </div></div>
      <h2 class="sec-h2" id="acadQuiz">Questionário</h2>
      <form class="acad-quiz" id="acadForm">${path.quiz.map((q, i) => `<fieldset class="acad-q" data-q="${i}"><legend>${i + 1}. ${esc(q.q)}</legend>
        ${q.options.map((o, k) => `<label><input type="radio" name="q${i}" value="${k}" required> <span>${esc(o)}</span></label>`).join('')}
        <p class="acad-fb" aria-live="polite"></p></fieldset>`).join('')}
        <div class="hero-cta"><button type="submit" class="btn-cosmos">Verificar respostas</button><button type="button" class="btn-cosmos ghost" id="acadReset">Recomeçar percurso</button></div>
        <p class="acad-score" id="acadScore" role="status">${st.best != null ? `Melhor resultado até agora: ${st.best}/${path.quiz.length}.` : ''}</p>
      </form>`;
    view.querySelector('h2').focus({ preventScroll: true });
    const mark = (i, on) => { const s2 = pathState(path.id); const set = new Set(s2.done); on ? set.add(i) : set.delete(i); s2.done = [...set].sort((a, b) => a - b); setPathState(path.id, s2); };
    view.querySelectorAll('[data-step]').forEach(cb => cb.onchange = () => mark(+cb.dataset.step, cb.checked));
    view.querySelectorAll('[data-step-open]').forEach(a => a.addEventListener('click', () => mark(+a.dataset.stepOpen, true)));
    $('acadForm').onsubmit = e => {
      e.preventDefault();
      let score = 0;
      path.quiz.forEach((q, i) => {
        const fs = view.querySelector(`[data-q="${i}"]`), sel = fs.querySelector('input:checked'), fb = fs.querySelector('.acad-fb');
        const ok = sel && +sel.value === q.answer; if (ok) score++;
        fs.classList.toggle('ok', !!ok); fs.classList.toggle('bad', !ok);
        fb.innerHTML = `${ok ? '<strong>Certo.</strong>' : `<strong>Não é bem assim.</strong> Resposta certa: ${esc(q.options[q.answer])}.`} ${esc(q.explanation)} <a href="${esc(q.source)}" target="_blank" rel="noopener">Fonte</a>`;
      });
      const s2 = pathState(path.id); s2.best = Math.max(score, s2.best ?? 0); s2.last = { score, date: new Date().toISOString() }; const saved = setPathState(path.id, s2);
      const s3 = pathState(path.id), allRead = s3.done.length === path.steps.length;
      $('acadScore').innerHTML = `Acertaste ${score} de ${path.quiz.length}.${score === path.quiz.length ? (allRead ? ` Percurso concluído! <a href="#academia/${esc(path.id)}/certificado">Obter o certificado →</a>` : ' Falta marcar todos os temas como lidos para obter o certificado.') : ' Revê os temas das perguntas que falhaste e tenta de novo.'}${saved ? '' : ' (Este browser não permite guardar o progresso.)'}`;
      $('acadScore').scrollIntoView({ block: 'nearest' });
    };
    $('acadReset').onclick = () => { setPathState(path.id, { done: [], best: null, last: null }); renderAcademia(); };
  }
  function teacherHtml(p) {
    const letters = 'ABCDEFG';
    return `<nav class="breadcrumb no-print" aria-label="Caminho"><a href="#academia">Academia</a> <span class="breadcrumb-sep">/</span> <a href="#academia/${esc(p.id)}">${esc(p.title)}</a> <span class="breadcrumb-sep">/</span> <span>Ficha para professores</span></nav>
      <article class="teacher-sheet">
        <h2 class="sec-h2" style="margin-top:12px" tabindex="-1">Ficha para professores · ${esc(p.title)}</h2>
        <p><strong>Destinatários:</strong> ${esc(p.level)}. <strong>Duração sugerida:</strong> cerca de ${p.duration_min} minutos, mais as atividades. Adaptar ao programa e às aprendizagens da disciplina.</p>
        <h3>Objetivos de aprendizagem</h3><ul>${p.objectives.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
        <h3>Sequência</h3><ol>${p.steps.map(x => `<li>${esc(x.title)} (COSMOS, página ${esc(x.route)})</li>`).join('')}</ol>
        <h3>Atividades propostas</h3><ol>${p.teacher.activities.map(a => `<li>${esc(a)}</li>`).join('')}</ol>
        <h3>Questões para discussão</h3><ul>${p.teacher.discussion.map(d => `<li>${esc(d)}</li>`).join('')}</ul>
        <h3>Materiais</h3><p>${esc(p.teacher.materials)}</p>
        <h3>Questionário: soluções</h3><ol>${p.quiz.map(q => `<li>${esc(q.q)}<br><strong>${letters[q.answer]}) ${esc(q.options[q.answer])}</strong>. ${esc(q.explanation)}</li>`).join('')}</ol>
        <p class="muted">COSMOS · cosmos-mzht.onrender.com/#academia/${esc(p.id)} · fontes indicadas em cada tema e pergunta.</p>
      </article>
      <p class="no-print"><button type="button" class="btn-cosmos" id="acadPrint">Imprimir ou guardar em PDF</button></p>`;
  }
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#academia')) renderAcademia(); });

  // ================================================================ ROTAS
  const done = {};
  const onRoute = r => {
    if (r === 'atmosfera' && !done.atm) { done.atm = 1; renderAtmosfera(); }
    if (r === 'oceanos' && !done.oc) { done.oc = 1; renderOceanos(); }
    if (r === 'academia') renderAcademia();
    if (r === 'planeta') { done.pn = done.pn || renderPlaneta(); if (map) map.invalidateSize(); if (!done.tl) { done.tl = 1; renderTerraLinks(); } }
  };
  window.addEventListener('cosmos:route', e => onRoute(e.detail));
  window.addEventListener('cosmos:data', () => { renderHomePT(); onRoute((location.hash.slice(1).split('/')[0]) || 'home'); }, { once: true });
  if (window.__COSMOS_UTIL) { renderHomePT(); onRoute((location.hash.slice(1).split('/')[0]) || 'home'); }
})();
