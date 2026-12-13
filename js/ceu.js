/* COSMOS · Mapa do céu interativo (planisfério para qualquer local, data e hora).
   Efemérides: Astronomy Engine (window.Astronomy). Estrelas, constelações e Messier: data/curated/ceu.json
   (d3-celestial, Olaf Frohn, BSD-3). Projeção azimutal equidistante: zénite no centro, horizonte no círculo. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const LOC_KEY = 'cosmos-planetas-local';
  const DIR16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const DIRNAME = { N: 'norte', S: 'sul', E: 'este', O: 'oeste' };
  const dir16 = (az) => DIR16[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
  const BODIES = [['Sun', 'Sol', '#FFD27A'], ['Moon', 'Lua', '#E8E4DA'], ['Mercury', 'Mercúrio', '#C8B8A6'], ['Venus', 'Vénus', '#FFF2C4'], ['Mars', 'Marte', '#FF8A5C'],
    ['Jupiter', 'Júpiter', '#F4DDB0'], ['Saturn', 'Saturno', '#EED38E'], ['Uranus', 'Urano', '#9EE6EE'], ['Neptune', 'Neptuno', '#7FA6FF']];

  // ---------- fuso horário ----------
  function tzOffsetMin(date, tz) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(date).filter((x) => x.type !== 'literal').map((x) => [x.type, +x.value]));
    return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - date.getTime()) / 60000;
  }
  const toLocalInput = (d, tz) => { const x = new Date(d.getTime() + tzOffsetMin(d, tz) * 60000); return x.toISOString().slice(0, 16); };
  const fromLocalInput = (s, tz) => { let t = Date.parse(s + ':00Z'); for (let i = 0; i < 2; i++) t = Date.parse(s + ':00Z') - tzOffsetMin(new Date(t), tz) * 60000; return new Date(t); };
  const hm = (d, tz) => d ? d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '—';
  const dayhm = (d, tz) => d ? d.toLocaleString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: tz }) : '—';

  // ---------- estado ----------
  const S = {
    data: null, ngc: null, ngcOn: false, dsoMag: 10, dsoType: '', loc: null, time: new Date(), live: true, facing: 180, magLimit: 5, lines: true, cnames: true, messier: true, grid: true,
    selected: null, playing: false, objs: [], sun: null, bounds: false, zoom: 1, px: 0, py: 0, cx: null,
  };
  let canvas, ctx, W = 0, R = 0, CX = 0, CY = 0, raf = 0;

  function readLoc() {
    let s = null; try { s = JSON.parse(localStorage.getItem(LOC_KEY) || 'null'); } catch { /* ignora */ }
    return s && Number.isFinite(s.lat) ? s : { name: 'Lisboa, Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' };
  }

  // ---------- cálculo ----------
  function project(alt, az) {
    const r = R * S.zoom * (90 - alt) / 90, th = (az - S.facing) * Math.PI / 180;
    return [CX + S.px + r * Math.sin(th), CY + S.py + r * Math.cos(th)];
  }
  const HX = () => CX + S.px, HY = () => CY + S.py, HR = () => R * S.zoom; // horizonte com zoom
  function compute() {
    const A = window.Astronomy; const t = A.MakeTime(S.time);
    const obs = new A.Observer(S.loc.lat, S.loc.lon, 0);
    const rot = A.Rotation_EQJ_HOR(t, obs);
    const toHor = (raDeg, dec) => { const v = A.VectorFromSphere(new A.Spherical(dec, raDeg, 1), t); const h = A.HorizonFromVector(A.RotateVector(rot, v), 'normal'); return [h.lat, h.lon]; };
    const objs = [];
    S.data.stars.forEach((s, i) => {
      if (s[2] > S.magLimit && !(S.selected && S.selected.kind === 'star' && S.selected.i === i)) return;
      const [alt, az] = toHor(s[0], s[1]);
      objs.push({ kind: 'star', i, ra: s[0], dec: s[1], mag: s[2], bv: s[3], name: s[4] || '', con: s[5] || '', bayer: s[6] || '', alt, az });
    });
    const lines = [];
    if (S.lines) for (const [id, segs] of Object.entries(S.data.lines)) for (const seg of segs) lines.push({ id, pts: seg.map(([ra, de]) => toHor(ra, de)) });
    S.boundSegs = [];
    if (S.bounds && S.cx) for (const c of S.cx.constellations) for (const pl of c.bounds) {
      const pts = []; pl.forEach((p, i) => { const q = pl[(i + 1) % pl.length]; const da = ((q[0] - p[0] + 540) % 360) - 180, dd = q[1] - p[1]; const n = Math.max(1, Math.ceil(Math.max(Math.abs(da), Math.abs(dd)) / 3)); for (let k = 0; k < n; k++) pts.push(toHor(p[0] + da * k / n, p[1] + dd * k / n)); });
      pts.push(pts[0]); S.boundSegs.push(pts);
    }
    const cons = S.cnames ? S.data.constellations.map((c) => { const [alt, az] = toHor(c.ra, c.dec); return { ...c, alt, az }; }) : [];
    const typeOk = (t) => !S.dsoType || (S.dsoType === 'gal' ? /Galáxia/.test(t) : S.dsoType === 'enx' ? /Enxame|estrelas/.test(t) : /Nebulosa|Resto|Região/.test(t));
    if (S.messier) S.data.dsos.forEach((d, i) => { if (!typeOk(d.type)) return; const [alt, az] = toHor(d.ra, d.dec); objs.push({ kind: 'dso', i, ...d, alt, az }); });
    if (S.ngcOn && S.ngc) S.ngc.forEach((r, i) => {
      const sel = S.selected && S.selected.kind === 'ngc' && S.selected.i === i;
      if (!sel && (r[6] || r[3] > S.dsoMag || !typeOk(r[4]))) return;
      const [alt, az] = toHor(r[1], r[2]); objs.push({ kind: 'ngc', i, id: r[0], ra: r[1], dec: r[2], mag: r[3], type: r[4], dim: r[5], alt, az });
    });
    for (const [b, name, color] of BODIES) {
      const eq = A.Equator(b, t, obs, true, true);
      const h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal');
      const mag = b === 'Sun' ? -26.7 : A.Illumination(b, t).mag;
      const o = { kind: 'body', body: b, name, color, ra: eq.ra * 15, dec: eq.dec, dist_au: eq.dist, mag, alt: h.altitude, az: h.azimuth };
      if (b === 'Moon') { const ph = A.MoonPhase(t); o.phase = ph; o.ill = A.Illumination('Moon', t).phase_fraction; }
      objs.push(o);
      if (b === 'Sun') S.sun = o;
    }
    S.objs = objs; S.lineSegs = lines; S.cons = cons;
  }

  // ---------- desenho ----------
  function starColor(bv) {
    if (bv < 0) return '#bcd0ff'; if (bv < 0.3) return '#e6ecff'; if (bv < 0.6) return '#fff8ec'; if (bv < 1.0) return '#ffe8c4'; if (bv < 1.4) return '#ffd2a0'; return '#ffb88a';
  }
  function draw() {
    if (!ctx || !(R > 0)) return; // secção escondida (largura 0): desenha-se quando voltar a estar visível
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, W);
    const sunAlt = S.sun ? S.sun.alt : -90;
    const sky = sunAlt > 0 ? ['#3c6aa6', '#7fa8d6'] : sunAlt > -6 ? ['#22365c', '#3b5378'] : sunAlt > -12 ? ['#111a33', '#1c2846'] : sunAlt > -18 ? ['#0a0f20', '#111830'] : ['#04060d', '#0a0e1a'];
    const g = ctx.createRadialGradient(HX(), HY(), 0, HX(), HY(), HR());
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, W); ctx.clip();
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(HX(), HY(), HR(), 0, 2 * Math.PI); ctx.fill();
    ctx.beginPath(); ctx.arc(HX(), HY(), HR(), 0, 2 * Math.PI); ctx.clip();
    const starsFade = sunAlt > -6 ? 0.25 : 1;

    if (S.grid) {
      ctx.strokeStyle = 'rgba(123,180,227,.18)'; ctx.lineWidth = 1;
      for (const a of [30, 60]) { ctx.beginPath(); ctx.arc(HX(), HY(), HR() * (90 - a) / 90, 0, 2 * Math.PI); ctx.stroke(); }
      for (let az = 0; az < 360; az += 45) { const [x, y] = project(0, az); ctx.beginPath(); ctx.moveTo(HX(), HY()); ctx.lineTo(x, y); ctx.stroke(); }
    }
    // fronteiras oficiais das constelações (UAI)
    if (S.bounds && S.boundSegs.length) {
      ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = `rgba(232,200,125,${0.35 * starsFade})`; ctx.lineWidth = 1;
      for (const pts of S.boundSegs) { ctx.beginPath(); let pen = false; for (const [alt, az] of pts) { if (alt < -5) { pen = false; continue; } const [x, y] = project(alt, az); if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true; } } ctx.stroke(); }
      ctx.restore();
    }
    // linhas das constelações
    if (S.lines) {
      ctx.strokeStyle = `rgba(123,180,227,${0.45 * starsFade})`; ctx.lineWidth = 1;
      for (const l of S.lineSegs) {
        ctx.beginPath(); let pen = false;
        for (const [alt, az] of l.pts) { if (alt < -5) { pen = false; continue; } const [x, y] = project(alt, az); if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true; } }
        ctx.stroke();
      }
    }
    if (S.cnames) {
      ctx.font = '500 11px "Space Grotesk", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(160,195,230,${0.75 * starsFade})`;
      for (const c of S.cons) if (c.alt > 3 && c.rank <= 2) { const [x, y] = project(c.alt, c.az); ctx.fillText(c.name.toUpperCase(), x, y); }
    }
    // estrelas
    for (const o of S.objs) {
      if (o.kind !== 'star' || o.alt < 0) continue;
      const [x, y] = project(o.alt, o.az);
      const r = Math.max(0.6, 3.4 - 0.55 * o.mag);
      ctx.globalAlpha = starsFade * Math.min(1, 1.25 - o.mag * 0.12);
      ctx.fillStyle = starColor(o.bv); ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      if (o.name && o.mag < 1.6) { ctx.globalAlpha = starsFade * 0.9; ctx.font = '11px "Space Grotesk", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#E8E1D2'; ctx.fillText(o.name, x + r + 3, y + 3); }
    }
    ctx.globalAlpha = 1;
    // Messier
    if (S.messier) for (const o of S.objs) {
      if (o.kind !== 'dso' || o.alt < 0) continue;
      const [x, y] = project(o.alt, o.az);
      ctx.strokeStyle = `rgba(125,232,180,${0.7 * starsFade})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 2 * Math.PI); ctx.stroke();
      if (o.mag != null && o.mag < 6) { ctx.font = '10px "Space Mono", monospace'; ctx.fillStyle = `rgba(125,232,180,${0.85 * starsFade})`; ctx.textAlign = 'left'; ctx.fillText(o.id, x + 5, y - 4); }
    }
    // NGC/IC
    if (S.ngcOn) for (const o of S.objs) {
      if (o.kind !== 'ngc' || o.alt < 0) continue;
      const [x, y] = project(o.alt, o.az);
      ctx.strokeStyle = `rgba(200,170,255,${0.65 * starsFade})`; ctx.lineWidth = 1; ctx.strokeRect(x - 2.5, y - 2.5, 5, 5);
      if (o.mag < 8) { ctx.font = '9px "Space Mono", monospace'; ctx.fillStyle = `rgba(200,170,255,${0.8 * starsFade})`; ctx.textAlign = 'left'; ctx.fillText(o.id.replace(' ', ''), x + 5, y + 9); }
    }
    // Sol, Lua e planetas
    for (const o of S.objs) {
      if (o.kind !== 'body' || o.alt < -1) continue;
      const [x, y] = project(o.alt, o.az);
      const r = o.body === 'Sun' ? 9 : o.body === 'Moon' ? 8 : Math.max(2.6, 4.6 - 0.45 * o.mag);
      ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      ctx.font = '600 12px "Space Grotesk", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = o.color; ctx.fillText(o.name, x + r + 4, y - 4);
    }
    // seleção
    if (S.selected) {
      const o = findSelected();
      if (o && o.alt > -1) { const [x, y] = project(o.alt, o.az); ctx.strokeStyle = '#FFB577'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 13, 0, 2 * Math.PI); ctx.stroke(); }
    }
    ctx.restore();
    // horizonte e pontos cardeais
    ctx.strokeStyle = 'rgba(232,151,94,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(HX(), HY(), HR(), 0, 2 * Math.PI); ctx.stroke();
    ctx.font = '600 13px "Space Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [az, l] of [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SO'], [270, 'O'], [315, 'NO']]) {
      const th = (az - S.facing) * Math.PI / 180, rr = HR() + 16;
      const lx = HX() + rr * Math.sin(th), ly = HY() + rr * Math.cos(th);
      if (S.zoom > 1 && (lx < 8 || ly < 8 || lx > W - 8 || ly > W - 8)) continue; // fora da vista ampliada
      ctx.fillStyle = l.length === 1 ? '#FFB577' : 'rgba(232,151,94,.6)';
      ctx.fillText(l, lx, ly);
    }
    ctx.textBaseline = 'alphabetic';
  }

  // ---------- informação ----------
  function findSelected() {
    const s = S.selected; if (!s) return null;
    if (s.kind === 'body') return S.objs.find((o) => o.kind === 'body' && o.body === s.body);
    if (s.kind === 'dso') return S.objs.find((o) => o.kind === 'dso' && o.i === s.i);
    if (s.kind === 'ngc') return S.objs.find((o) => o.kind === 'ngc' && o.i === s.i);
    return S.objs.find((o) => o.kind === 'star' && o.i === s.i);
  }
  function riseSet(o) {
    const A = window.Astronomy; const obs = new A.Observer(S.loc.lat, S.loc.lon, 0);
    const start = A.MakeTime(new Date(S.time.getTime() - 12 * 3600e3));
    let body = o.body;
    if (o.kind !== 'body') { A.DefineStar(A.Body.Star1, o.ra / 15, o.dec, 1000); body = A.Body.Star1; }
    const r = A.SearchRiseSet(body, obs, +1, start, 2);
    const from = r || start;
    const tr = A.SearchHourAngle(body, obs, 0, from, +1);
    const s = A.SearchRiseSet(body, obs, -1, from, 2);
    return { rise: r?.date, set: s?.date, transit: tr?.time?.date, transitAlt: tr?.hor?.altitude };
  }
  function label(o) {
    if (o.kind === 'body') return o.name;
    if (o.kind === 'dso') return `${o.id}${o.name ? ' · ' + o.name : ''}`;
    if (o.kind === 'ngc') return o.id;
    const con = S.data.constellations.find((c) => c.id === o.con);
    return o.name || (o.bayer ? `${o.bayer} ${con ? con.name : o.con}` : `Estrela de magnitude ${nf(o.mag, 1)}`);
  }
  function describe(o) {
    if (!o) return '';
    const tz = S.loc.tz || 'UTC';
    const mx = cxMessier(o), sx = cxStar(o);
    const con = (o.con || mx?.con) && S.data.constellations.find((c) => c.id === (o.con || mx?.con));
    const type = o.kind === 'body' ? (o.body === 'Sun' ? 'Estrela (o Sol)' : o.body === 'Moon' ? 'Satélite natural' : 'Planeta') : o.kind === 'dso' ? `${o.type}${o.ngc ? ' · ' + o.ngc : ''}` : o.kind === 'ngc' ? `${o.type}${o.dim ? ` · ${o.dim.replace('x', ' × ')}′` : ''}` : `Estrela${con ? ' de ' + con.name : ''}`;
    const equip = (o.kind === 'dso' || o.kind === 'ngc') && o.mag != null ? (o.mag <= 5 ? 'Visível a olho nu num céu escuro; melhor com binóculos.' : o.mag <= 8 ? 'Binóculos (7×50 ou 10×50) num céu escuro.' : `Telescópio; a partir de cerca de ${Math.max(70, Math.round(Math.pow(10, (o.mag + 1.5 - 2) / 5) / 5) * 5)} mm de abertura num céu escuro (objetos difusos parecem mais ténues do que a magnitude sugere).`) : '';
    let rs = null; try { rs = riseSet(o); } catch { /* ignora */ }
    const up = o.alt > 0;
    const vis = !rs ? '' : (rs.rise == null && rs.set == null) ? (o.alt > 0 ? 'Circumpolar: nunca se põe neste local.' : 'Nunca nasce neste local nesta data.')
      : `Nasce ${dayhm(rs.rise, tz)} · culmina ${dayhm(rs.transit, tz)} a ${nf(rs.transitAlt || 0)}° de altura · põe-se ${dayhm(rs.set, tz)}`;
    const sunWarn = o.kind === 'body' && o.body === 'Sun' ? '<p class="sky-warn">Nunca olhes para o Sol sem filtro solar certificado.</p>' : '';
    const day = S.sun && S.sun.alt > -6 && o.kind !== 'body' ? '<p class="muted">Com o Sol acima de −6°, o céu está claro demais para ver estrelas fracas.</p>' : '';
    return `<h3>${esc(label(o))}</h3><p class="muted">${esc(type)}</p>
      <dl class="sky-dl">
        <div><dt>Altura</dt><dd>${nf(o.alt, 1)}° ${up ? '' : '(abaixo do horizonte)'}</dd></div>
        <div><dt>Azimute</dt><dd>${nf(o.az, 1)}° · ${dir16(o.az)}</dd></div>
        <div><dt>Magnitude</dt><dd>${o.mag != null ? nf(o.mag, 1) : '—'}</dd></div>
        <div><dt>Ascensão reta</dt><dd>${nf(Math.floor(o.ra / 15))} h ${nf((o.ra / 15 % 1) * 60, 1)} min</dd></div>
        <div><dt>Declinação</dt><dd>${o.dec >= 0 ? '+' : '−'}${nf(Math.abs(o.dec), 2)}°</dd></div>
        ${o.dist_au != null ? `<div><dt>Distância</dt><dd>${o.body === 'Moon' ? nf(o.dist_au * 149597870.7) + ' km' : nf(o.dist_au, 3) + ' UA'}</dd></div>` : ''}
        ${o.ill != null ? `<div><dt>Iluminação</dt><dd>${nf(o.ill * 100)} %</dd></div>` : ''}
        ${con && o.kind !== 'star' ? `<div><dt>Constelação</dt><dd><a href="#constelacoes/${esc(con.id)}">${esc(con.name)}</a></dd></div>` : ''}
        ${o.kind === 'star' && con ? `<div><dt>Constelação</dt><dd><a href="#constelacoes/${esc(con.id)}">${esc(con.name)}</a></dd></div>` : ''}
        ${sx ? `<div><dt>Distância</dt><dd>${sx.ly != null ? (sx.ly < 1500 ? nf(sx.ly) : 'cerca de ' + nf(Math.round(sx.ly / 100) * 100)) + ' anos-luz' : 'desconhecida'}</dd></div>${sx.sp ? `<div><dt>Tipo espectral</dt><dd>${esc(sx.sp)}</dd></div>` : ''}` : ''}
        ${o.kind !== 'body' ? `<div><dt>Melhor ao serão</dt><dd>${bestMonth(o.ra)}</dd></div>` : ''}
      </dl>
      ${o.kind === 'dso' || o.kind === 'ngc' ? '<div class="op-img" id="skyImg"><span class="muted">A procurar imagem na NASA…</span></div>' : ''}
      ${vis ? `<p>${esc(vis)}</p>` : ''}${equip ? `<p><strong>Equipamento:</strong> ${esc(equip)}</p>` : ''}${sunWarn}${day}
      <p class="muted">${o.kind === 'body' ? 'Coordenadas aparentes da data (cálculo Astronomy Engine).' : 'Coordenadas J2000 (catálogo). Altura e azimute calculados para a data, com refração.'}</p>`;
  }
  // catálogo das constelações (fronteiras, distâncias das estrelas, constelação dos objetos Messier), carregado só quando é preciso
  function needCx() {
    if (S.cx || needCx.p || !window.__COSMOS_CX) return;
    needCx.p = window.__COSMOS_CX.load().then((d) => { S.cx = d; render(); const o = findSelected(); if (o) $('skyInfo').innerHTML = describe(o), withImage(o); }).catch(() => { needCx.p = null; });
  }
  function withImage(o) {
    const el = document.getElementById('skyImg');
    if (el && (o.kind === 'dso' || o.kind === 'ngc')) window.CosmosNasaImage?.(el, o.kind === 'dso' ? [cxMessier(o)?.en, o.id.replace('M', 'Messier ')] : [o.id], o.id);
  }
  const cxMessier = (o) => S.cx && o.kind === 'dso' ? S.cx.messier.find((m) => m.id === o.id) : null;
  function cxStar(o) {
    if (!S.cx || o.kind !== 'star') return null;
    const F = Object.fromEntries(S.cx._meta.star_fields.map((k, i) => [k, i]));
    let best = null, bd = 0.05;
    for (const s of S.cx.stars) { if (s[F.mag] > o.mag + 0.6) break; const d = Math.abs(s[F.ra] - o.ra) * Math.cos(o.dec * Math.PI / 180) + Math.abs(s[F.dec] - o.dec); if (d < bd) { bd = d; best = s; } }
    return best && { ly: best[F.ly], sp: best[F.sp], hip: best[F.hip] };
  }
  function bestMonth(raDeg) {
    // mês em que o objeto passa no meridiano às 22 h (hora solar média): tempo sidéreo de Greenwich (IAU 1982)
    let best = 0, bd = 999;
    for (let d = 0; d < 365; d += 3) { const t = Date.UTC(2027, 0, 1, 22) + d * 86400e3; const jd = t / 86400e3 + 2440587.5; const g = (280.46061837 + 360.98564736629 * (jd - 2451545)) % 360; const diff = Math.abs(((g - raDeg + 540) % 360) - 180); if (diff < bd) { bd = diff; best = new Date(t).getUTCMonth(); } }
    return ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][best];
  }
  function select(sel) {
    S.selected = sel; render();
    const o = findSelected();
    $('skyInfo').innerHTML = o ? describe(o) : '<p class="muted">Seleciona um astro no mapa ou na pesquisa.</p>';
    if (o) { withImage(o); needCx(); }
  }

  // ---------- lista acessível ----------
  function visibleList() {
    const tz = S.loc.tz || 'UTC';
    const list = S.objs.filter((o) => o.alt > 10 && ((o.kind === 'body' && o.body !== 'Sun' && o.mag < 6.5) || (o.kind === 'star' && o.mag < 1.5 && o.name)))
      .sort((a, b) => a.mag - b.mag).slice(0, 14);
    const sunAlt = S.sun ? S.sun.alt : -90;
    const state = sunAlt > 0 ? 'É dia neste local' : sunAlt > -6 ? 'Crepúsculo civil' : sunAlt > -12 ? 'Crepúsculo náutico' : sunAlt > -18 ? 'Crepúsculo astronómico' : 'Noite escura';
    $('skyNow').innerHTML = `<p><strong>${esc(state)}</strong> · Sol a ${nf(sunAlt, 0)}° · ${esc(S.loc.name)}, ${esc(dayhm(S.time, tz))}</p>
      ${list.length ? `<table class="sky-tbl"><caption class="sr-only">Astros brilhantes acima de 10° de altura</caption><thead><tr><th scope="col">Astro</th><th scope="col">Direção</th><th scope="col">Altura</th><th scope="col">Magnitude</th></tr></thead><tbody>
      ${list.map((o) => `<tr><th scope="row"><button type="button" class="sky-pick" data-k="${o.kind}" data-i="${o.kind === 'body' ? o.body : o.i}">${esc(label(o))}</button></th><td>${dir16(o.az)} (${nf(o.az)}°)</td><td>${nf(o.alt)}°</td><td>${nf(o.mag, 1)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nenhum astro brilhante acima de 10° neste momento.</p>'}`;
    canvas.setAttribute('aria-label', `Mapa do céu para ${S.loc.name}. ${state}. ${list.length ? 'Visíveis: ' + list.map((o) => `${label(o)} a ${dir16(o.az)}, ${nf(o.alt)}° de altura`).join('; ') : 'Nenhum astro brilhante acima de 10°.'}`);
  }

  function render() { if (!S.data || !window.Astronomy) return; compute(); draw(); visibleList(); }

  // ---------- interface ----------
  function size() {
    const box = canvas.parentElement; const w = Math.min(box.clientWidth, 760);
    if (!(w > 80)) return false; // ainda escondido: não estragar as medidas atuais
    const dpr = window.devicePixelRatio || 1;
    W = w; canvas.width = w * dpr; canvas.height = w * dpr; canvas.style.width = w + 'px'; canvas.style.height = w + 'px';
    R = w / 2 - 30; CX = w / 2; CY = w / 2;
    return true;
  }
  function setTimeUI() {
    const tz = S.loc.tz || 'UTC';
    $('skyTime').value = toLocalInput(S.time, tz);
    $('skyTz').textContent = `Hora local (${tz})`;
  }
  function tick() {
    if (S.playing) { S.time = new Date(S.time.getTime() + 4 * 60000); setTimeUI(); render(); raf = requestAnimationFrame(tick); }
  }
  function nearest(px, py) {
    let best = null, bd = 14 * 14;
    for (const o of S.objs) {
      if (o.alt < 0) continue;
      const [x, y] = project(o.alt, o.az); const d = (x - px) ** 2 + (y - py) ** 2;
      const bias = o.kind === 'body' ? 0.5 : 1;
      if (d * bias < bd) { bd = d * bias; best = o; }
    }
    return best;
  }
  function searchList() {
    const items = [];
    BODIES.forEach(([b, n]) => items.push([n, { kind: 'body', body: b }]));
    S.data.stars.forEach((s, i) => { if (s[4]) items.push([s[4], { kind: 'star', i }]); });
    S.data.dsos.forEach((d, i) => items.push([`${d.id}${d.name ? ' ' + d.name : ''}`, { kind: 'dso', i }]));
    (S.ngc || []).forEach((r, i) => { if (!r[6]) items.push([r[0], { kind: 'ngc', i }]); });
    S.data.constellations.forEach((c) => {
      let best = -1, bm = 99; S.data.stars.forEach((s, i) => { if (s[5] === c.id && s[2] < bm) { bm = s[2]; best = i; } });
      if (best >= 0) items.push([`${c.name} (constelação)`, { kind: 'star', i: best }]);
    });
    return items;
  }

  async function init() {
    if (init.done || !$('skyCanvas')) return; init.done = true;
    canvas = $('skyCanvas'); ctx = canvas.getContext('2d');
    S.loc = readLoc();
    try {
      const r = await fetch('data/curated/ceu.json'); if (!r.ok) throw new Error(r.status); S.data = await r.json();
    } catch { init.done = false; $('skyNow').innerHTML = '<div class="home-empty">Não foi possível carregar o catálogo de estrelas. <button type="button" class="sky-city" id="skyRetry">Tentar de novo</button></div>'; $('skyRetry')?.addEventListener('click', init); return; }
    if (!window.Astronomy) { $('skyNow').innerHTML = '<div class="home-empty">O motor de cálculo não carregou.</div>'; return; }
    size(); setTimeUI(); $('skyLoc').textContent = S.loc.name;
    const items = searchList();
    window.__COSMOS_SKY.items = items;
    $('skyList').innerHTML = items.map(([n]) => `<option value="${esc(n)}"></option>`).join('');
    render(); select(null);
    const want = new URLSearchParams(location.search).get('ceu');
    if (want) { $('skyQ').value = want; setTimeout(() => { $('skyFind').requestSubmit(); document.getElementById('mapa-ceu')?.scrollIntoView({ block: 'start' }); }, 50); }

    window.addEventListener('resize', () => { size(); draw(); });
    canvas.addEventListener('click', (e) => { if (S.dragged) return; const b = canvas.getBoundingClientRect(); const o = nearest(e.clientX - b.left, e.clientY - b.top); if (o) select(o.kind === 'body' ? { kind: 'body', body: o.body } : { kind: o.kind, i: o.i }); });
    $('skyFind').addEventListener('submit', (e) => {
      e.preventDefault(); const q = $('skyQ').value.trim().toLowerCase(); if (!q) return;
      const qq = q.replace(/^(ngc|ic)\s*/, (m0) => m0.trim() + ' ');
      const hit = items.find(([n]) => n.toLowerCase() === q || n.toLowerCase() === qq) || items.find(([n]) => n.toLowerCase().startsWith(q)) || items.find(([n]) => n.toLowerCase().includes(q));
      if (hit) { select(hit[1]); $('skyFindMsg').textContent = ''; } else if (!/^(ngc|ic)\s*\d/.test(q) || S.ngcOn) $('skyFindMsg').textContent = 'Não encontrado. Experimenta um planeta, uma estrela brilhante, uma constelação ou um objeto Messier (ex.: M31).';
    });
    $('skyNowBtn').addEventListener('click', () => { S.time = new Date(); S.live = true; setTimeUI(); render(); select(S.selected); });
    $('skyTime').addEventListener('change', () => { const v = $('skyTime').value; if (!v) return; S.time = fromLocalInput(v, S.loc.tz || 'UTC'); S.live = false; render(); select(S.selected); });
    $('skyPlay').addEventListener('click', () => {
      S.playing = !S.playing; $('skyPlay').setAttribute('aria-pressed', String(S.playing)); $('skyPlay').textContent = S.playing ? '❚❚ Parar' : '▶ Animar o céu';
      if (document.documentElement.classList.contains('reduce-motion') && S.playing) { S.time = new Date(S.time.getTime() + 3600e3); S.playing = false; $('skyPlay').textContent = '▶ Animar o céu'; $('skyPlay').setAttribute('aria-pressed', 'false'); setTimeUI(); render(); return; }
      if (S.playing) tick(); else { cancelAnimationFrame(raf); select(S.selected); }
    });
    document.querySelectorAll('[data-sky-step]').forEach((b) => b.addEventListener('click', () => { S.time = new Date(S.time.getTime() + (+b.dataset.skyStep) * 60000); S.live = false; setTimeUI(); render(); select(S.selected); }));
    $('skyFacing').addEventListener('change', (e) => { S.facing = +e.target.value; draw(); });
    $('skyMag').addEventListener('input', (e) => { S.magLimit = +e.target.value; $('skyMagV').textContent = nf(S.magLimit, 1); render(); });
    const loadNgc = async () => { if (S.ngc) return true; try { const r = await fetch('data/curated/ngcic.json'); S.ngc = (await r.json()).objects; const it = searchList(); items.splice(0, items.length, ...it); $('skyList').innerHTML = it.map(([n]) => `<option value="${esc(n)}"></option>`).join(''); return true; } catch { $('skyFindMsg').textContent = 'Não foi possível carregar o catálogo NGC/IC.'; return false; } };
    $('skyNgc').addEventListener('change', async (e) => { S.ngcOn = e.target.checked; if (S.ngcOn) await loadNgc(); render(); });
    $('skyDsoMag').addEventListener('input', (e) => { S.dsoMag = +e.target.value; $('skyDsoMagV').textContent = nf(S.dsoMag, 1); render(); });
    $('skyDsoType').addEventListener('change', (e) => { S.dsoType = e.target.value; render(); });
    $('skyFind').addEventListener('submit', async () => { const q = $('skyQ').value.trim().toLowerCase(); if (/^(ngc|ic)\s*\d/.test(q) && !S.ngcOn) { $('skyNgc').checked = true; S.ngcOn = true; await loadNgc(); const hit = items.find(([n]) => n.toLowerCase().replace(' ', '') === q.replace(/\s+/g, '')); if (hit) select(hit[1]); else $('skyFindMsg').textContent = 'Esse objeto não está no catálogo (só NGC/IC até à magnitude 12).'; } }, true);
    $('skyBounds')?.addEventListener('change', (e) => { S.bounds = e.target.checked; if (S.bounds) needCx(); render(); });
    const zoomTo = (z, fx = W / 2, fy = W / 2) => {
      const nz = Math.min(6, Math.max(1, z));
      // manter fixo o ponto (fx, fy) do ecrã
      S.px = fx - CX - (fx - CX - S.px) * nz / S.zoom; S.py = fy - CY - (fy - CY - S.py) * nz / S.zoom; S.zoom = nz;
      if (nz === 1) { S.px = 0; S.py = 0; }
      $('skyZoomV').textContent = nf(S.zoom, 1) + '×'; draw();
      document.querySelectorAll('[data-sky-zoom="0"], [data-sky-zoom="0.667"]').forEach((b) => { b.hidden = S.zoom === 1; }); // sem zoom não há nada a afastar nem a repor
    };
    document.querySelectorAll('[data-sky-zoom]').forEach((b) => b.addEventListener('click', () => { const k = +b.dataset.skyZoom; zoomTo(k ? S.zoom * k : 1); }));
    canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey && S.zoom === 1) return; /* sem zoom, a roda continua a fazer scroll à página */ e.preventDefault(); const b = canvas.getBoundingClientRect(); zoomTo(S.zoom * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, px: S.px, py: S.py, moved: false }; });
    canvas.addEventListener('pointermove', (e) => { if (!drag || S.zoom === 1) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; S.px = drag.px + dx; S.py = drag.py + dy; draw(); });
    canvas.addEventListener('pointerup', () => { S.dragged = drag?.moved; drag = null; setTimeout(() => { S.dragged = false; }, 0); });
    [['skyLines', 'lines'], ['skyCons', 'cnames'], ['skyMessier', 'messier'], ['skyGrid', 'grid']].forEach(([id, k]) => $(id).addEventListener('change', (e) => { S[k] = e.target.checked; render(); }));
    $('skyRed').addEventListener('click', () => { const cur = document.documentElement.dataset.theme === 'noite'; window.__COSMOS_PREFS?.set('mode', cur ? 'escuro' : 'noite'); $('skyRed').setAttribute('aria-pressed', String(!cur)); });
    $('skyNow').addEventListener('click', (e) => { const b = e.target.closest('.sky-pick'); if (!b) return; select(b.dataset.k === 'body' ? { kind: 'body', body: b.dataset.i } : { kind: b.dataset.k, i: +b.dataset.i }); });
    window.addEventListener('cosmos:local', () => { S.loc = readLoc(); $('skyLoc').textContent = S.loc.name; setTimeUI(); render(); select(S.selected); });
    setInterval(() => { if (S.live && !S.playing && document.visibilityState === 'visible' && location.hash.startsWith('#observar')) { S.time = new Date(); setTimeUI(); render(); } }, 60000);
  }
  // Se o utilizador sair da página antes de o catálogo chegar, a tela fica com largura 0;
  // ao voltar, volta-se a medir e a desenhar em vez de deixar o mapa vazio.
  function reshow() { if (init.done && canvas && S.data) { requestAnimationFrame(() => { if (size()) render(); }); } }
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'observar') { if (init.done) reshow(); else init(); } });
  window.addEventListener('cosmos:data', () => { if (location.hash.slice(1).split('/')[0] === 'observar') init(); }, { once: true });
  window.__COSMOS_SKY = { state: S, render, select };
})();
