// COSMOS · "Que planetas posso ver, e onde?"
// Para qualquer local do mundo e qualquer data: a que horas cada planeta é visível, quando está
// mais alto e em que direção olhar. Cálculo no browser com o Astronomy Engine (window.Astronomy).
// Procura de locais e fuso horário: Open-Meteo (geocodificação e previsão, CC BY 4.0).
// As coordenadas só saem do browser, arredondadas a 0,01°, para obter o fuso horário e as nuvens.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (n, d = 0) => n == null || Number.isNaN(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const KEY = 'cosmos-planetas-local';
  const BODIES = [['Mercury', 'Mercúrio', '#b9ab9c'], ['Venus', 'Vénus', '#f3dca4'], ['Mars', 'Marte', '#e07a4f'], ['Jupiter', 'Júpiter', '#e6c79c'],
    ['Saturn', 'Saturno', '#efdcae'], ['Uranus', 'Úrano', '#9fd4dc'], ['Neptune', 'Neptuno', '#7d9be6']];
  const DIR16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const DIRNAME = { N: 'norte', NE: 'nordeste', E: 'leste', SE: 'sudeste', S: 'sul', SO: 'sudoeste', O: 'oeste', NO: 'noroeste' };
  const dir16 = az => DIR16[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
  const dir8 = az => ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(((az % 360) + 360) % 360 / 45) % 8];

  let loc = null, chartFrames = null;

  // ------------------------------------------------------------ fuso horário
  function tzOffsetMin(date, tz) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(date).map(x => [x.type, x.value]));
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - date.getTime()) / 60000;
  }
  function localNoonUtc(ymd, tz) {
    const [y, m, d] = ymd.split('-').map(Number);
    let t = Date.UTC(y, m - 1, d, 12);
    for (let i = 0; i < 2; i++) t = Date.UTC(y, m - 1, d, 12) - tzOffsetMin(new Date(t), tz) * 60000;
    return new Date(t);
  }
  const todayIn = tz => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const hm = (d, tz) => d ? d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '—';
  const dayLbl = (d, tz) => d.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: tz });
  // Sem fuso conhecido: hora solar aproximada pela longitude (Etc/GMT tem o sinal invertido).
  const solarTz = lon => { const h = Math.max(-12, Math.min(14, Math.round(lon / 15))); return h === 0 ? 'Etc/GMT' : `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}`; };

  // ------------------------------------------------------------ serviços externos
  async function geocode(q) {
    const u = `https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: q, count: 8, language: 'pt', format: 'json' })}`;
    const r = await fetch(u, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(r.status);
    return (await r.json()).results || [];
  }
  async function tzAndClouds(lat, lon, ymd) {
    const q = new URLSearchParams({ latitude: lat.toFixed(2), longitude: lon.toFixed(2), timezone: 'auto', hourly: 'cloud_cover', start_date: ymd, end_date: ymd });
    // a noite continua no dia seguinte
    const d2 = new Date(ymd + 'T12:00:00Z'); d2.setUTCDate(d2.getUTCDate() + 1); q.set('end_date', d2.toISOString().slice(0, 10));
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      const offs = (j.utc_offset_seconds || 0) * 1000;
      const clouds = (j.hourly?.time || []).map((t, i) => ({ t: new Date(Date.parse(t + 'Z') - offs), c: j.hourly.cloud_cover[i] })).filter(x => x.c != null);
      return { tz: j.timezone, clouds };
    } catch (e) {
      // serviço sem resposta: não esperar outra vez (usa-se a hora solar aproximada)
      if (e && (e.name === 'AbortError' || e.name === 'TimeoutError' || e instanceof TypeError)) return { tz: null, clouds: [] };
      // datas fora do alcance da previsão: pedir só o fuso
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?${new URLSearchParams({ latitude: lat.toFixed(2), longitude: lon.toFixed(2), timezone: 'auto', forecast_days: 1 })}`, { signal: AbortSignal.timeout(5000) });
        const j = await r.json(); return { tz: j.timezone, clouds: [] };
      } catch { return { tz: null, clouds: [] }; }
    }
  }

  // ------------------------------------------------------------ cálculo
  function compute(lat, lon, ymd, tz) {
    const A = window.Astronomy;
    const obs = new A.Observer(lat, lon, 0);
    const t0 = localNoonUtc(ymd, tz), STEP = 5 * 60000, N = 24 * 12;
    const horiz = (body, t) => { const eq = A.Equator(body, t, obs, true, true); return A.Horizon(t, obs, eq.ra, eq.dec, 'normal'); };
    const times = Array.from({ length: N + 1 }, (_, i) => new Date(t0.getTime() + i * STEP));
    const sunAlt = times.map(t => horiz(A.Body.Sun, t).altitude);
    const sunset = A.SearchRiseSet(A.Body.Sun, obs, -1, t0, 1)?.date || null;
    const sunrise = A.SearchRiseSet(A.Body.Sun, obs, +1, sunset || t0, 1)?.date || null;
    const dusk = A.SearchAltitude(A.Body.Sun, obs, -1, t0, 1, -18)?.date || null;
    const dawn = dusk ? A.SearchAltitude(A.Body.Sun, obs, +1, dusk, 1, -18)?.date || null : null;
    const anyNight = sunAlt.some(a => a <= -6);
    const midNight = (() => { let best = 0; sunAlt.forEach((a, i) => { if (a < sunAlt[best]) best = i; }); return times[best]; })();

    const rows = BODIES.map(([key, name, color]) => {
      const b = A.Body[key];
      const pos = times.map(t => horiz(b, t));
      const mag = A.Illumination(b, midNight).mag;
      const sunLimit = mag > 5 ? -15 : mag > 1.5 ? -9 : -6; // planetas fracos precisam de céu mais escuro
      const ok = pos.map((p, i) => p.altitude >= 7 && sunAlt[i] <= sunLimit);
      const wins = [];
      ok.forEach((v, i) => { if (v && !ok[i - 1]) wins.push([i, i]); if (v) wins[wins.length - 1][1] = i; });
      let bi = -1; ok.forEach((v, i) => { if (v && (bi < 0 || pos[i].altitude > pos[bi].altitude)) bi = i; });
      const rise = A.SearchRiseSet(b, obs, +1, t0, 1)?.date || null, set = A.SearchRiseSet(b, obs, -1, t0, 1)?.date || null;
      const eq = A.Equator(b, midNight, obs, true, true);
      const elong = A.Elongation(b, midNight).elongation;
      return { key, name, color, mag, wins: wins.map(([a, z]) => [times[a], times[z]]), best: bi >= 0 ? { t: times[bi], alt: pos[bi].altitude, az: pos[bi].azimuth } : null,
        rise, riseAz: rise ? horiz(b, rise).azimuth : null, set, setAz: set ? horiz(b, set).azimuth : null,
        con: A.Constellation(eq.ra, eq.dec).name, elong, pos };
    });
    const moonPos = times.map(t => horiz(A.Body.Moon, t));
    const moon = { phase: A.MoonPhase(midNight), ill: A.Illumination(A.Body.Moon, midNight).phase_fraction,
      rise: A.SearchRiseSet(A.Body.Moon, obs, +1, t0, 1)?.date || null, set: A.SearchRiseSet(A.Body.Moon, obs, -1, t0, 1)?.date || null, pos: moonPos };
    return { times, sunAlt, sunset, sunrise, dusk, dawn, anyNight, rows, moon };
  }
  function moonName(ang) {
    if (ang < 10 || ang >= 350) return 'Lua nova'; if (ang < 80) return 'Crescente'; if (ang < 100) return 'Quarto crescente';
    if (ang < 170) return 'Crescente gibosa'; if (ang < 190) return 'Lua cheia'; if (ang < 260) return 'Minguante gibosa';
    if (ang < 280) return 'Quarto minguante'; return 'Minguante';
  }

  // ------------------------------------------------------------ carta do céu (projeção polar, como se olhasses para cima)
  function chartSvg(res, i) {
    const R = 150, C = 170, pt = (alt, az) => { const r = (90 - alt) / 90 * R, a = az * Math.PI / 180; return [C - r * Math.sin(a), C - r * Math.cos(a)]; };
    let dots = ''; const placed = [];
    const items = res.rows.map(r => ({ n: r.name, c: r.color, p: r.pos[i], m: r.mag })).concat([{ n: 'Lua', c: '#f2ece0', p: res.moon.pos[i], m: -10 }]);
    for (const it of items) {
      if (it.p.altitude < 0) continue;
      const [x, y] = pt(it.p.altitude, it.p.azimuth), s = it.n === 'Lua' ? 7 : Math.max(2.5, 5.5 - it.m * 0.6);
      // evitar que os nomes de astros próximos se sobreponham
      let ly = y + 4;
      while (placed.some(([px, py]) => Math.abs(px - x) < 70 && Math.abs(py - ly) < 13)) ly += 13;
      placed.push([x, ly]);
      const lead = Math.abs(ly - (y + 4)) > 1 ? `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + 8).toFixed(1)}" y2="${(ly - 4).toFixed(1)}" class="pl-ring"/>` : '';
      dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.min(7, s).toFixed(1)}" fill="${it.c}"/>${lead}<text x="${(x + 9).toFixed(1)}" y="${ly.toFixed(1)}" class="pl-lbl">${esc(it.n)}</text>`;
    }
    const rings = [0, 30, 60].map(a => `<circle cx="${C}" cy="${C}" r="${((90 - a) / 90 * R).toFixed(1)}" class="pl-ring"/>`).join('');
    const card = [['N', C, C - R - 8], ['S', C, C + R + 16], ['E', C - R - 12, C + 4], ['O', C + R + 12, C + 4]].map(([t, x, y]) => `<text x="${x}" y="${y}" class="pl-card" text-anchor="middle">${t}</text>`).join('');
    const up = items.filter(x => x.p.altitude >= 0).map(x => `${x.n} a ${nf(x.p.altitude)}° de altura, direção ${dir16(x.p.azimuth)}`).join('; ');
    return `<svg viewBox="0 0 340 345" class="pl-chart" role="img" aria-label="Céu às ${esc(hm(res.times[i], loc.tz))}: ${esc(up || 'nenhum planeta acima do horizonte')}">
      <circle cx="${C}" cy="${C}" r="${R}" class="pl-sky"/>${rings}
      <line x1="${C - R}" y1="${C}" x2="${C + R}" y2="${C}" class="pl-ring"/><line x1="${C}" y1="${C - R}" x2="${C}" y2="${C + R}" class="pl-ring"/>${card}${dots}</svg>`;
  }

  // ------------------------------------------------------------ apresentação
  function winText(r, tz) {
    if (!r.wins.length) return r.elong < 15 ? 'Não: demasiado perto do Sol' : 'Não, nesta noite';
    return r.wins.map(([a, b]) => `${hm(a, tz)} – ${hm(b, tz)}`).join(' e ');
  }
  function render(res) {
    const tz = loc.tz, out = $('planOut');
    const visible = res.rows.filter(r => r.wins.length);
    const clouds = loc.clouds?.filter(c => res.sunset && res.sunrise && c.t >= res.sunset && c.t <= res.sunrise) || [];
    const cmean = clouds.length ? clouds.reduce((s, c) => s + c.c, 0) / clouds.length : null;
    const tzNote = loc.tzApprox ? `hora solar aproximada (${tz.replace('Etc/GMT', 'UTC').replace('-', '+').replace(/\+(\d)/, (m, d) => `+${d}`)}); o fuso horário oficial não foi obtido` : `hora local (${esc(tz)})`;
    const head = `<div class="plan-head"><h3>${esc(loc.name)}</h3><p class="muted">${nf(Math.abs(loc.lat), 2)}° ${loc.lat >= 0 ? 'N' : 'S'}, ${nf(Math.abs(loc.lon), 2)}° ${loc.lon >= 0 ? 'E' : 'O'} · noite de ${esc(dayLbl(localNoonUtc(loc.date, tz), tz))} · horas em ${tzNote}</p></div>`;
    if (!res.anyNight) {
      out.innerHTML = head + `<div class="home-empty">Nesta data o Sol não desce o suficiente abaixo do horizonte neste local (dia polar ou noites claras): os planetas não ficam visíveis em céu escuro.</div>`;
      return;
    }
    const sum = visible.length
      ? `${visible.length === 1 ? 'Visível' : 'Visíveis'} nesta noite: ${visible.map(r => `<strong>${esc(r.name)}</strong>`).join(', ')}.`
      : 'Nenhum planeta fica bem posicionado nesta noite.';
    const table = `<div class="table-scroll"><table class="data-table plan-table"><thead><tr><th>Planeta</th><th>Quando se vê</th><th>Melhor hora</th><th>Altura máxima</th><th>Para onde olhar</th><th>Nasce / põe-se</th><th>Brilho</th><th>Constelação</th></tr></thead><tbody>
      ${res.rows.map(r => `<tr class="${r.wins.length ? '' : 'plan-off'}"><td><span class="pl-dot" style="background:${r.color}"></span>${esc(r.name)}</td>
        <td>${esc(winText(r, tz))}</td><td class="num">${r.best ? hm(r.best.t, tz) : '—'}</td><td class="num">${r.best ? `${nf(r.best.alt)}°` : '—'}</td>
        <td>${r.best ? `${dir16(r.best.az)} <span class="muted">(${esc(DIRNAME[dir8(r.best.az)])}, ${nf(r.best.az)}°)</span>` : '—'}</td>
        <td class="num">${r.rise ? `${hm(r.rise, tz)} ${dir8(r.riseAz)}` : '—'} / ${r.set ? `${hm(r.set, tz)} ${dir8(r.setAz)}` : '—'}</td>
        <td class="num" title="${r.mag <= 6 ? 'visível à vista desarmada' : 'precisa de binóculos ou telescópio'}">${nf(r.mag, 1)}${r.mag > 6 ? ' 🔭' : ''}</td><td>${esc(r.con)}</td></tr>`).join('')}
      </tbody></table></div>`;
    // instantes escuros para o cursor da carta
    const idx = res.times.map((t, i) => i).filter(i => res.sunAlt[i] <= -6 && i % 2 === 0);
    chartFrames = { res, idx };
    const nowI = idx.find(i => Math.abs(res.times[i] - Date.now()) < 6 * 60000);
    const start = nowI ?? idx.find(i => res.sunAlt[i] <= -12) ?? idx[0];
    out.innerHTML = head + `
      <p class="plan-sum">${sum}</p>
      <div class="sky-times plan-times">
        ${!res.sunset && !res.sunrise && Math.max(...res.sunAlt) < 0 ? '<div><span>Noite polar</span><span>o Sol não nasce nesta data</span></div>' : ''}
        <div><span>Pôr do Sol</span><span>${hm(res.sunset, tz)}</span></div>
        <div><span>Céu escuro (fim do crepúsculo astronómico)</span><span>${res.dusk ? hm(res.dusk, tz) : 'não chega a escurecer totalmente'}</span></div>
        <div><span>Início do crepúsculo da manhã</span><span>${res.dawn ? hm(res.dawn, tz) : '—'}</span></div>
        <div><span>Nascer do Sol</span><span>${hm(res.sunrise, tz)}</span></div>
        <div><span>Lua</span><span>${moonName(res.moon.phase)} · ${nf(res.moon.ill * 100)}% iluminada · nasce ${hm(res.moon.rise, tz)}, põe-se ${hm(res.moon.set, tz)}</span></div>
        ${cmean != null ? `<div><span>Nuvens previstas durante a noite <span class="kbadge kbadge-forecast">Previsão</span></span><span>${nf(cmean)}% em média</span></div>` : ''}
      </div>
      ${table}
      <p class="sky-note">"Quando se vê": o planeta está pelo menos 7° acima do horizonte com o céu suficientemente escuro para ele (mais escuro para os planetas fracos). Direções: N = norte, E = leste, S = sul, O = oeste; o azimute conta-se a partir do norte, no sentido dos ponteiros do relógio. 🔭 = precisa de binóculos ou telescópio. Horizonte plano, sem montanhas nem edifícios.</p>
      <div class="plan-chart-wrap">
        <div>${chartSvg(res, start)}</div>
        <div>
          <label class="pn-date">Hora da carta <input type="range" id="planTime" min="0" max="${idx.length - 1}" value="${Math.max(0, idx.indexOf(start))}" aria-valuetext="${esc(hm(res.times[start], tz))}"></label>
          <p class="plan-time-lbl" id="planTimeLbl">${hm(res.times[start], tz)}</p>
          <p class="sky-note">Carta do céu como se estivesses deitado a olhar para cima, com a cabeça para norte: o centro é o ponto por cima de ti e o círculo exterior é o horizonte. Por isso leste aparece à esquerda.</p>
        </div>
      </div>
      <p class="home-src">Cálculo no teu browser com o <a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener">Astronomy Engine</a> (precisão de cerca de 1 minuto). Locais, fuso horário e nuvens: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0). Constelações com os nomes oficiais da IAU.</p>`;
    const sl = $('planTime');
    sl.oninput = () => { const i = idx[+sl.value]; out.querySelector('.plan-chart-wrap > div').innerHTML = chartSvg(res, i); $('planTimeLbl').textContent = hm(res.times[i], tz); sl.setAttribute('aria-valuetext', hm(res.times[i], tz)); };
  }

  async function run() {
    if (!loc) return;
    if (!window.Astronomy) { $('planOut').innerHTML = '<div class="home-empty">O motor de cálculo não carregou. Recarrega a página.</div>'; return; }
    $('planOut').innerHTML = '<div class="home-empty">A calcular…</div>';
    if (!loc.tz || loc.tzFor !== `${loc.lat.toFixed(2)},${loc.lon.toFixed(2)},${loc.date}`) {
      const r = await tzAndClouds(loc.lat, loc.lon, loc.date || todayIn('UTC'));
      loc.tz = r.tz || loc.tz || solarTz(loc.lon); loc.tzApprox = !r.tz && !loc.tzKnown; loc.clouds = r.clouds; loc.tzFor = `${loc.lat.toFixed(2)},${loc.lon.toFixed(2)},${loc.date}`;
    }
    if (!loc.date) { loc.date = todayIn(loc.tz); $('planDate').value = loc.date; }
    try { localStorage.setItem(KEY, JSON.stringify({ name: loc.name, lat: loc.lat, lon: loc.lon, tz: loc.tz, tzKnown: !loc.tzApprox })); } catch { /* ignora */ }
    window.dispatchEvent(new CustomEvent('cosmos:local', { detail: { name: loc.name, lat: loc.lat, lon: loc.lon, tz: loc.tz } }));
    try { render(compute(loc.lat, loc.lon, loc.date, loc.tz)); }
    catch (e) { console.error('[COSMOS planetas]', e); $('planOut').innerHTML = '<div class="home-empty">Não foi possível calcular para este local e data.</div>'; }
  }
  function setLoc(o) {
    loc = { ...o, date: $('planDate').value || null, clouds: [] };
    if (!o.tz) { loc.tz = null; }
    if (marker && window.L) marker.setLatLng([o.lat, o.lon]);
    run();
  }

  // ------------------------------------------------------------ mapa para escolher o local
  let map = null, marker = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    return new Promise((ok, fail) => {
      if (!document.querySelector('link[href*="leaflet.css"]')) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet-1.9.4/leaflet.css'; document.head.appendChild(css); }
      const js = document.createElement('script'); js.src = 'vendor/leaflet-1.9.4/leaflet.js'; js.onload = ok; js.onerror = fail; document.head.appendChild(js);
    });
  }
  async function toggleMap() {
    const box = $('planMapBox'), btn = $('planMapBtn'), open = box.hidden;
    box.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (!open) return;
    try { await loadLeaflet(); } catch { box.innerHTML = '<div class="home-empty">Não foi possível carregar o mapa.</div>'; return; }
    if (map) { map.invalidateSize(); return; }
    map = L.map('planMap', { center: loc ? [loc.lat, loc.lon] : [30, 0], zoom: loc ? 4 : 2, minZoom: 1, worldCopyJump: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 12, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
    marker = L.marker(loc ? [loc.lat, loc.lon] : [0, 0], { keyboard: false, alt: 'Local escolhido' });
    if (loc) marker.addTo(map);
    map.on('click', e => {
      const lon = ((e.latlng.lng + 540) % 360) - 180;
      marker.setLatLng(e.latlng).addTo(map);
      setLoc({ name: 'Ponto escolhido no mapa', lat: e.latlng.lat, lon, tz: null });
    });
  }

  // ------------------------------------------------------------ ligações da interface
  function init() {
    if (!$('planetas-mundo') || init.done) return; init.done = true;
    const res = $('planResults');
    $('planSearch').addEventListener('submit', async e => {
      e.preventDefault();
      const q = $('planQuery').value.trim(); if (q.length < 2) return;
      res.hidden = false; res.innerHTML = '<li class="muted">A procurar…</li>';
      try {
        const list = await geocode(q);
        res.innerHTML = list.length ? list.map((r, i) => `<li><button type="button" class="plan-pick" data-i="${i}">${esc(r.name)}<span class="muted">${esc([r.admin1, r.country].filter(Boolean).join(', '))}</span></button></li>`).join('')
          : '<li class="muted">Nenhum local encontrado. Tenta outro nome ou escolhe no mapa.</li>';
        res.onclick = ev => {
          const b = ev.target.closest('.plan-pick'); if (!b) return;
          const r = list[+b.dataset.i];
          res.hidden = true; $('planQuery').value = r.name;
          setLoc({ name: [r.name, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude, tz: r.timezone || null, tzKnown: !!r.timezone });
        };
      } catch { res.innerHTML = '<li class="muted">A pesquisa de locais não está disponível agora. Escolhe no mapa ou indica as coordenadas.</li>'; }
    });
    $('planGeo').addEventListener('click', () => {
      if (!navigator.geolocation) { $('planOut').innerHTML = '<div class="home-empty">Este browser não permite obter a localização.</div>'; return; }
      $('planOut').innerHTML = '<div class="home-empty">A obter a tua localização…</div>';
      navigator.geolocation.getCurrentPosition(
        p => setLoc({ name: 'A minha localização', lat: p.coords.latitude, lon: p.coords.longitude, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, tzKnown: true }),
        () => { $('planOut').innerHTML = '<div class="home-empty">Não foi possível obter a localização (permissão recusada ou indisponível). Procura o local pelo nome ou escolhe no mapa.</div>'; },
        { timeout: 15000, maximumAge: 600000 });
    });
    $('planMapBtn').addEventListener('click', toggleMap);
    $('planManual').addEventListener('submit', e => {
      e.preventDefault();
      const lat = parseFloat($('planLat').value.replace(',', '.')), lon = parseFloat($('planLon').value.replace(',', '.'));
      if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) { $('planManualMsg').textContent = 'Latitude entre −90 e 90, longitude entre −180 e 180.'; return; }
      $('planManualMsg').textContent = '';
      setLoc({ name: `${nf(lat, 2)}°, ${nf(lon, 2)}°`, lat, lon, tz: null });
    });
    $('planDate').addEventListener('change', () => { if (loc) { loc.date = $('planDate').value; run(); } });
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* ignora */ }
    const start = saved || { name: 'Lisboa, Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon', tzKnown: true };
    $('planDate').value = todayIn(start.tz || 'UTC');
    setLoc(start);
  }
  window.addEventListener('cosmos:route', e => { if (e.detail === 'observar') init(); });
  window.addEventListener('cosmos:data', () => { if ((location.hash.slice(1).split('/')[0]) === 'observar') init(); }, { once: true });
})();
