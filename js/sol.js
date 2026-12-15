/* COSMOS · Monitor solar e auroras: lê /data/space-weather.json (NOAA SWPC, NASA DONKI) e desenha no browser. */
(function () {
  'use strict';
  const out = document.getElementById('solOut'); if (!out) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const TZ = 'Europe/Lisbon';
  const dt = (s) => new Date(s).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const ago = (s) => { const h = (Date.now() - new Date(s)) / 3600e3; return h < 1 ? `há ${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `há ${Math.round(h)} h` : `há ${Math.round(h / 24)} dias`; };
  const loc = () => { let l = null; try { l = JSON.parse(localStorage.getItem('cosmos-planetas-local') || 'null'); } catch { /* ignora */ } return l && Number.isFinite(l.lat) ? l : { name: 'Lisboa', lat: 38.72, lon: -9.14 }; };
  const kpColor = (k) => k >= 7 ? 'var(--status-red)' : k >= 5 ? 'var(--corona)' : k >= 4 ? 'var(--status-amber)' : 'var(--status-green)';
  const G = ['Sem tempestade', 'G1 · fraca', 'G2 · moderada', 'G3 · forte', 'G4 · severa', 'G5 · extrema'];
  const R = ['Sem apagões de rádio', 'R1 · menor', 'R2 · moderado', 'R3 · forte', 'R4 · severo', 'R5 · extremo'];
  const S = ['Sem tempestade de radiação', 'S1 · menor', 'S2 · moderada', 'S3 · forte', 'S4 · severa', 'S5 · extrema'];

  function svgLine(series, { h = 160, yMin, yMax, color = '#7BB4E3', log = false, unit = '', bands = [], zero = false, label }) {
    const W = 640, P = { l: 46, r: 10, t: 10, b: 26 };
    const pts = series.filter((p) => p.v != null && isFinite(p.v) && (!log || p.v > 0));
    if (pts.length < 2) return '<p class="muted">Sem dados suficientes.</p>';
    const t0 = new Date(pts[0].t).getTime(), t1 = new Date(pts.at(-1).t).getTime();
    const f = (v) => log ? Math.log10(v) : v;
    const lo = yMin ?? Math.min(...pts.map((p) => f(p.v))), hi = yMax ?? Math.max(...pts.map((p) => f(p.v)));
    const X = (t) => P.l + (new Date(t).getTime() - t0) / Math.max(1, t1 - t0) * (W - P.l - P.r);
    const Y = (v) => P.t + (1 - (f(v) - lo) / Math.max(1e-9, hi - lo)) * (h - P.t - P.b);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
    const ticks = log ? bands.map((b) => b.v) : [lo, (lo + hi) / 2, hi];
    const grid = ticks.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#33374A" stroke-width="1"/><text x="${P.l - 6}" y="${(Y(v) + 4).toFixed(1)}" fill="#A39D90" font-size="10" text-anchor="end">${log ? (bands.find((b) => b.v === v)?.l || '') : nf(v, Math.abs(hi - lo) < 10 ? 1 : 0)}</text>`).join('');
    const zl = zero && lo < 0 && hi > 0 ? `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="#E8975E" stroke-dasharray="4 4"/>` : '';
    const xt = [t0, (t0 + t1) / 2, t1].map((t, i) => `<text x="${X(t).toFixed(1)}" y="${h - 6}" fill="#A39D90" font-size="10" text-anchor="${['start', 'middle', 'end'][i]}">${new Date(t).toLocaleString('pt-PT', { day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ })}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${h}" class="chart" role="img" aria-label="${esc(label)}">${grid}${zl}<path d="${d}" fill="none" stroke="${color}" stroke-width="2"/>${xt}</svg>`;
  }

  function kpBars(kp, fc) {
    const all = [...kp.map((x) => ({ ...x, f: false })), ...fc.map((x) => ({ ...x, f: true }))].slice(-40);
    const W = 640, h = 170, P = { l: 30, b: 26, t: 8 }, bw = (W - P.l - 10) / all.length;
    const Y = (v) => P.t + (1 - v / 9) * (h - P.t - P.b);
    const bars = all.map((x, i) => `<rect x="${(P.l + i * bw + 1).toFixed(1)}" y="${Y(x.kp).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(h - P.b - Y(x.kp)).toFixed(1)}" fill="${x.kp >= 7 ? '#E87D7D' : x.kp >= 5 ? '#E8975E' : x.kp >= 4 ? '#E8C87D' : '#7DE8B4'}" opacity="${x.f ? 0.45 : 1}"><title>${dt(x.time)}: Kp ${nf(x.kp, 2)}${x.f ? ' (previsão)' : ''}</title></rect>`).join('');
    const grid = [0, 3, 5, 7, 9].map((v) => `<line x1="${P.l}" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" stroke="#33374A"/><text x="${P.l - 6}" y="${Y(v) + 4}" fill="#A39D90" font-size="10" text-anchor="end">${v}</text>`).join('');
    const nowX = P.l + kp.slice(-40).length * bw;
    return `<svg viewBox="0 0 ${W} ${h}" class="chart" role="img" aria-label="Índice Kp das últimas horas e previsão">${grid}${bars}${fc.length ? `<line x1="${nowX}" x2="${nowX}" y1="${P.t}" y2="${h - P.b}" stroke="#F2ECE0" stroke-dasharray="3 3"/><text x="${nowX + 4}" y="${P.t + 10}" fill="#F2ECE0" font-size="10">previsão →</text>` : ''}</svg>
      <p class="muted">Barras cheias: medido. Barras claras: previsão da NOAA. Verde abaixo de 4, amarelo 4, laranja 5–6 (tempestade), vermelho 7 ou mais.</p>`;
  }

  function auroraFor(a, L) {
    if (!a?.points?.length) return null;
    let best = 0;
    for (const [lon, lat, v] of a.points) if (Math.abs(lat - L.lat) <= 1.5 && Math.abs(((lon - L.lon + 540) % 360) - 180) <= 2) best = Math.max(best, v);
    return best;
  }

  const getJ = (u) => (window.cosmosFetch || fetch)(u, {}, 20000).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  Promise.all([getJ('/data/space-weather.json'), getJ('/data/aurora.json').catch(() => null)]).then(([d, au]) => {
    window.__COSMOS_AURORA = au;
    const last = d.kp?.at(-1), L = loc();
    const stale = d._meta?.fetched_at && (Date.now() - new Date(d._meta.fetched_at)) > 8 * 3600e3;
    const fcMax = (d.forecast || []).reduce((m, x) => Math.max(m, x.kp), 0);
    const sc = d.scales || {};
    // a grelha da aurora vem num ficheiro à parte (data/aurora.json); compatível com o formato antigo (points dentro de space-weather)
    const auroraHere = auroraFor(d.aurora?.points ? d.aurora : (window.__COSMOS_AURORA || null), L);
    const w = d.wind || [], wl = w.filter((x) => x.speed != null).at(-1), bl = w.filter((x) => x.bz != null).at(-1);
    const flares = d.flares || [], big = flares.filter((f) => /^[MX]/.test(f.cls));
    const xr = d.xray || [], xl = xr.at(-1);
    const cls = (f) => f >= 1e-4 ? 'X' + nf(f / 1e-4, 1) : f >= 1e-5 ? 'M' + nf(f / 1e-5, 1) : f >= 1e-6 ? 'C' + nf(f / 1e-6, 1) : f >= 1e-7 ? 'B' + nf(f / 1e-7, 1) : 'A' + nf(f / 1e-8, 1);
    out.innerHTML = `
      ${stale ? `<p class="status status-warn">Dados com mais de 8 horas (${ago(d._meta.fetched_at)}): a recolha pode ter falhado. Valores abaixo são os últimos conhecidos.</p>` : ''}
      <div class="kpi-row">
        <div class="kpi"><span class="kpi-l">Kp agora</span><span class="kpi-v" style="color:${kpColor(last?.kp ?? 0)}">${last ? nf(last.kp, 1) : '—'}</span><span class="kpi-s">${last ? dt(last.time) : ''}</span></div>
        <div class="kpi"><span class="kpi-l">Kp máximo previsto</span><span class="kpi-v" style="color:${kpColor(fcMax)}">${d.forecast?.length ? nf(fcMax, 1) : '—'}</span><span class="kpi-s">próximos 3 dias</span></div>
        <div class="kpi"><span class="kpi-l">Vento solar</span><span class="kpi-v">${wl ? nf(wl.speed) : '—'}</span><span class="kpi-s">km/s${wl ? ' · ' + nf(wl.density, 1) + ' partículas/cm³' : ''}</span></div>
        <div class="kpi"><span class="kpi-l">Bz (campo magnético)</span><span class="kpi-v" style="color:${bl && bl.bz < -5 ? '#E8975E' : 'inherit'}">${bl ? nf(bl.bz, 1) : '—'}</span><span class="kpi-s">nT${bl ? (bl.bz < 0 ? ' · para sul (favorece auroras)' : ' · para norte') : ''}</span></div>
        <div class="kpi"><span class="kpi-l">Raios X</span><span class="kpi-v">${xl ? cls(xl.flux) : '—'}</span><span class="kpi-s">classe atual · GOES</span></div>
      </div>
      <section class="block"><h2>Escalas NOAA <span class="badge badge-per">medido</span></h2><dl class="facts">
        <div><dt>Tempestade geomagnética</dt><dd>Agora: ${G[sc.current?.G ?? 0]} · próximas 24 h: ${G[sc.next24h?.G ?? 0]}</dd></div>
        <div><dt>Apagões de rádio</dt><dd>Agora: ${R[sc.current?.R ?? 0]} · próximas 24 h: ${R[sc.next24h?.R ?? 0]}</dd></div>
        <div><dt>Radiação solar</dt><dd>Agora: ${S[sc.current?.S ?? 0]} · próximas 24 h: ${S[sc.next24h?.S ?? 0]}</dd></div></dl></section>
      <section class="block"><h2>Índice Kp <span class="badge badge-per">medido</span> <span class="badge badge-prev">previsão</span></h2>${kpBars(d.kp || [], d.forecast || [])}</section>
      <section class="block"><h2>Auroras <span class="badge badge-prev">previsão</span></h2>
        ${d.aurora ? `<p>Previsão OVATION da NOAA para ${d.aurora.forecast ? dt(d.aurora.forecast) : 'os próximos 30 a 90 minutos'}.
          Probabilidade no local escolhido (<strong>${esc(L.name)}</strong>): <strong>${auroraHere ? nf(auroraHere) + ' %' : 'menos de 3 %'}</strong>.
          ${d.aurora.south_edge_eu_lat != null ? `Sobre a Europa ocidental, a oval com 10 % ou mais chega hoje até cerca de ${nf(d.aurora.south_edge_eu_lat)}° N (Portugal continental fica entre 37° e 42° N).` : 'Sobre a Europa ocidental não há probabilidade relevante.'}</p>
          <p class="muted">${(auroraHere || 0) >= 10 ? 'Há alguma probabilidade: procura um sítio escuro com o horizonte norte livre e usa a câmara do telemóvel, que capta melhor o vermelho do que os olhos.' : 'Não há condições previstas para ver auroras neste local. Não confies em alertas genéricos: a probabilidade acima é a que conta.'}</p>`
          : '<p class="muted">Previsão de auroras indisponível nesta recolha.</p>'}</section>
      <div class="grid2">
        <section class="block"><h2>Velocidade do vento solar <span class="badge badge-per">medido</span></h2>${svgLine(w.map((x) => ({ t: x.time, v: x.speed })), { color: '#E8975E', label: 'Velocidade do vento solar nas últimas 24 horas' })}<p class="muted">km/s, médias de 30 min, satélite DSCOVR no ponto L1.</p></section>
        <section class="block"><h2>Componente Bz <span class="badge badge-per">medido</span></h2>${svgLine(w.map((x) => ({ t: x.time, v: x.bz })), { color: '#7BB4E3', zero: true, label: 'Componente Bz do campo magnético interplanetário' })}<p class="muted">nT. Abaixo da linha tracejada (negativo) o campo liga-se melhor ao da Terra.</p></section>
      </div>
      <section class="block"><h2>Fluxo de raios X do Sol <span class="badge badge-per">medido</span></h2>${svgLine(xr.map((x) => ({ t: x.time, v: x.flux })), { log: true, yMin: -8.5, yMax: -3, color: '#FFD27A', label: 'Fluxo de raios X do satélite GOES nas últimas 24 horas', bands: [{ v: 1e-8, l: 'A' }, { v: 1e-7, l: 'B' }, { v: 1e-6, l: 'C' }, { v: 1e-5, l: 'M' }, { v: 1e-4, l: 'X' }] })}
        <h3 class="sub-h">Erupções dos últimos 7 dias</h3>${flares.length ? `<p>${flares.length} erupç${flares.length === 1 ? 'ão registada' : 'ões registadas'}, ${big.length} de classe M ou X.</p><div class="tbl-wrap" tabindex="0" role="region" aria-label="Erupções solares"><table class="tbl"><thead><tr><th scope="col">Máximo</th><th scope="col">Classe</th><th scope="col">Início</th><th scope="col">Fim</th></tr></thead><tbody>${flares.slice(0, 12).map((f) => `<tr><th scope="row">${dt(f.max)}</th><td><strong style="color:${/^X/.test(f.cls) ? '#E87D7D' : /^M/.test(f.cls) ? '#E8975E' : 'inherit'}">${esc(f.cls)}</strong></td><td>${f.begin ? dt(f.begin) : '—'}</td><td>${f.end ? dt(f.end) : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Sem erupções registadas nesta recolha.</p>'}</section>
      <section class="block"><h2>Ejeções de massa coronal (10 dias) <span class="badge badge-per">NASA DONKI</span></h2>${d.cmes?.length ? `<ul class="links">${d.cmes.slice(0, 10).map((c) => `<li><strong>${dt(c.start)}</strong>${c.speed ? ` · ${nf(c.speed)} km/s` : ''}${c.source ? ` · origem ${esc(c.source)}` : ''}${c.earth ? ' · <span style="color:#E8975E">com componente na direção da Terra</span>' : ''}${c.link ? ` · <a href="${esc(c.link)}" target="_blank" rel="noopener">análise</a>` : ''}</li>`).join('')}</ul><p class="muted">"Na direção da Terra" segue os modelos WSA-ENLIL da NASA; o impacto real só se confirma quando a nuvem chega ao satélite DSCOVR.</p>` : d.cmes ? '<p class="muted">Nenhuma ejeção de massa coronal registada nos últimos 10 dias.</p>' : '<p class="muted">Lista de ejeções indisponível nesta recolha.</p>'}</section>
      <p class="muted">Recolhido ${d._meta?.fetched_at ? ago(d._meta.fetched_at) : '—'} (${d._meta?.fetched_at ? dt(d._meta.fetched_at) : ''}).</p>`;
  }).catch(() => { out.innerHTML = '<p class="status status-warn">Não foi possível carregar os dados de clima espacial. Tenta mais tarde.</p>'; });
})();
