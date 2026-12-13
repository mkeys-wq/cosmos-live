/* COSMOS · Constelações: catálogo das 88 constelações da UAI, carta de cada uma e "o que consigo ver esta noite".
   Dados: data/curated/constelacoes.json (d3-celestial BSD-3 + HYG 4.1 CC BY-SA 4.0), gerado por scripts/dados/constelacoes.py.
   Cálculos de posição: Astronomy Engine (precessão J2000 → data, refração normal), no browser.
   Também expõe window.CosmosSkyMini, a carta circular do céu de agora usada na página inicial. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => n == null || Number.isNaN(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const LOC_KEY = 'cosmos-planetas-local';
  const DIR16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const dir16 = (az) => DIR16[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const HEMI = { N: 'Norte', S: 'Sul', E: 'Equatorial' };
  const PTVIS = { total: 'Visível por inteiro em Portugal', parcial: 'Só em parte acima do horizonte em Portugal', nunca: 'Nunca visível em Portugal continental' };
  const D2R = Math.PI / 180;

  let DATA = null, F = null, BYCON = null, loading = null;
  const ST = { q: '', hemi: '', season: '', vis: '', sort: 'name', cur: null, view: null, time: new Date(), live: true, sel: null };

  function readLoc() {
    let s = null; try { s = JSON.parse(localStorage.getItem(LOC_KEY) || 'null'); } catch { /* sem armazenamento */ }
    return s && Number.isFinite(s.lat) ? s : { name: 'Lisboa, Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' };
  }
  const hm = (d, tz) => d ? d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '—';
  function tzOffsetMin(date, tz) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(date).filter((x) => x.type !== 'literal').map((x) => [x.type, +x.value]));
    return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - date.getTime()) / 60000;
  }
  const toLocalInput = (d, tz) => new Date(d.getTime() + tzOffsetMin(d, tz) * 60000).toISOString().slice(0, 16);
  const fromLocalInput = (s, tz) => { let t = Date.parse(s + ':00Z'); for (let i = 0; i < 2; i++) t = Date.parse(s + ':00Z') - tzOffsetMin(new Date(t), tz) * 60000; return new Date(t); };

  async function load() {
    if (DATA) return DATA;
    if (!loading) loading = (async () => {
      const r = await (window.cosmosFetch ? window.cosmosFetch('data/curated/constelacoes.json', {}, 20000) : fetch('data/curated/constelacoes.json'));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      F = Object.fromEntries(d._meta.star_fields.map((k, i) => [k, i]));
      BYCON = {};
      d.stars.forEach((s, i) => { (BYCON[s[F.con]] ||= []).push(i); });
      DATA = d; return d;
    })().catch((e) => { loading = null; throw e; });
    return loading;
  }
  const star = (i) => { const s = DATA.stars[i]; return { i, ra: s[F.ra], dec: s[F.dec], mag: s[F.mag], bv: s[F.bv], con: s[F.con], name: s[F.name], bayer: s[F.bayer], flam: s[F.flam], ly: s[F.ly], sp: s[F.sp], hip: s[F.hip] }; };
  const conById = (id) => DATA.constellations.find((c) => c.id === id);
  const desig = (s, c) => s.bayer ? `${s.bayer} ${c ? c.gen : ''}`.trim() : s.flam ? `${s.flam} ${c ? c.gen : ''}`.trim() : s.hip ? `HIP ${s.hip}` : '';
  const starLabel = (s) => s.name || desig(s, conById(s.con));
  function starColor(bv) {
    if (bv == null) return '#fff8ec';
    if (bv < 0) return '#bcd0ff'; if (bv < 0.3) return '#e6ecff'; if (bv < 0.6) return '#fff8ec'; if (bv < 1.0) return '#ffe8c4'; if (bv < 1.4) return '#ffd2a0'; return '#ffb88a';
  }
  const colorName = (bv) => bv == null ? '' : bv < 0 ? 'azulada' : bv < 0.3 ? 'branca' : bv < 0.6 ? 'branco-amarelada' : bv < 1.0 ? 'amarela' : bv < 1.4 ? 'alaranjada' : 'avermelhada';
  const lyText = (ly) => ly == null ? 'desconhecida' : ly < 100 ? `${nf(ly)} anos-luz` : ly < 1500 ? `cerca de ${nf(Math.round(ly / 10) * 10)} anos-luz` : `cerca de ${nf(Math.round(ly / 100) * 100)} anos-luz (incerta)`;

  // ---------- projeção estereográfica (norte em cima, este à esquerda, como se vê no céu) ----------
  function stereo(ra0, dec0) {
    const a0 = ra0 * D2R, d0 = dec0 * D2R, sd0 = Math.sin(d0), cd0 = Math.cos(d0);
    return (ra, dec) => {
      const a = ra * D2R, d = dec * D2R, cd = Math.cos(d), sd = Math.sin(d), ca = Math.cos(a - a0);
      const k = 2 / (1 + sd0 * sd + cd0 * cd * ca);
      return [-k * cd * Math.sin(a - a0), -k * (cd0 * sd - sd0 * cd * ca)];
    };
  }
  // fronteiras: as arestas ao longo de paralelos são curvas; subdividir as longas
  function densify(poly) {
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length]; out.push(p);
      const da = ((q[0] - p[0] + 540) % 360) - 180, dd = q[1] - p[1];
      const n = Math.ceil(Math.max(Math.abs(da), Math.abs(dd)) / 2);
      for (let k = 1; k < n; k++) out.push([p[0] + da * k / n, p[1] + dd * k / n]);
    });
    return out;
  }
  const rmag = (m, scale = 1) => Math.max(0.6, (5.6 - m) * 0.9) * scale;

  // ---------- carta de uma constelação (SVG) ----------
  function chartSVG(c, { size = 600, mini = false, maxMag = 6, labels = true } = {}) {
    const P = stereo(c.ra, c.dec);
    const bpts = c.bounds.map((pl) => densify(pl).map(([a, d]) => P(a, d)));
    let xs = bpts.flat().map((p) => p[0]), ys = bpts.flat().map((p) => p[1]);
    let minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
    const pad = Math.max(maxx - minx, maxy - miny) * (mini ? 0.04 : 0.08);
    minx -= pad; maxx += pad; miny -= pad; maxy += pad;
    const span = Math.max(maxx - minx, maxy - miny), sc = size / span;
    const ox = (minx + maxx) / 2, oy = (miny + maxy) / 2;
    const X = ([x, y]) => [(x - ox) * sc + size / 2, (y - oy) * sc + size / 2];
    const inView = ([x, y]) => x > -20 && y > -20 && x < size + 20 && y < size + 20;
    const f = (n) => n.toFixed(1);
    let svg = '';
    if (!mini) {
      // grelha de coordenadas equatoriais
      const g = [];
      for (let d = -80; d <= 80; d += 10) { const pts = []; for (let a = 0; a <= 360; a += 3) { const p = X(P(a, d)); if (Math.abs(a - c.ra) % 360 < 120 || Math.abs(a - c.ra) % 360 > 240) pts.push(p); } if (pts.length > 1) g.push(`<polyline points="${pts.map((p) => p.map(f).join(',')).join(' ')}"/>`); }
      for (let a = 0; a < 360; a += 15) { const pts = []; for (let d = -88; d <= 88; d += 2) pts.push(X(P(a, d))); g.push(`<polyline points="${pts.map((p) => p.map(f).join(',')).join(' ')}"/>`); }
      svg += `<g class="cx-eqgrid" aria-hidden="true">${g.join('')}</g>`;
      // estrelas vizinhas (outras constelações), ténues
      const near = [];
      DATA.stars.forEach((s, i) => { if (s[F.con] === c.id || s[F.mag] > 5) return; const p = X(P(s[F.ra], s[F.dec])); if (inView(p)) near.push(`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(rmag(s[F.mag], 0.7))}"/>`); });
      svg += `<g class="cx-near" aria-hidden="true">${near.join('')}</g>`;
    }
    svg += `<g class="cx-bound" aria-hidden="true">${bpts.map((pl) => `<polygon points="${pl.map((p) => X(p).map(f).join(',')).join(' ')}"/>`).join('')}</g>`;
    svg += `<g class="cx-lines" aria-hidden="true">${c.lines.map((seg) => `<polyline points="${seg.map(([a, d]) => X(P(a, d)).map(f).join(',')).join(' ')}"/>`).join('')}</g>`;
    if (!mini) {
      const ms = DATA.messier.filter((m) => m.con === c.id);
      svg += `<g class="cx-dso">${ms.map((m) => { const [x, y] = X(P(m.ra, m.dec)); return `<g class="cx-pick" data-m="${esc(m.id)}" tabindex="-1"><rect x="${f(x - 6)}" y="${f(y - 6)}" width="12" height="12" rx="2"/><text x="${f(x + 9)}" y="${f(y + 4)}">${esc(m.id)}</text></g>`; }).join('')}</g>`;
    }
    const own = (BYCON[c.id] || []).map(star).filter((s) => s.mag <= maxMag);
    svg += `<g class="cx-stars">${own.map((s) => { const [x, y] = X(P(s.ra, s.dec)); const r = rmag(s.mag, mini ? 0.8 : 1.15); return `<circle class="${mini ? '' : 'cx-pick'}" data-s="${s.i}" cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${starColor(s.bv)}"/>`; }).join('')}</g>`;
    if (!mini && labels) {
      const lab = own.filter((s) => s.mag <= 4.6 && (s.bayer || s.name)).map((s) => { const [x, y] = X(P(s.ra, s.dec)); const r = rmag(s.mag, 1.15); return `<text x="${f(x + r + 3)}" y="${f(y - r - 1)}" class="${s.name && s.mag < 3 ? 'cx-name' : ''}">${esc(s.name && s.mag < 3 ? s.name : s.bayer)}</text>`; });
      svg += `<g class="cx-labels" aria-hidden="true">${lab.join('')}</g>`;
    }
    return { svg, size };
  }

  // ---------- visibilidade esta noite ----------
  function horizonFn(time, loc) {
    const A = window.Astronomy; const t = A.MakeTime(time);
    const rot = A.Rotation_EQJ_HOR(t, new A.Observer(loc.lat, loc.lon, 0));
    return (ra, dec) => { const h = A.HorizonFromVector(A.RotateVector(rot, A.VectorFromSphere(new A.Spherical(dec, ra, 1), t)), 'normal'); return [h.lat, h.lon]; };
  }
  function darkWindow(time, loc) {
    // noite que contém `time` (ou a próxima): fim do crepúsculo náutico (Sol a −12°) até ao início do seguinte
    const A = window.Astronomy; const obs = new A.Observer(loc.lat, loc.lon, 0);
    const sunAlt = (d) => { const t = A.MakeTime(d); const e = A.Equator('Sun', t, obs, true, true); return A.Horizon(t, obs, e.ra, e.dec, 'normal').altitude; };
    let start;
    if (sunAlt(time) < -12) {
      const prev = A.SearchAltitude('Sun', obs, -1, A.MakeTime(new Date(time.getTime() - 86400e3)), 1, -12);
      start = prev && prev.date < time ? prev.date : new Date(time.getTime() - 3600e3);
    } else {
      const s = A.SearchAltitude('Sun', obs, -1, A.MakeTime(time), 1, -12); start = s ? s.date : null;
    }
    if (!start) return null; // Sol nunca desce a −12° (verão em latitudes altas)
    const e = A.SearchAltitude('Sun', obs, +1, A.MakeTime(start), 1, -12);
    return { start, end: e ? e.date : new Date(start.getTime() + 8 * 3600e3), astro: sunAlt(time) < -18 };
  }
  function tonight(time, loc) {
    const win = darkWindow(time, loc);
    const t0 = win && time > win.start && time < win.end ? time : win ? win.start : time;
    const end = win ? win.end : new Date(t0.getTime() + 6 * 3600e3);
    const samples = []; for (let t = t0.getTime(); t <= end.getTime(); t += 20 * 60e3) samples.push(new Date(t));
    const fns = samples.map((d) => horizonFn(d, loc));
    const now = horizonFn(t0, loc);
    const later = horizonFn(new Date(t0.getTime() + 15 * 60e3), loc);
    const circum = 90 - Math.abs(loc.lat);
    const rows = DATA.constellations.map((c) => {
      const [alt, az] = now(c.ra, c.dec), [alt2] = later(c.ra, c.dec);
      const alts = fns.map((fn) => fn(c.ra, c.dec)[0]);
      let mi = 0; alts.forEach((a, i) => { if (a > alts[mi]) mi = i; });
      const setIdx = alts.findIndex((a, i) => i > 0 && a < 10 && alts[i - 1] >= 10);
      const riseIdx = alts.findIndex((a, i) => i > 0 && a >= 20 && alts[i - 1] < 20);
      const isCirc = loc.lat >= 0 ? c.dec > circum : c.dec < -circum;
      let group;
      if (alt >= 20) group = 'agora';
      else if (alt2 > alt && Math.max(...alts) >= 20) group = 'nascer';
      else if (alt >= 0 && alt2 <= alt) group = 'por';
      else group = Math.max(...alts) >= 20 ? 'nascer' : 'nao';
      return { c, alt, az, rising: alt2 > alt, best: samples[mi], bestAlt: alts[mi], set: setIdx > 0 ? samples[setIdx] : null, rise: riseIdx > 0 ? samples[riseIdx] : null, circ: isCirc, group };
    });
    const stars = DATA.stars.filter((s) => s[F.mag] <= 1.6).map((s, i) => { const st = star(DATA.stars.indexOf(s)); const [alt, az] = now(st.ra, st.dec); return { ...st, alt, az }; }).filter((s) => s.alt > 10 && starLabel(s)).sort((a, b) => a.mag - b.mag)
      .filter((s, i, arr) => !arr.slice(0, i).some((o) => Math.abs(o.ra - s.ra) + Math.abs(o.dec - s.dec) < 0.1)).slice(0, 8); // sem componentes duplicadas de estrelas duplas
    return { win, t0, rows, stars };
  }

  // ---------- carta circular do céu (mini planisfério) ----------
  function skyDiskSVG(time, loc, { size = 420, highlight = null, labels = true, labelIds = null, label = '' } = {}) {
    const hz = horizonFn(time, loc), R = size / 2 - 14, C = size / 2;
    const P = (alt, az) => { const r = R * (90 - alt) / 90, th = az * D2R; return [C - r * Math.sin(th), C - r * Math.cos(th)]; }; // N em cima, E à esquerda
    const f = (n) => n.toFixed(1);
    let s = `<circle class="sd-sky" cx="${C}" cy="${C}" r="${R}"/>`;
    s += `<g class="sd-grid" aria-hidden="true">${[30, 60].map((a) => `<circle cx="${C}" cy="${C}" r="${f(R * (90 - a) / 90)}"/>`).join('')}</g>`;
    const lines = [];
    for (const c of DATA.constellations) {
      const hl = highlight && highlight.includes(c.id);
      for (const seg of c.lines) {
        const pts = seg.map(([a, d]) => hz(a, d));
        let run = [];
        const flush = () => { if (run.length > 1) lines.push(`<polyline class="${hl ? 'hl' : ''}" points="${run.join(' ')}"/>`); run = []; };
        pts.forEach(([alt, az]) => { if (alt > -1) run.push(P(Math.max(alt, 0), az).map(f).join(',')); else flush(); });
        flush();
      }
    }
    s += `<g class="sd-lines" aria-hidden="true">${lines.join('')}</g>`;
    const dots = [];
    DATA.stars.forEach((st) => { if (st[F.mag] > 4.6) return; const [alt, az] = hz(st[F.ra], st[F.dec]); if (alt < 0) return; const [x, y] = P(alt, az); dots.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(rmag(st[F.mag], size / 900))}" fill="${starColor(st[F.bv])}"/>`); });
    s += `<g class="sd-stars" aria-hidden="true">${dots.join('')}</g>`;
    if (labels) {
      const lab = [];
      for (const c of DATA.constellations) { if (labelIds ? !labelIds.includes(c.id) : c.rank > 2 && !(highlight && highlight.includes(c.id))) continue; const [alt, az] = hz(c.ra, c.dec); if (alt < 8) continue; const [x, y] = P(alt, az); lab.push(`<text x="${f(x)}" y="${f(y)}" class="${highlight && highlight.includes(c.id) ? 'hl' : ''}">${esc(c.name)}</text>`); }
      s += `<g class="sd-labels" aria-hidden="true">${lab.join('')}</g>`;
    }
    s += `<g class="sd-card" aria-hidden="true">${[['N', 0], ['E', 90], ['S', 180], ['O', 270]].map(([n, az]) => { const [x, y] = P(-6, az); return `<text x="${f(x)}" y="${f(y + 4)}">${n}</text>`; }).join('')}</g>`;
    return `<svg viewBox="0 0 ${size} ${size}" class="sky-disk" role="img" aria-label="${esc(label || 'Carta do céu calculada para ' + loc.name)}">${s}</svg>`;
  }

  // ======================================================================== página
  const listItem = (r, tz) => {
    const c = r.c;
    const when = r.group === 'agora' ? (r.set ? `põe-se cerca das ${hm(r.set, tz)}` : r.circ ? 'circumpolar: não se põe' : 'visível toda a noite')
      : r.group === 'nascer' ? `melhor às ${hm(r.best, tz)} (${nf(r.bestAlt)}°)` : r.group === 'por' ? `baixa a ${dir16(r.az)}, a pôr-se` : '';
    return `<li><button type="button" class="cx-open" data-c="${c.id}"><strong>${esc(c.name)}</strong> <span class="muted">${esc(c.id)}</span></button>
      <span class="cx-pos">${r.alt >= 0 ? `${dir16(r.az)} · ${nf(r.alt)}°` : 'abaixo do horizonte'}</span><span class="cx-when">${esc(when)}</span></li>`;
  };
  function renderTonight() {
    const box = $('cxTonight'); if (!box || !DATA) return;
    if (!window.Astronomy) { box.innerHTML = '<div class="home-empty">O motor de cálculo astronómico não carregou. Recarrega a página.</div>'; return; }
    const loc = readLoc(), tz = loc.tz || 'UTC';
    if (ST.live) ST.time = new Date();
    $('cxLoc').textContent = loc.name;
    $('cxTime').value = toLocalInput(ST.time, tz);
    const T = tonight(ST.time, loc);
    const g = (k) => T.rows.filter((r) => r.group === k).sort((a, b) => k === 'agora' ? b.alt - a.alt : a.best - b.best);
    const agora = g('agora'), nascer = g('nascer'), por = g('por'), nao = g('nao');
    const atTime = T.t0.getTime() !== ST.time.getTime();
    const head = T.win
      ? `<p class="cx-note">${atTime ? `Ainda é dia ou crepúsculo às ${hm(ST.time, tz)}: os cálculos são para o início da noite, <strong>${hm(T.t0, tz)}</strong>.` : `Posições às <strong>${hm(T.t0, tz)}</strong>.`} Noite escura (Sol abaixo de −12°) das ${hm(T.win.start, tz)} às ${hm(T.win.end, tz)} · ${esc(loc.name)}.</p>`
      : '<p class="cx-note">Nesta data o Sol não desce abaixo de −12° neste local: o céu nunca fica bem escuro.</p>';
    box.innerHTML = `${head}
      <div class="cx-tonight-grid">
        <figure class="cx-disk">${skyDiskSVG(T.t0, loc, { size: 440, highlight: agora.map((r) => r.c.id), labelIds: agora.slice(0, 14).map((r) => r.c.id), label: `O céu às ${hm(T.t0, tz)} em ${loc.name}. Bem visíveis: ${agora.map((r) => r.c.name).join(', ') || 'nenhuma'}.` })}
          <figcaption>O céu às ${hm(T.t0, tz)}: o centro é o ponto por cima da tua cabeça e o círculo é o horizonte. Norte em cima, este à esquerda, como num mapa do céu seguro sobre a cabeça. Linhas destacadas: constelações bem visíveis.</figcaption></figure>
        <div class="cx-groups">
          <section><h3><span class="cx-dot ok"></span>Bem visíveis agora <span class="muted">(${agora.length})</span></h3><ul class="cx-list">${agora.map((r) => listItem(r, tz)).join('') || '<li class="muted">Nenhuma acima de 20°.</li>'}</ul></section>
          <section><h3><span class="cx-dot up"></span>A nascer <span class="muted">(${nascer.length})</span></h3><ul class="cx-list">${nascer.map((r) => listItem(r, tz)).join('') || '<li class="muted">Nenhuma.</li>'}</ul></section>
          <section><h3><span class="cx-dot down"></span>A pôr-se <span class="muted">(${por.length})</span></h3><ul class="cx-list">${por.map((r) => listItem(r, tz)).join('') || '<li class="muted">Nenhuma.</li>'}</ul></section>
          <details><summary>Não visíveis esta noite (${nao.length})</summary><p class="muted">${nao.map((r) => esc(r.c.name)).join(', ')}.</p></details>
        </div>
      </div>
      <div class="metric-row">${T.stars.map((s) => `<div class="metric"><span class="metric-k">${esc(starLabel(s))}</span><span class="metric-v">${dir16(s.az)} · ${nf(s.alt)}°</span><span class="metric-s">magnitude ${nf(s.mag, 1)} · ${esc(conById(s.con)?.name || '')}</span></div>`).join('') || '<p class="muted">Nenhuma estrela de primeira grandeza acima de 10°.</p>'}</div>
      <p class="sky-note">Altura e direção do centro de cada constelação, calculadas no teu browser (Astronomy Engine, com refração). "Bem visível" quer dizer acima de 20°; perto do horizonte a poluição luminosa e a neblina escondem as estrelas mais fracas. Para as nuvens desta noite, vê o <a href="#observar" data-route="observar" data-anchor="planetas-mundo">planeador de observação</a>.</p>`;
  }

  function cardHTML(c) {
    const { svg } = chartSVG(c, { size: 180, mini: true, maxMag: 4.8 });
    return `<li class="cx-card"><button type="button" class="cx-open" data-c="${c.id}" aria-label="${esc(c.name)} (${esc(c.la)})">
      <svg viewBox="0 0 180 180" class="cx-mini" aria-hidden="true">${svg}</svg>
      <span class="cx-card-t">${esc(c.name)}</span><span class="cx-card-s">${esc(c.la)} · ${esc(c.id)}</span>
      <span class="cx-card-m">${MESES[c.month - 1]} · ${c.pt === 'nunca' ? 'não visível em PT' : HEMI[c.hemi]}</span></button></li>`;
  }
  function matches(c) {
    if (ST.hemi && c.hemi !== ST.hemi) return false;
    if (ST.season && c.season !== ST.season) return false;
    if (ST.vis && c.pt !== ST.vis) return false;
    if (!ST.q) return true;
    const q = ST.q.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const n = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    if (n(c.name).includes(q) || n(c.la).includes(q) || n(c.id) === q || n(c.gen).includes(q)) return true;
    return (BYCON[c.id] || []).some((i) => n(DATA.stars[i][F.name]).includes(q));
  }
  function renderCatalog() {
    const box = $('cxGrid'); if (!box || !DATA) return;
    let list = DATA.constellations.filter(matches);
    const sorts = { name: (a, b) => a.name.localeCompare(b.name, 'pt'), area: (a, b) => b.area - a.area, month: (a, b) => a.month - b.month || a.name.localeCompare(b.name, 'pt'),
      bright: (a, b) => (DATA.stars[a.brightest]?.[F.mag] ?? 9) - (DATA.stars[b.brightest]?.[F.mag] ?? 9) };
    list.sort(sorts[ST.sort] || sorts.name);
    $('cxCount').textContent = `${list.length} de 88 constelações`;
    const starHit = ST.q ? DATA.stars.findIndex((s) => s[F.name] && s[F.name].toLowerCase() === ST.q.toLowerCase()) : -1;
    $('cxHint').innerHTML = starHit >= 0 ? `${esc(DATA.stars[starHit][F.name])} pertence a <button type="button" class="cx-open linkish" data-c="${DATA.stars[starHit][F.con]}" data-s="${starHit}">${esc(conById(DATA.stars[starHit][F.con]).name)}</button>.` : '';
    box.innerHTML = list.map(cardHTML).join('') || '<li class="home-empty">Nenhuma constelação corresponde à pesquisa e aos filtros.</li>';
  }

  // ---------- vista de uma constelação ----------
  function openCon(id, starIdx) {
    const c = conById(id); if (!c) return;
    ST.cur = c; ST.sel = null;
    const det = $('cxDetail'); det.hidden = false;
    const { svg, size } = chartSVG(c, { size: 640 });
    ST.view = { x: 0, y: 0, w: size, h: size, size };
    const rank = [...DATA.constellations].sort((a, b) => b.area - a.area).findIndex((x) => x.id === c.id) + 1;
    const own = (BYCON[c.id] || []).map(star);
    const b = own[0];
    const idx = DATA.constellations.findIndex((x) => x.id === c.id), prev = DATA.constellations[(idx + 87) % 88], next = DATA.constellations[(idx + 1) % 88];
    const ms = DATA.messier.filter((m) => m.con === c.id);
    det.innerHTML = `
      <div class="cx-det-head"><div><span class="home-kicker">${esc(c.la)} · ${esc(c.id)} · genitivo ${esc(c.gen)}</span><h2 id="cxTitle" tabindex="-1">${esc(c.name)}</h2></div>
        <div class="cx-det-nav"><button type="button" class="sky-city cx-open" data-c="${prev.id}">← ${esc(prev.name)}</button><button type="button" class="sky-city cx-open" data-c="${next.id}">${esc(next.name)} →</button><button type="button" class="sky-city" id="cxClose">Fechar</button></div></div>
      <div class="cx-det-grid">
        <div class="cx-chart-wrap">
          <svg id="cxChart" class="cx-chart" viewBox="0 0 ${size} ${size}" role="img" aria-label="Carta de ${esc(c.name)}: ${own.length} estrelas até à magnitude 6, linhas da figura, fronteira oficial${ms.length ? ' e ' + ms.length + ' objetos Messier' : ''}.">${svg}</svg>
          <div class="cx-zoom" role="group" aria-label="Zoom da carta"><button type="button" class="sky-city" data-z="1.4" aria-label="Aproximar">+</button><button type="button" class="sky-city" data-z="0.714" aria-label="Afastar">−</button><button type="button" class="sky-city" data-z="0" aria-label="Repor vista" hidden>⟲</button></div>
          <p class="sky-note">Estrelas até à magnitude 6 (o limite do olho nu num céu escuro), com tamanho pelo brilho e cor pela temperatura. Linha tracejada: fronteira oficial da UAI. Quadrados: objetos Messier. Norte em cima, este à esquerda. Arrasta para mover; usa a roda ou os botões para o zoom; toca numa estrela.</p>
        </div>
        <aside class="object-panel" id="cxPanel" aria-live="polite"></aside>
      </div>
      <div class="metric-row">
        <div class="metric"><span class="metric-k">Área</span><span class="metric-v">${nf(c.area)} graus²</span><span class="metric-s">${rank}.ª maior de 88</span></div>
        <div class="metric"><span class="metric-k">Melhor ao serão</span><span class="metric-v">${MESES[c.month - 1]}</span><span class="metric-s">passa no meridiano às 22 h · ${esc(c.season)}</span></div>
        <div class="metric"><span class="metric-k">Em Portugal</span><span class="metric-v">${c.pt === 'total' ? 'Visível' : c.pt === 'parcial' ? 'Em parte' : 'Não visível'}</span><span class="metric-s">declinação ${nf(c.dmin)}° a ${nf(c.dmax)}°</span></div>
        <div class="metric"><span class="metric-k">Estrela mais brilhante</span><span class="metric-v">${b ? esc(starLabel(b)) : '—'}</span><span class="metric-s">${b ? `magnitude ${nf(b.mag, 2)} · ${esc(lyText(b.ly))}` : ''}</span></div>
        <div class="metric"><span class="metric-k">Estrelas visíveis</span><span class="metric-v">${own.length}</span><span class="metric-s">até à magnitude 6</span></div>
      </div>
      <div class="cx-det-cols">
        <div><h3 class="cx-h3">Estrelas principais</h3><div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Estrela</th><th scope="col">Magnitude</th><th scope="col">Distância</th><th scope="col">Tipo espectral</th></tr></thead><tbody>
          ${own.slice(0, 12).map((s) => `<tr><th scope="row"><button type="button" class="linkish cx-star" data-s="${s.i}">${esc(s.name ? `${s.name} (${desig(s, c)})` : desig(s, c))}</button></th><td class="num">${nf(s.mag, 2)}</td><td class="num">${s.ly != null ? nf(s.ly) + ' a.l.' : '—'}</td><td>${esc(s.sp || '—')}</td></tr>`).join('')}</tbody></table></div></div>
        <div><h3 class="cx-h3">Céu profundo</h3>${ms.length ? `<ul class="cx-dso-list">${ms.map((m) => `<li><a href="/?ceu=${encodeURIComponent(m.id)}#observar">${esc(m.id)}</a> ${esc(m.name || m.ngc)} <span class="muted">· ${esc(m.type)}, magnitude ${nf(m.mag, 1)}</span></li>`).join('')}</ul>` : '<p class="muted">Nenhum objeto do catálogo Messier dentro das fronteiras.</p>'}
          <p style="margin-top:14px"><a class="inline-cta" href="/?ceu=${encodeURIComponent(b ? (b.name || c.name) : c.name)}#observar">Ver no mapa do céu de agora →</a></p></div>
      </div>`;
    showPanel(starIdx != null ? star(starIdx) : b ? b : null);
    wireChart();
    if (location.hash.slice(1) !== 'constelacoes/' + c.id) history.replaceState(null, '', '#constelacoes/' + c.id);
    det.scrollIntoView({ block: 'start', behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth' });
    $('cxTitle').focus({ preventScroll: true });
  }
  function showPanel(s, m) {
    const box = $('cxPanel'); if (!box) return;
    document.querySelectorAll('#cxChart .sel').forEach((e) => e.classList.remove('sel'));
    if (m) {
      document.querySelector(`#cxChart [data-m="${CSS.escape(m.id)}"]`)?.classList.add('sel');
      box.innerHTML = `<span class="home-kicker">${esc(m.type)}</span><h3>${esc(m.id)}${m.name ? ' · ' + esc(m.name) : ''}</h3>
        <div class="op-img" id="cxImg"><span class="muted">A procurar imagem na NASA…</span></div>
        <dl class="op-facts"><div><dt>Designação</dt><dd>${esc(m.ngc || '—')}</dd></div><div><dt>Magnitude</dt><dd>${nf(m.mag, 1)}</dd></div><div><dt>Constelação</dt><dd>${esc(ST.cur.name)}</dd></div><div><dt>Melhor época</dt><dd>${MESES[ST.cur.month - 1]}</dd></div></dl>
        <p><a class="inline-cta" href="/?ceu=${encodeURIComponent(m.id)}#observar">Onde está agora →</a></p>`;
      window.CosmosNasaImage?.(document.getElementById('cxImg'), [m.en, m.id.replace('M', 'Messier ')], m.id);
      return;
    }
    if (!s) { box.innerHTML = '<p class="muted">Escolhe uma estrela ou um objeto na carta.</p>'; return; }
    ST.sel = s.i;
    document.querySelector(`#cxChart circle[data-s="${s.i}"]`)?.classList.add('sel');
    const c = conById(s.con);
    box.innerHTML = `<span class="home-kicker">Estrela · ${esc(c?.name || s.con)}</span><h3>${esc(s.name || desig(s, c))}</h3>
      ${s.name && desig(s, c) ? `<p class="muted">${esc(desig(s, c))}</p>` : ''}
      <div class="op-swatch" style="--sw:${starColor(s.bv)}" aria-hidden="true"></div>
      <dl class="op-facts">
        <div><dt>Magnitude aparente</dt><dd>${nf(s.mag, 2)}</dd></div>
        <div><dt>Distância</dt><dd>${esc(lyText(s.ly))}</dd></div>
        <div><dt>Tipo espectral</dt><dd>${esc(s.sp || '—')}</dd></div>
        <div><dt>Cor</dt><dd>${esc(colorName(s.bv) || '—')}${s.bv != null ? ` (B−V ${nf(s.bv, 2)})` : ''}</dd></div>
        <div><dt>Coordenadas (J2000)</dt><dd>AR ${nf(s.ra / 15, 2)} h · dec. ${nf(s.dec, 1)}°</dd></div>
        <div><dt>Catálogo</dt><dd>${s.hip ? 'HIP ' + s.hip : '—'}</dd></div>
      </dl>
      <p class="sky-note">A luz que vês hoje partiu ${s.ly != null ? (s.ly < 2 ? 'há cerca de um ano' : `há cerca de ${nf(s.ly)} anos`) : 'há um tempo desconhecido'}. Distância a partir da paralaxe medida pelos satélites Hipparcos e Gaia (catálogo HYG).</p>`;
  }
  function wireChart() {
    const svg = $('cxChart'); if (!svg) return;
    const V = ST.view;
    const apply = () => { svg.setAttribute('viewBox', `${V.x.toFixed(1)} ${V.y.toFixed(1)} ${V.w.toFixed(1)} ${V.h.toFixed(1)}`); const r = document.querySelector('.cx-zoom [data-z="0"]'); if (r) r.hidden = !V.x && !V.y && V.w === V.size; };
    const zoom = (k, cx = V.x + V.w / 2, cy = V.y + V.h / 2) => {
      if (k === 0) { V.x = 0; V.y = 0; V.w = V.h = V.size; return apply(); }
      const nw = Math.min(V.size * 1.5, Math.max(V.size / 8, V.w / k));
      V.x = cx - (cx - V.x) * nw / V.w; V.y = cy - (cy - V.y) * nw / V.h; V.w = V.h = nw; apply();
    };
    document.querySelectorAll('.cx-zoom [data-z]').forEach((b) => b.addEventListener('click', () => zoom(+b.dataset.z)));
    const pt = (e) => { const r = svg.getBoundingClientRect(); return [V.x + (e.clientX - r.left) / r.width * V.w, V.y + (e.clientY - r.top) / r.height * V.h]; };
    svg.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = pt(e); zoom(e.deltaY < 0 ? 1.25 : 0.8, x, y); }, { passive: false });
    let drag = null;
    svg.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, vx: V.x, vy: V.y, moved: false }; });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return; const r = svg.getBoundingClientRect();
      const dx = (e.clientX - drag.x) / r.width * V.w, dy = (e.clientY - drag.y) / r.height * V.h;
      if (Math.abs(dx) + Math.abs(dy) > 2) { drag.moved = true; svg.setPointerCapture?.(e.pointerId); }
      V.x = drag.vx - dx; V.y = drag.vy - dy; apply();
    });
    const up = (e) => {
      if (drag && !drag.moved) {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-s],[data-m]');
        if (el?.dataset.s) showPanel(star(+el.dataset.s));
        else if (el?.dataset.m) showPanel(null, DATA.messier.find((m) => m.id === el.dataset.m));
        else {
          // estrela mais próxima do toque (alvos pequenos no telemóvel)
          const [x, y] = pt(e); let best = null, bd = 1e9;
          svg.querySelectorAll('circle[data-s]').forEach((c) => { const d = Math.hypot(+c.getAttribute('cx') - x, +c.getAttribute('cy') - y); if (d < bd) { bd = d; best = c; } });
          if (best && bd < V.w / 25) showPanel(star(+best.dataset.s));
        }
      }
      drag = null;
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', () => { drag = null; });
  }

  // ---------- arranque ----------
  async function init() {
    if (init.done || !$('page-constelacoes')) return; init.done = true;
    try { await load(); } catch {
      init.done = false;
      $('cxGrid').innerHTML = '<li class="home-empty">Não foi possível carregar o catálogo das constelações. <button type="button" class="sky-city" id="cxRetry">Tentar de novo</button></li>';
      $('cxTonight').innerHTML = '';
      $('cxRetry')?.addEventListener('click', init); return;
    }
    renderCatalog(); renderTonight();
    try { $('cxHeroSky').innerHTML = skyDiskSVG(new Date(), readLoc(), { size: 620, labels: false }); } catch { /* decorativo */ }
    const page = $('page-constelacoes');
    page.addEventListener('click', (e) => {
      const o = e.target.closest('.cx-open'); if (o) { e.preventDefault(); openCon(o.dataset.c, o.dataset.s != null ? +o.dataset.s : undefined); return; }
      const s = e.target.closest('.cx-star'); if (s) { showPanel(star(+s.dataset.s)); document.getElementById('cxChart')?.scrollIntoView({ block: 'nearest' }); return; }
      if (e.target.id === 'cxClose') { $('cxDetail').hidden = true; history.replaceState(null, '', '#constelacoes'); $('cxGrid').scrollIntoView({ block: 'start' }); }
    });
    $('cxQ').addEventListener('input', (e) => { ST.q = e.target.value.trim(); renderCatalog(); });
    [['cxHemi', 'hemi'], ['cxSeason', 'season'], ['cxVis', 'vis'], ['cxSort', 'sort']].forEach(([id, k]) => $(id).addEventListener('change', (e) => { ST[k] = e.target.value; renderCatalog(); }));
    $('cxNow').addEventListener('click', () => { ST.live = true; renderTonight(); });
    $('cxTime').addEventListener('change', (e) => { if (!e.target.value) return; ST.live = false; ST.time = fromLocalInput(e.target.value, readLoc().tz || 'UTC'); renderTonight(); });
    document.querySelectorAll('[data-cx-step]').forEach((b) => b.addEventListener('click', () => { ST.live = false; ST.time = new Date(ST.time.getTime() + (+b.dataset.cxStep) * 3600e3); renderTonight(); }));
    window.addEventListener('cosmos:local', renderTonight);
    setInterval(() => { if (ST.live && location.hash.startsWith('#constelacoes') && document.visibilityState === 'visible') renderTonight(); }, 5 * 60e3);
    fromHash();
  }
  function fromHash() {
    const [page, sub] = location.hash.slice(1).split('/');
    if (page !== 'constelacoes' || !DATA) return;
    if (sub && (!ST.cur || ST.cur.id !== sub || $('cxDetail').hidden)) openCon(sub);
  }
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'constelacoes') { if (init.done) fromHash(); else init(); } });
  window.addEventListener('hashchange', () => { if (init.done) fromHash(); });
  // Arranque: o evento cosmos:data pode já ter sido emitido antes deste script correr (dados em cache),
  // por isso arranca-se também quando o documento está pronto, sem depender dele.
  function start() { if (location.hash.startsWith('#constelacoes')) init(); watchHome(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();

  // ======================================================================== API partilhada
  window.CosmosSkyMini = {
    // Desenha o céu de agora num elemento (usado na página inicial). Devolve as constelações bem visíveis.
    async render(el, { size = 360 } = {}) {
      await load();
      if (!window.Astronomy) throw new Error('sem motor astronómico');
      const loc = readLoc(), t = new Date();
      const T = tonight(t, loc);
      const vis = T.rows.filter((r) => r.group === 'agora').sort((a, b) => b.alt - a.alt);
      el.innerHTML = skyDiskSVG(T.t0, loc, { size, highlight: vis.map((r) => r.c.id), labelIds: vis.filter((r) => r.c.rank <= 1).slice(0, 8).map((r) => r.c.id) });
      el.querySelector('svg').setAttribute('aria-label', `O céu às ${hm(T.t0, loc.tz || 'UTC')} em ${loc.name}. Constelações bem visíveis: ${vis.map((r) => r.c.name).join(', ') || 'nenhuma'}.`);
      return { loc, t0: T.t0, dark: !!T.win, visible: vis.map((r) => ({ id: r.c.id, name: r.c.name, dir: dir16(r.az), alt: Math.round(r.alt) })), stars: T.stars.map((s) => ({ name: starLabel(s), dir: dir16(s.az), alt: Math.round(s.alt) })) };
    },
  };
  // ---------- página inicial: o céu agora (desenhado só quando o bloco aparece no ecrã) ----------
  async function homeSky() {
    const box = $('homeSkyNow'); if (!box || homeSky.done) return; homeSky.done = true;
    try {
      const disk = document.createElement('a'); disk.href = '#constelacoes'; disk.className = 'home-sky-disk'; disk.setAttribute('data-route', 'constelacoes');
      const r = await window.CosmosSkyMini.render(disk, { size: 380 });
      const tz = r.loc.tz || 'UTC';
      box.innerHTML = '';
      box.append(disk);
      const side = document.createElement('div');
      side.innerHTML = `<p class="muted">${r.dark ? `O céu às <strong>${hm(r.t0, tz)}</strong> em ${esc(r.loc.name)}` : `Ainda é dia: o céu às <strong>${hm(r.t0, tz)}</strong>, quando escurecer, em ${esc(r.loc.name)}`}. O centro do círculo é o ponto por cima da tua cabeça; norte em cima.</p>
        <ul class="home-sky-chips">${r.visible.slice(0, 12).map((v) => `<li><a href="#constelacoes/${v.id}">${esc(v.name)} <small>${v.dir} ${v.alt}°</small></a></li>`).join('')}</ul>
        ${r.stars.length ? `<p class="muted">Estrelas mais brilhantes: ${r.stars.slice(0, 4).map((s) => `<strong>${esc(s.name)}</strong> (${s.dir}, ${s.alt}°)`).join(', ')}.</p>` : ''}
        <p class="home-src">Posições calculadas no teu browser (Astronomy Engine); estrelas e figuras: d3-celestial e HYG.</p>`;
      box.append(side);
    } catch {
      homeSky.done = false;
      box.innerHTML = '<p class="muted">Não foi possível desenhar o céu agora. <button type="button" class="sky-city" id="homeSkyRetry">Tentar de novo</button></p>';
      $('homeSkyRetry')?.addEventListener('click', homeSky);
    }
  }
  function watchHome() {
    const box = $('homeSkyNow'); if (!box || watchHome.on) return; watchHome.on = true;
    if (!('IntersectionObserver' in window)) { homeSky(); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); homeSky(); } }, { rootMargin: '300px' });
    io.observe(box);
  }
  window.addEventListener('cosmos:local', () => { if (homeSky.done) { homeSky.done = false; homeSky(); } });

  window.__COSMOS_CX = { load, tonight: (t, loc) => tonight(t, loc || readLoc()), state: ST };
})();
