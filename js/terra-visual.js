/* COSMOS · Fase 3 visual — Planeta Terra: dia e noite no mapa (terminador calculado) e as estações do ano.
   Cálculos: Astronomy Engine (posição do Sol, declinação, distância Terra–Sol, solstícios e equinócios), no browser. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const nf = (n, d = 0) => n == null || !Number.isFinite(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const R2D = 180 / Math.PI, D2R = Math.PI / 180, DAY = 86400e3, TZ = 'Europe/Lisbon';
  const LIS = { lat: 38.7223, lon: -9.1393 };

  // ---------- ponto subsolar e terminador ----------
  function subsolar(t) {
    const A = window.Astronomy, time = A.MakeTime(t);
    const eq = A.Equator('Sun', time, new A.Observer(0, 0, 0), true, true); // equador verdadeiro da data
    const gast = A.SiderealTime(time); // horas
    let lon = (eq.ra - gast) * 15; lon = ((lon + 540) % 360) - 180;
    return { lat: eq.dec, lon };
  }
  function nightPolygon(t) {
    const s = subsolar(t), dec = s.lat * D2R, pts = [];
    for (let lon = -180; lon <= 180; lon += 2) {
      const H = (lon - s.lon) * D2R; // ângulo horário do Sol visto dessa longitude
      const lat = Math.atan(-Math.cos(H) / Math.tan(dec || 1e-6)) * R2D;
      pts.push([lat, lon]);
    }
    const pole = s.lat > 0 ? -90 : 90; // a noite cobre o polo oposto ao Sol
    return { ring: [[pole, -180], ...pts, [pole, 180]], sun: s };
  }
  let nightL = null, sunM = null, timer = null;
  function drawNight() {
    const pn = window.__COSMOS_PN; if (!pn?.map || !window.L) return;
    nightL?.remove(); sunM?.remove(); nightL = sunM = null;
    if (!$('pnNight')?.checked) { clearInterval(timer); return; }
    const t = new Date(), { ring, sun } = nightPolygon(t);
    const rings = [-360, 0, 360].map((o) => ring.map(([a, b]) => [a, b + o])); // cópias para o mapa a deslizar
    nightL = L.polygon(rings, { stroke: true, color: '#7bb4e3', weight: 1, fillColor: '#000814', fillOpacity: 0.45, interactive: false }).addTo(pn.map);
    sunM = L.circleMarker([sun.lat, sun.lon], { radius: 7, color: '#ffd27a', fillColor: '#ffd27a', fillOpacity: 1 }).bindTooltip(`Sol a pique: ${nf(Math.abs(sun.lat), 1)}° ${sun.lat >= 0 ? 'N' : 'S'}, ${nf(Math.abs(sun.lon), 1)}° ${sun.lon >= 0 ? 'E' : 'O'}`).addTo(pn.map);
    const note = $('pnNightNote') || Object.assign(document.createElement('p'), { id: 'pnNightNote', className: 'sky-note' });
    note.textContent = `Sombra da noite calculada para agora (${t.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: TZ })} em Portugal), atualizada a cada minuto; o ponto amarelo é onde o Sol está a pique. As imagens de satélite são do dia escolhido e não mudam com a hora.`;
    $('pnInfo').after(note);
    clearInterval(timer); timer = setInterval(drawNight, 60e3);
  }

  // ---------- estações ----------
  function dayLen(dec, lat) { // horas de Sol (com refração e raio do disco: −0,833°)
    const c = (Math.sin(-0.833 * D2R) - Math.sin(lat * D2R) * Math.sin(dec * D2R)) / (Math.cos(lat * D2R) * Math.cos(dec * D2R));
    return c <= -1 ? 24 : c >= 1 ? 0 : 2 * Math.acos(c) * R2D / 15;
  }
  const decOf = (t) => { const A = window.Astronomy; return A.Equator('Sun', A.MakeTime(t), new A.Observer(0, 0, 0), true, true).dec; };
  const hhmm = (h) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')} min`;
  let SEA = null;
  function seasonsInit() {
    const box = $('seasons'); if (!box || box.dataset.on || !window.Astronomy) return; box.dataset.on = '1';
    const A = window.Astronomy, y = new Date().getUTCFullYear(), S = A.Seasons(y);
    const marks = [['Equinócio de março', S.mar_equinox.date], ['Solstício de junho', S.jun_solstice.date], ['Equinócio de setembro', S.sep_equinox.date], ['Solstício de dezembro', S.dec_solstice.date]];
    const rot = A.Rotation_EQJ_ECL();
    const helio = (t) => { const v = A.RotateVector(rot, A.HelioVector('Earth', t)); return [v.x, v.y]; };
    const orbit = Array.from({ length: 73 }, (_, i) => helio(new Date(Date.UTC(y, 0, 1) + i * 5 * DAY)));
    const W = 420, C = 210, K = 170, P = ([x, yy]) => [C + x * K, C - yy * K];
    const year = Array.from({ length: 366 }, (_, i) => { const t = new Date(Date.UTC(y, 0, 1, 12) + i * DAY); const d = decOf(t); return { t: t.getTime(), dl: dayLen(d, LIS.lat), alt: 90 - LIS.lat + d }; });
    SEA = { y, marks, helio, orbit, P, W, C, year };
    box.innerHTML = `<div class="seas">
        <figure class="seas-orbit"><svg viewBox="0 0 ${W} ${W}" id="seasSvg" role="img" aria-label="Órbita da Terra vista de cima, com a posição na data escolhida"></svg>
          <figcaption>Órbita real da Terra vista de cima do polo norte da eclíptica: é quase um círculo (excentricidade 0,017). A linha curta mostra a direção para onde o eixo norte está inclinado, sempre a mesma no espaço.</figcaption></figure>
        <div class="seas-side">
          <label class="pn-date">Data <input type="range" id="seasDay" min="0" max="365" step="1" aria-describedby="seasDate"></label>
          <p class="seas-date" id="seasDate" aria-live="polite"></p>
          <div class="plan-row">${marks.map(([n, d], i) => `<button type="button" class="sky-city" data-seas="${i}">${n.split(' ')[0]} ${['mar', 'jun', 'set', 'dez'][i]}</button>`).join('')}<button type="button" class="sky-city" data-seas="hoje">Hoje</button></div>
          <svg viewBox="0 0 360 200" class="seas-globe" id="seasGlobe" role="img" aria-label="A Terra iluminada pelo Sol, com a latitude onde o Sol está a pique"></svg>
          <div class="metric-row" id="seasMetrics"></div>
        </div></div>
      <div class="wx-ch"><h3 class="cx-h3">Ao longo de ${y} em Lisboa</h3><div id="seasChart"></div></div>
      <p class="sky-note">Calculado no teu browser com o Astronomy Engine: posição da Terra, declinação do Sol, distância ao Sol e datas de ${y} dos equinócios e solstícios (hora de Portugal: ${marks.map(([n, d]) => `${n.toLowerCase()} a ${d.toLocaleString('pt-PT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: TZ })}`).join('; ')}). Duração do dia com refração atmosférica normal.</p>`;
    const inp = $('seasDay');
    const doy = (t) => Math.floor((t - Date.UTC(y, 0, 1)) / DAY);
    inp.value = Math.min(365, Math.max(0, doy(Date.now())));
    inp.addEventListener('input', () => seasRender(+inp.value));
    box.querySelectorAll('[data-seas]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.seas; inp.value = k === 'hoje' ? doy(Date.now()) : doy(marks[+k][1].getTime()); seasRender(+inp.value); }));
    window.CosmosChart?.time($('seasChart'), { unit: 'h', yMin: 8, yMax: 16, label: `Duração do dia em Lisboa em ${y}`, now: Date.now(), series: [{ name: 'Duração do dia (horas)', color: '#FFB577', unit: 'h', points: year.map((p) => [p.t, +p.dl.toFixed(2)]) }] });
    const el2 = document.createElement('div'); $('seasChart').append(el2);
    window.CosmosChart?.time(el2, { unit: '°', yMin: 20, yMax: 80, height: 200, label: `Altura do Sol ao meio-dia solar em Lisboa em ${y}`, now: Date.now(), series: [{ name: 'Altura do Sol ao meio-dia (graus)', color: '#7bb4e3', unit: '°', points: year.map((p) => [p.t, +p.alt.toFixed(1)]) }] });
    seasRender(+inp.value);
  }
  function seasRender(d) {
    const A = window.Astronomy, { y, marks, helio, orbit, P, W, C } = SEA;
    const t = new Date(Date.UTC(y, 0, 1, 12) + d * DAY);
    const e = helio(t), [ex, ey] = P(e), dec = decOf(t), dist = A.HelioDistance('Earth', A.MakeTime(t));
    // eixo: o polo norte inclina-se para a longitude eclíptica 90° (a direção da Terra para o Sol no solstício de junho)
    const ax = [ex, ey - 26];
    let svg = `<circle cx="${C}" cy="${C}" r="20" fill="#ffd27a"/><text x="${C}" y="${C + 36}" text-anchor="middle">Sol</text>`;
    svg += `<polyline points="${orbit.map((p) => P(p).map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="rgba(123,180,227,.35)"/>`;
    svg += marks.map(([n, md], i) => { const [x, yy] = P(helio(md)); return `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="3" fill="#9aa3b5"/><text x="${(x + (x > C ? -8 : 8)).toFixed(1)}" y="${(yy + (yy > C ? -8 : 16)).toFixed(1)}" text-anchor="${x > C + 40 ? 'end' : x < C - 40 ? 'start' : 'middle'}" class="seas-l">${n.split(' ')[0]} ${['mar', 'jun', 'set', 'dez'][i]}</text>`; }).join('');
    svg += `<line x1="${C}" y1="${C}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="rgba(255,210,122,.4)" stroke-dasharray="3 4"/>`;
    svg += `<line x1="${ex.toFixed(1)}" y1="${(ey + 12).toFixed(1)}" x2="${ax[0].toFixed(1)}" y2="${ax[1].toFixed(1)}" stroke="#e9eef6" stroke-width="2"/><text x="${(ax[0] + 6).toFixed(1)}" y="${(ax[1] + 4).toFixed(1)}" class="seas-l">N</text>`;
    svg += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="9" fill="#5b9be0" stroke="#fff" stroke-width="1"/>`;
    $('seasSvg').innerHTML = svg;
    // a Terra de lado, com o Sol à esquerda: latitude onde o Sol está a pique = declinação
    const gr = 70, gx = 150, gy = 100, tilt = 23.44;
    const lat = (l) => gy - gr * Math.sin(l * D2R);
    let g = `<defs><clipPath id="sgc"><circle cx="${gx}" cy="${gy}" r="${gr}"/></clipPath></defs>`;
    g += `<circle cx="${gx}" cy="${gy}" r="${gr}" fill="#0c1a2e"/><rect x="${gx - gr}" y="${gy - gr}" width="${gr}" height="${2 * gr}" fill="#2d5f9a" clip-path="url(#sgc)"/>`;
    g += [0, tilt, -tilt, 66.56, -66.56].map((l, i) => `<line x1="${gx - gr * Math.cos(l * D2R)}" x2="${gx + gr * Math.cos(l * D2R)}" y1="${lat(l)}" y2="${lat(l)}" stroke="rgba(255,255,255,${i ? 0.18 : 0.35})" ${i ? 'stroke-dasharray="3 3"' : ''}/>`).join('');
    g += `<line x1="8" x2="${gx - gr * Math.cos(dec * D2R)}" y1="${lat(dec)}" y2="${lat(dec)}" stroke="#ffd27a" stroke-width="2"/><circle cx="${gx - gr * Math.cos(dec * D2R)}" cy="${lat(dec)}" r="4" fill="#ffd27a"/>`;
    g += `<line x1="${gx - gr * Math.cos(LIS.lat * D2R)}" x2="${gx + gr * Math.cos(LIS.lat * D2R)}" y1="${lat(LIS.lat)}" y2="${lat(LIS.lat)}" stroke="#FFB577" stroke-width="1.5"/><text x="${gx + gr + 6}" y="${lat(LIS.lat) + 4}" class="seas-l">Lisboa 38,7° N</text>`;
    g += `<text x="10" y="${lat(dec) - 6}" class="seas-l" fill="#ffd27a">luz do Sol</text><text x="${gx + gr + 6}" y="${gy + 4}" class="seas-l">equador</text><text x="${gx + gr + 6}" y="${lat(tilt) + 4}" class="seas-l">trópico de Câncer</text>`;
    $('seasGlobe').innerHTML = g;
    $('seasDate').textContent = t.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
    const dl = dayLen(dec, LIS.lat);
    $('seasMetrics').innerHTML = `<div class="metric"><span class="metric-k">Sol a pique em</span><span class="metric-v">${nf(Math.abs(dec), 1)}° ${dec >= 0 ? 'N' : 'S'}</span><span class="metric-s">declinação do Sol</span></div>
      <div class="metric"><span class="metric-k">Dia em Lisboa</span><span class="metric-v">${hhmm(dl)}</span><span class="metric-s">noite: ${hhmm(24 - dl)}</span></div>
      <div class="metric"><span class="metric-k">Sol ao meio-dia</span><span class="metric-v">${nf(90 - LIS.lat + dec)}°</span><span class="metric-s">acima do horizonte em Lisboa</span></div>
      <div class="metric"><span class="metric-k">Distância ao Sol</span><span class="metric-v">${nf(dist * 149.5979, 2)} M km</span><span class="metric-s">${nf(dist, 4)} UA</span></div>`;
  }

  const init = () => { seasonsInit(); };
  document.addEventListener('change', (e) => { if (e.target.id === 'pnNight') drawNight(); });
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'planeta') init(); });
  const start = () => { if (location.hash.slice(1).split('/')[0] === 'planeta') init(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  window.__COSMOS_EARTH = { subsolar, nightPolygon, dayLen };
})();
