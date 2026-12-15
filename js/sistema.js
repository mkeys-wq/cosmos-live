/* COSMOS · Sistema Solar (Fase 2): explorador com posições reais, comparação de corpos, calendário lunar,
   eclipses e aproximações de asteroides.
   Posições: Astronomy Engine (VSOP87/efemérides), no browser. Sondas: trajetórias do JPL Horizons (data/trajectories.json).
   Dados físicos: NASA Planetary Fact Sheet (https://nssdc.gsfc.nasa.gov/planetary/factsheet/).
   window.CosmosOrrery cria exploradores (também usado na página das missões). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => n == null || !Number.isFinite(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const AU = 149597870.7, C = 299792.458, DAY = 86400e3;
  const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const TZ = 'Europe/Lisbon';
  const dfmt = (d, o) => d.toLocaleDateString('pt-PT', { timeZone: TZ, ...o });

  // NASA Planetary Fact Sheet (valores médios). day_h = duração do dia solar; year_d = período orbital.
  const FACT = {
    sol: { name: 'Sol', diam: 1392700, mass: 1988500, g: 274, temp: 5500, day_h: 609.1, year_d: null, color: '#ffd27a' },
    mercurio: { name: 'Mercúrio', body: 'Mercury', diam: 4879, mass: 0.330, g: 3.7, temp: 167, day_h: 4222.6, year_d: 88.0, inc: 7.0, ecc: 0.206, a: 0.387, color: '#a8a29a' },
    venus: { name: 'Vénus', body: 'Venus', diam: 12104, mass: 4.87, g: 8.9, temp: 464, day_h: 2802.0, year_d: 224.7, inc: 3.4, ecc: 0.007, a: 0.723, color: '#e8c48a' },
    terra: { name: 'Terra', body: 'Earth', diam: 12756, mass: 5.97, g: 9.8, temp: 15, day_h: 24.0, year_d: 365.2, inc: 0.0, ecc: 0.017, a: 1.0, color: '#5b9be0' },
    lua: { name: 'Lua', diam: 3475, mass: 0.073, g: 1.6, temp: -20, day_h: 708.7, year_d: 27.3, color: '#c9c9c9' },
    marte: { name: 'Marte', body: 'Mars', diam: 6792, mass: 0.642, g: 3.7, temp: -65, day_h: 24.7, year_d: 687.0, inc: 1.8, ecc: 0.094, a: 1.524, color: '#d0683a' },
    jupiter: { name: 'Júpiter', body: 'Jupiter', diam: 142984, mass: 1898, g: 23.1, temp: -110, day_h: 9.9, year_d: 4331, inc: 1.3, ecc: 0.049, a: 5.204, color: '#d4a777' },
    saturno: { name: 'Saturno', body: 'Saturn', diam: 120536, mass: 568, g: 9.0, temp: -140, day_h: 10.7, year_d: 10747, inc: 2.5, ecc: 0.052, a: 9.583, color: '#e6cf8f' },
    urano: { name: 'Urano', body: 'Uranus', diam: 51118, mass: 86.8, g: 8.7, temp: -195, day_h: 17.2, year_d: 30589, inc: 0.8, ecc: 0.047, a: 19.19, color: '#9fe3ea' },
    neptuno: { name: 'Neptuno', body: 'Neptune', diam: 49528, mass: 102, g: 11.0, temp: -200, day_h: 16.1, year_d: 59800, inc: 1.8, ecc: 0.010, a: 30.07, color: '#5b82e8' },
    plutao: { name: 'Plutão', body: 'Pluto', diam: 2376, mass: 0.0130, g: 0.7, temp: -225, day_h: 153.3, year_d: 90560, inc: 17.2, ecc: 0.244, a: 39.48, color: '#c8b39a' },
  };
  const PLANETS = ['mercurio', 'venus', 'terra', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno', 'plutao'];
  const PROBE_COLOR = { voyager1: '#7fe0a0', voyager2: '#a0e07f', newhorizons: '#e07fd0', juno: '#e0b37f', europaclipper: '#7fc4e0', juice: '#e0e07f', psyche: '#c79fe0', bepicolombo: '#e08f7f', parker: '#ffd27a' };

  let ROT = null;
  const ecl = (body, date) => {
    const A = window.Astronomy; ROT ||= A.Rotation_EQJ_ECL();
    const v = A.RotateVector(ROT, A.HelioVector(body, date)); return [v.x, v.y, v.z];
  };
  let TRAJ = null, TRAJ_P = null, CORPOS = null;
  const loadTraj = () => TRAJ_P ||= (window.cosmosFetch ? window.cosmosFetch('data/trajectories.json', {}, 15000) : fetch('data/trajectories.json'))
    .then((r) => r.ok ? r.json() : null).then((d) => { TRAJ = d; return d; }).catch(() => null);
  const loadCorpos = () => CORPOS ? Promise.resolve(CORPOS) : fetch('data/curated/corpos.json').then((r) => r.json()).then((d) => (CORPOS = Object.fromEntries(d.corpos.map((c) => [c.slug, c])))).catch(() => ({}));
  const tOf = (p) => Date.parse(p[0] + 'T00:00:00Z');
  function probeAt(pr, t) {
    const pts = [...pr.past, ...pr.future];
    if (!pts.length || t < tOf(pts[0])) return null;
    if (t >= tOf(pts.at(-1))) return { pos: pts.at(-1).slice(1), last: true, date: pts.at(-1)[0] };
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tOf(pts[m]) <= t) lo = m; else hi = m; }
    const a = pts[lo], b = pts[hi], f = (t - tOf(a)) / (tOf(b) - tOf(a));
    return { pos: [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * f), last: false, predicted: lo >= pr.past.length - 1 && pr.future.length > 0 && t > tOf(pr.past.at(-1)) };
  }

  // ===================================================================== explorador
  function Orrery(root, opts = {}) {
    const S = { t: Date.now(), playing: false, speed: 1, view: opts.view || 'interior', scaleMode: opts.view === 'sondas' ? 'sqrt' : 'linear', zoom: 1, yaw: 0, pitch: opts.pitch ?? 35, sel: opts.select || null, orbits: {}, probes: opts.probes !== false, hover: null };
    const VIEWS = { interior: 1.9, exterior: 33, sondas: 180 };
    root.innerHTML = `
      <div class="orx">
        <div class="orx-canvas-wrap"><canvas class="orx-canvas" role="img" aria-label="Posições reais dos planetas${S.probes ? ' e das sondas' : ''} à volta do Sol"></canvas>
          <div class="orx-zoom" role="group" aria-label="Zoom"><button type="button" class="sky-city" data-oz="1.4" aria-label="Aproximar">+</button><button type="button" class="sky-city" data-oz="0.714" aria-label="Afastar">−</button></div>
          <p class="orx-scale" aria-live="polite"></p></div>
        <div class="orx-side">
          <div class="orx-ctl">
            <div class="plan-row orx-views" role="group" aria-label="Vista">${[['interior', 'Planetas interiores'], ['exterior', 'Até Neptuno'], ['sondas', 'Sondas no espaço profundo']].map(([k, l]) => `<button type="button" class="sky-city" data-ov="${k}" aria-pressed="${S.view === k}">${l}</button>`).join('')}</div>
            <label class="pn-date">Data <input type="date" class="orx-date"></label>
            <div class="plan-row" role="group" aria-label="Tempo"><button type="button" class="sky-city orx-play" aria-pressed="false">▶ Animar</button><button type="button" class="sky-city orx-now">Hoje</button>
              <label class="pn-date orx-speed-l">Velocidade <select class="orx-speed"><option value="1">1 dia por segundo</option><option value="7">1 semana por segundo</option><option value="30" selected>1 mês por segundo</option><option value="365">1 ano por segundo</option><option value="-30">1 mês por segundo, para trás</option></select></label></div>
            <label class="pn-date">Inclinação da vista <input type="range" class="orx-pitch" min="0" max="75" value="${S.pitch}"></label>
            <label class="pn-date">Escala das distâncias <select class="orx-scalesel"><option value="linear">Real (proporcional)</option><option value="sqrt">Comprimida (raiz quadrada)</option></select></label>
          </div>
          <div class="object-panel orx-panel" aria-live="polite"></div>
        </div>
      </div>`;
    const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    const $q = (s) => root.querySelector(s);
    let W = 0, H = 0, raf = 0, last = 0, hits = [];
    function size() {
      const w = cv.parentElement.clientWidth; if (!(w > 50)) return false;
      const h = Math.round(Math.min(w * 0.78, 640)); const dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); W = w; H = h; return true;
    }
    const sc = () => { const R = VIEWS[S.view]; const half = Math.min(W, H) / 2 - 18; return (S.scaleMode === 'sqrt' ? half / Math.sqrt(R) : half / R) * S.zoom; };
    function proj([x, y, z]) {
      const r = Math.hypot(x, y, z) || 1e-9, f = S.scaleMode === 'sqrt' ? Math.sqrt(r) / r : 1, k = sc() * f;
      const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), X = x * cy - y * sy, Y = x * sy + y * cy;
      const p = S.pitch * Math.PI / 180;
      return [W / 2 + X * k, H / 2 - (Y * Math.cos(p) + z * Math.sin(p)) * k, Y * Math.sin(p)];
    }
    function orbit(key) {
      // órbita real: posições durante um período, centrado na data (recalculada se a data se afastar muito)
      const f = FACT[key], per = f.year_d * DAY, o = S.orbits[key];
      if (o && Math.abs(S.t - o.t) < per * 0.5) return o.pts;
      const n = 160, pts = [];
      for (let i = 0; i <= n; i++) pts.push(ecl(f.body, new Date(S.t - per / 2 + per * i / n)));
      S.orbits[key] = { t: S.t, pts }; return pts;
    }
    function draw() {
      if (!W && !size()) return;
      ctx.clearRect(0, 0, W, H); hits = [];
      const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, '#0d1428'); g.addColorStop(1, '#05070e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const date = new Date(S.t);
      // órbitas
      for (const k of PLANETS) {
        const pts = orbit(k).map(proj);
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = k === S.sel ? 'rgba(255,181,119,.7)' : 'rgba(123,180,227,.22)'; ctx.lineWidth = k === S.sel ? 1.6 : 1; ctx.stroke();
      }
      // sondas: trajetória real do JPL
      if (S.probes && TRAJ) for (const pr of TRAJ.probes) {
        const col = PROBE_COLOR[pr.key] || '#ddd';
        const past = pr.past.filter((p) => tOf(p) <= S.t).map((p) => proj(p.slice(1)));
        ctx.strokeStyle = col; ctx.globalAlpha = pr.key === S.sel ? 0.95 : 0.55; ctx.lineWidth = pr.key === S.sel ? 1.8 : 1.1;
        ctx.beginPath(); past.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        if (pr.future.length) {
          ctx.setLineDash([3, 4]); ctx.beginPath(); const fut = [pr.past.at(-1), ...pr.future].filter((p) => tOf(p) >= Math.min(S.t, tOf(pr.past.at(-1)))).map((p) => proj(p.slice(1)));
          fut.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.globalAlpha = 1;
        const at = probeAt(pr, S.t); if (!at) continue;
        const [x, y] = proj(at.pos);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y + 3); ctx.lineTo(x - 4, y + 3); ctx.closePath(); ctx.fill();
        ctx.font = '10px "Space Mono", monospace'; ctx.fillStyle = col; ctx.fillText(pr.name, x + 7, y + 3);
        hits.push({ x, y, key: pr.key, kind: 'probe' });
      }
      // Sol
      const [sx, sy] = proj([0, 0, 0]);
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 16); sg.addColorStop(0, '#fff3c0'); sg.addColorStop(0.4, '#ffb14a'); sg.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 16, 0, 7); ctx.fill();
      // planetas (tamanhos ilustrativos)
      const pl = PLANETS.map((k) => ({ k, p: proj(ecl(FACT[k].body, date)) })).sort((a, b) => a.p[2] - b.p[2]);
      for (const { k, p: [x, y] } of pl) {
        const f = FACT[k], r = Math.max(2.5, Math.min(9, Math.log10(f.diam) * 2.2 - 5.5));
        if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
        ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        if (k === 'saturno') { ctx.strokeStyle = 'rgba(230,207,143,.7)'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.9, r * 0.6, -0.3, 0, 7); ctx.stroke(); }
        if (k === S.sel) { ctx.strokeStyle = '#FFB577'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.stroke(); }
        if (k === S.sel || Math.hypot(x - sx, y - sy) > 30) { ctx.font = '11px "Space Grotesk", sans-serif'; ctx.fillStyle = 'rgba(232,236,244,.85)'; ctx.fillText(f.name, x + r + 4, y - r - 2); } // nomes junto ao Sol sobrepõem-se
        hits.push({ x, y, key: k, kind: 'planet' });
      }
      $q('.orx-scale').textContent = `${dfmt(date, { day: 'numeric', month: 'long', year: 'numeric' })} · ${S.scaleMode === 'sqrt' ? 'distâncias comprimidas (raiz quadrada): a direção é real, a distância não é proporcional' : 'distâncias proporcionais'} · tamanhos dos planetas ilustrativos · zoom ${nf(S.zoom, 1)}×`;
      $q('.orx-date').value = new Date(S.t).toISOString().slice(0, 10);
    }
    function panel() {
      const box = $q('.orx-panel'); const k = S.sel;
      if (!k) { box.innerHTML = '<p class="muted">Toca num planeta ou numa sonda para ver os dados.</p>'; return; }
      const date = new Date(S.t), E = ecl('Earth', date);
      if (FACT[k]) {
        const f = FACT[k], c = CORPOS?.[k], p = ecl(f.body, date);
        const rs = Math.hypot(...p), re = Math.hypot(p[0] - E[0], p[1] - E[1], p[2] - E[2]);
        box.innerHTML = `<span class="home-kicker">Planeta${k === 'plutao' ? ' anão' : ''} · posição em ${dfmt(date, { day: 'numeric', month: 'short', year: 'numeric' })}</span><h3>${esc(f.name)}</h3>
          <dl class="op-facts">
            <div><dt>Distância ao Sol</dt><dd>${nf(rs, 3)} UA<br><small class="muted">${nf(rs * AU / 1e6)} milhões de km</small></dd></div>
            ${k !== 'terra' ? `<div><dt>Distância à Terra</dt><dd>${nf(re, 3)} UA<br><small class="muted">luz: ${re * AU / C < 3600 ? nf(re * AU / C / 60, 1) + ' min' : nf(re * AU / C / 3600, 1) + ' h'}</small></dd></div>` : ''}
            <div><dt>Ano (período orbital)</dt><dd>${f.year_d < 1000 ? nf(f.year_d, 1) + ' dias' : nf(f.year_d / 365.25, 1) + ' anos'}</dd></div>
            <div><dt>Inclinação da órbita</dt><dd>${nf(f.inc, 1)}°</dd></div>
            <div><dt>Excentricidade</dt><dd>${nf(f.ecc, 3)}</dd></div>
            <div><dt>Luas</dt><dd>${esc(c?.moons || '—')}</dd></div>
          </dl>
          <p><a class="inline-cta" href="/universo/${k}.html">Ficha completa →</a></p>
          <p class="sky-note">Posição calculada no teu browser (Astronomy Engine). Inclinação e excentricidade: NASA Planetary Fact Sheet.</p>`;
      } else if (!TRAJ) {
        box.innerHTML = '<p class="muted">As trajetórias das sondas (JPL Horizons) ainda não estão disponíveis. Os planetas continuam a ser calculados no teu browser.</p>';
      } else {
        const pr = TRAJ.probes.find((x) => x.key === k); const at = pr && probeAt(pr, S.t);
        if (!pr) return;
        const rs = at ? Math.hypot(...at.pos) : null, re = at ? Math.hypot(at.pos[0] - E[0], at.pos[1] - E[1], at.pos[2] - E[2]) : null;
        box.innerHTML = `<span class="home-kicker">Sonda · trajetória do JPL Horizons</span><h3>${esc(pr.name)}</h3>
          ${at ? `<dl class="op-facts"><div><dt>Distância ao Sol</dt><dd>${nf(rs, rs < 10 ? 3 : 1)} UA</dd></div><div><dt>Distância à Terra</dt><dd>${nf(re, re < 10 ? 3 : 1)} UA<br><small class="muted">luz: ${re * AU / C < 3600 ? nf(re * AU / C / 60, 1) + ' min' : nf(re * AU / C / 3600, 1) + ' h'}</small></dd></div></dl>
            <p class="muted">${at.last ? `Última posição com dados: ${esc(at.date)}.` : at.predicted ? 'Posição prevista pelo JPL (trajetória planeada).' : 'Posição real interpolada a partir dos dados do JPL.'}</p>` : '<p class="muted">Nesta data a sonda ainda não tinha sido lançada.</p>'}
          <p class="muted">Percurso: ${esc(pr.past[0]?.[0])} → ${esc(pr.past.at(-1)?.[0])}${pr.future.length ? ` (linha tracejada: trajetória prevista até ${esc(pr.future.at(-1)[0])})` : ''}${pr.partial ? '. Só o último ano é mostrado: a órbita da Parker dá uma volta ao Sol a cada 88 dias.' : '.'}</p>
          ${pr.mission ? `<p><a class="inline-cta" href="/missoes/${esc(pr.mission)}.html">Página da missão →</a></p>` : ''}`;
      }
    }
    function frame(ts) {
      if (!S.playing) return;
      const dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
      S.t += dt * S.speed * DAY; draw(); panelThrottle();
      raf = requestAnimationFrame(frame);
    }
    let pt = 0; const panelThrottle = () => { const n = performance.now(); if (n - pt > 400) { pt = n; panel(); } };
    function play(on) {
      S.playing = on; $q('.orx-play').setAttribute('aria-pressed', on); $q('.orx-play').textContent = on ? '❚❚ Pausa' : '▶ Animar';
      cancelAnimationFrame(raf); last = 0; if (on) raf = requestAnimationFrame(frame); else panel();
    }
    // controlos
    root.querySelectorAll('[data-ov]').forEach((b) => b.addEventListener('click', () => {
      S.view = b.dataset.ov; S.zoom = 1; S.scaleMode = S.view === 'sondas' ? 'sqrt' : 'linear'; $q('.orx-scalesel').value = S.scaleMode;
      root.querySelectorAll('[data-ov]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw();
    }));
    root.querySelectorAll('[data-oz]').forEach((b) => b.addEventListener('click', () => { S.zoom = Math.min(20, Math.max(0.3, S.zoom * +b.dataset.oz)); draw(); }));
    $q('.orx-play').addEventListener('click', () => play(!S.playing));
    $q('.orx-now').addEventListener('click', () => { S.t = Date.now(); draw(); panel(); });
    $q('.orx-speed').addEventListener('change', (e) => { S.speed = +e.target.value; });
    $q('.orx-speed').value = '30'; S.speed = 30;
    $q('.orx-date').addEventListener('change', (e) => { const t = Date.parse(e.target.value + 'T12:00:00Z'); if (Number.isFinite(t)) { S.t = t; draw(); panel(); } });
    $q('.orx-pitch').addEventListener('input', (e) => { S.pitch = +e.target.value; draw(); });
    $q('.orx-scalesel').addEventListener('change', (e) => { S.scaleMode = e.target.value; draw(); });
    let drag = null;
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, moved: false }; });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) { drag.moved = true; cv.setPointerCapture?.(e.pointerId); }
      if (drag.moved) { S.yaw = drag.yaw + dx / 200; S.pitch = Math.max(0, Math.min(75, drag.pitch + dy / 4)); $q('.orx-pitch').value = S.pitch; draw(); }
    });
    cv.addEventListener('pointerup', (e) => {
      if (drag && !drag.moved) {
        const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
        let best = null, bd = 16; for (const h of hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h; } }
        if (best) { S.sel = best.key; draw(); panel(); }
      }
      drag = null;
    });
    cv.addEventListener('pointercancel', () => { drag = null; });
    cv.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); S.zoom = Math.min(20, Math.max(0.3, S.zoom * (e.deltaY < 0 ? 1.2 : 0.83))); draw(); }, { passive: false });
    new ResizeObserver(() => { if (size()) draw(); }).observe(cv.parentElement);
    document.addEventListener('visibilitychange', () => { if (document.hidden && S.playing) play(false); });
    if (S.probes) loadTraj().then(() => { draw(); panel(); });
    loadCorpos().then(() => panel());
    size(); draw(); panel();
    return { state: S, draw, play, hits: () => hits.map((h) => ({ ...h })), select: (k) => { S.sel = k; draw(); panel(); }, setView: (v) => root.querySelector(`[data-ov="${v}"]`)?.click(), stop: () => play(false) };
  }

  // ===================================================================== comparação
  function compare(root) {
    const keys = ['sol', 'mercurio', 'venus', 'terra', 'lua', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno', 'plutao'];
    let sel = ['terra', 'marte', 'jupiter'];
    const ROWS = [
      ['diam', 'Diâmetro', (v) => nf(v) + ' km', (v) => v / 12756],
      ['mass', 'Massa', (v) => { const kg = v * 1e24, e = Math.floor(Math.log10(kg)); return `${nf(kg / 10 ** e, 2)} × 10${String(e).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('')} kg`; }, (v) => v / 5.97],
      ['g', 'Gravidade à superfície', (v) => nf(v, 1) + ' m/s²', (v) => v / 9.8],
      ['temp', 'Temperatura média', (v) => nf(v) + ' °C', null],
      ['day_h', 'Duração do dia', (v) => v < 48 ? nf(v, 1) + ' h' : nf(v / 24, 1) + ' dias terrestres', (v) => v / 24],
      ['year_d', 'Duração do ano', (v) => v == null ? '—' : v < 1000 ? nf(v, 1) + ' dias' : nf(v / 365.25, 1) + ' anos', (v) => v / 365.2],
    ];
    root.innerHTML = `<div class="cmp-pick" role="group" aria-label="Corpos a comparar">${keys.map((k) => `<label class="cmp-chip"><input type="checkbox" value="${k}"${sel.includes(k) ? ' checked' : ''}> ${esc(FACT[k].name)}</label>`).join('')}</div>
      <div class="cmp-discs"></div><div class="cmp-table"></div>
      <p class="sky-note">Discos desenhados à escala dos diâmetros reais. Valores: NASA Planetary Fact Sheet (médias). A temperatura do Sol é a da superfície visível (fotosfera). "Dia" é o dia solar: de um meio-dia ao seguinte.</p>`;
    function render() {
      const items = sel.map((k) => ({ k, ...FACT[k] }));
      const discs = root.querySelector('.cmp-discs');
      if (!items.length) { discs.innerHTML = '<p class="muted">Escolhe pelo menos um corpo.</p>'; root.querySelector('.cmp-table').innerHTML = ''; return; }
      const W = 900, H = 260, maxD = Math.max(...items.map((i) => i.diam)), gap = 14, MINW = 74;
      // cada corpo ocupa pelo menos MINW px (para o nome caber); a escala dos discos é a mesma para todos
      let scale = (W - gap * (items.length + 1)) / items.reduce((s, i) => s + i.diam, 0);
      for (let k = 0; k < 4; k++) { const small = items.filter((i) => i.diam * scale < MINW); const big = items.filter((i) => i.diam * scale >= MINW); if (!big.length) break; scale = (W - gap * (items.length + 1) - MINW * small.length) / big.reduce((s, i) => s + i.diam, 0); }
      scale = Math.min(scale, (H - 40) / maxD);
      let x = gap; const parts = [];
      for (const i of items) {
        const slot = Math.max(i.diam * scale, MINW);
        const r = i.diam * scale / 2, cx = x + slot / 2, cy = H - 30 - r;
        parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${Math.max(r, 0.6).toFixed(2)}" fill="${i.color}"/>${i.k === 'saturno' ? `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(r * 2.3).toFixed(1)}" ry="${(r * 0.45).toFixed(1)}" fill="none" stroke="rgba(230,207,143,.6)"/>` : ''}<text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle">${esc(i.name)}</text>${r < 2 ? `<text x="${cx.toFixed(1)}" y="${(cy - 8).toFixed(1)}" text-anchor="middle" class="cmp-tiny">▼</text>` : ''}`);
        x += slot + gap;
      }
      discs.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="cmp-svg" role="img" aria-label="Tamanhos à escala: ${items.map((i) => i.name + ' ' + nf(i.diam) + ' km').join(', ')}">${parts.join('')}</svg>`;
      root.querySelector('.cmp-table').innerHTML = `<div class="table-scroll"><table class="data-table cmp-t"><thead><tr><th scope="col"></th>${items.map((i) => `<th scope="col">${esc(i.name)}</th>`).join('')}</tr></thead><tbody>
        ${ROWS.map(([f, label, fmt, rel]) => {
          const vals = items.map((i) => i[f]); const max = Math.max(...vals.filter((v) => v != null).map((v) => Math.abs(v)));
          return `<tr><th scope="row">${label}</th>${items.map((i) => { const v = i[f]; if (v == null) return '<td>—</td>'; const w = f === 'temp' ? null : Math.max(2, Math.log10(1 + Math.abs(v) / max * 9) * 100);
            return `<td><span class="cmp-v">${fmt(v)}</span>${w != null ? `<span class="cmp-bar" style="--w:${w.toFixed(0)}%;--c:${i.color}"></span>` : `<span class="cmp-temp" style="--p:${Math.max(0, Math.min(100, (v + 230) / 7.3)).toFixed(0)}%"></span>`}${rel && i.k !== 'terra' && f !== 'temp' ? `<small class="muted">${nf(rel(v), rel(v) < 10 ? 2 : 0)} × Terra</small>` : ''}</td>`; }).join('')}</tr>`;
        }).join('')}</tbody></table></div><p class="sky-note">Barras em escala logarítmica (as diferenças entre o Sol e os planetas são de milhões de vezes); o número é o valor real.</p>`;
    }
    root.querySelector('.cmp-pick').addEventListener('change', (e) => {
      if (e.target.checked) sel = keys.filter((k) => sel.includes(k) || k === e.target.value); else sel = sel.filter((k) => k !== e.target.value);
      render();
    });
    render();
  }

  // ===================================================================== calendário lunar e eclipses
  function moonSVG(phaseDeg, size = 34) {
    // fase: 0 = nova, 180 = cheia. Terminador desenhado como elipse; hemisfério iluminado à direita no crescente (hemisfério norte)
    const r = size / 2 - 1, c = size / 2, k = Math.cos(phaseDeg * Math.PI / 180); // 1 nova → −1 cheia
    const waxing = phaseDeg < 180, rx = Math.abs(k) * r;
    const lit = waxing
      ? `M${c} ${c - r} A${r} ${r} 0 0 1 ${c} ${c + r} A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} ${c} ${c - r}Z`
      : `M${c} ${c - r} A${r} ${r} 0 0 0 ${c} ${c + r} A${rx} ${r} 0 0 ${k > 0 ? 1 : 0} ${c} ${c - r}Z`;
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="#1a1f2e"/><path d="${lit}" fill="#e9e4d4"/></svg>`;
  }
  function lunarCalendar(root) {
    const A = window.Astronomy; let base = new Date(); base = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1));
    const QN = ['Lua nova', 'Quarto crescente', 'Lua cheia', 'Quarto minguante'];
    function render() {
      const y = base.getUTCFullYear(), m = base.getUTCMonth(), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const first = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
      const quarters = []; let q = A.SearchMoonQuarter(new Date(Date.UTC(y, m, 1) - 2 * DAY));
      while (q.time.date < new Date(Date.UTC(y, m + 1, 1))) { if (q.time.date >= new Date(Date.UTC(y, m, 1))) quarters.push(q); q = A.NextMoonQuarter(q); }
      const today = new Date().toISOString().slice(0, 10);
      let cells = '<div class="lc-dow" aria-hidden="true">' + ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => `<span>${d}</span>`).join('') + '</div><ol class="lc-grid">';
      for (let i = 0; i < first; i++) cells += '<li class="lc-pad" aria-hidden="true"></li>';
      for (let d = 1; d <= days; d++) {
        const t = new Date(Date.UTC(y, m, d, 21)); // 21 h UTC: a Lua ao serão em Portugal
        const ph = A.MoonPhase(t), ill = A.Illumination('Moon', t).phase_fraction;
        const qd = quarters.find((x) => x.time.date.getUTCDate() === d);
        const iso = t.toISOString().slice(0, 10);
        cells += `<li class="${iso === today ? 'lc-today' : ''}${qd ? ' lc-q' : ''}" aria-label="${d} de ${MESES[m]}: ${nf(ill * 100)} % iluminada${qd ? ', ' + QN[qd.quarter] : ''}"><span class="lc-d">${d}</span>${moonSVG(ph)}<span class="lc-i">${nf(ill * 100)}%</span>${qd ? `<span class="lc-qn">${QN[qd.quarter]}<br>${qd.time.date.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: TZ })}</span>` : ''}</li>`;
      }
      cells += '</ol>';
      root.innerHTML = `<div class="lc-head"><button type="button" class="sky-city" data-lc="-1" aria-label="Mês anterior">←</button><h3>${MESES[m][0].toUpperCase() + MESES[m].slice(1)} de ${y}</h3><button type="button" class="sky-city" data-lc="1" aria-label="Mês seguinte">→</button></div>${cells}
        <p class="sky-note">Fase e iluminação às 21 h de Portugal, calculadas no teu browser (Astronomy Engine); horas das fases principais em hora de Portugal continental. Desenho do terminador como se vê do hemisfério norte.</p>`;
      root.querySelectorAll('[data-lc]').forEach((b) => b.addEventListener('click', () => { base = new Date(Date.UTC(y, m + +b.dataset.lc, 1)); render(); }));
    }
    render();
  }
  function eclipses(root) {
    const A = window.Astronomy, obs = new A.Observer(38.7223, -9.1393, 0), now = new Date();
    const KIND = { penumbral: 'penumbral', partial: 'parcial', total: 'total', annular: 'anular', hybrid: 'híbrido' };
    const lun = []; let e = A.SearchLunarEclipse(now);
    for (let i = 0; i < 6; i++) { const t = e.peak.date; const eq = A.Equator('Moon', e.peak, obs, true, true); const alt = A.Horizon(e.peak, obs, eq.ra, eq.dec, 'normal').altitude; lun.push({ t, kind: e.kind, alt }); e = A.NextLunarEclipse(e.peak); }
    const sol = []; let s = A.SearchGlobalSolarEclipse(now);
    for (let i = 0; i < 6; i++) { let loc = null; try { const l = A.SearchLocalSolarEclipse(new Date(s.peak.date.getTime() - 2 * DAY), obs); if (Math.abs(l.peak.time.date - s.peak.date) < 1.5 * DAY) loc = l; } catch { /* nenhum */ } sol.push({ t: s.peak.date, kind: s.kind, lat: s.latitude, lon: s.longitude, loc }); s = A.NextGlobalSolarEclipse(s.peak); }
    const d = (t) => dfmt(t, { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + t.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
    root.innerHTML = `<div class="ecl-cols">
      <div><h3 class="cx-h3">Eclipses da Lua</h3><ul class="ecl-list">${lun.map((x) => `<li><span class="ecl-k k-${x.kind}">${esc(KIND[x.kind])}</span><strong>${d(x.t)}</strong><span class="muted">${x.alt > 0 ? `visível em Lisboa (Lua a ${nf(x.alt)}°)` : 'Lua abaixo do horizonte em Lisboa no máximo'}</span></li>`).join('')}</ul></div>
      <div><h3 class="cx-h3">Eclipses do Sol</h3><ul class="ecl-list">${sol.map((x) => `<li><span class="ecl-k k-${x.kind}">${esc(KIND[x.kind] || x.kind)}</span><strong>${d(x.t)}</strong><span class="muted">${x.lat != null ? `máximo em ${nf(Math.abs(x.lat), 0)}° ${x.lat >= 0 ? 'N' : 'S'}, ${nf(Math.abs(x.lon), 0)}° ${x.lon >= 0 ? 'E' : 'O'}` : 'só parcial, perto dos polos'}${x.loc && x.loc.peak.altitude > 0 ? ` · em Lisboa: ${esc(KIND[x.loc.kind] || x.loc.kind)}, ${nf(x.loc.obscuration * 100)} % do Sol tapado` : ' · não visível em Lisboa'}</span></li>`).join('')}</ul></div></div>
      <p class="sky-note">Calculado no teu browser com o Astronomy Engine. Hora de Portugal continental. Nunca olhes para o Sol sem filtro certificado (ISO 12312-2), nem durante um eclipse parcial.</p>`;
  }
  async function approaches(root) {
    let d; try { const r = await (window.cosmosFetch ? window.cosmosFetch('data/close-approaches.json', {}, 15000) : fetch('data/close-approaches.json')); d = await r.json(); } catch { root.innerHTML = '<p class="muted">Dados de aproximações indisponíveis de momento.</p>'; return; }
    const a = (d.approaches || []).filter((x) => Date.parse(x.date) > Date.now()).slice(0, 60);
    if (!a.length) { root.innerHTML = '<p class="muted">Sem aproximações próximas no catálogo.</p>'; return; }
    const W = 900, H = 300, L = 54, R = 20, T = 16, B = 36;
    const t0 = Date.now(), t1 = Math.max(...a.map((x) => Date.parse(x.date))), maxLD = Math.max(20, ...a.map((x) => x.dist_ld));
    const X = (t) => L + (t - t0) / (t1 - t0) * (W - L - R), Y = (ld) => T + (ld / maxLD) * (H - T - B);
    const yrs = []; for (let y = new Date().getUTCFullYear() + 1; Date.UTC(y, 0, 1) < t1; y++) yrs.push(y);
    const dots = a.map((x, i) => { const rr = Math.max(3, Math.min(14, Math.sqrt((x.diameter_max_m || 50)) / 2)); return `<circle cx="${X(Date.parse(x.date)).toFixed(1)}" cy="${Y(x.dist_ld).toFixed(1)}" r="${rr.toFixed(1)}" class="ap-dot" tabindex="0" data-i="${i}"><title>${esc(x.designation)} · ${dfmt(new Date(x.date), { day: 'numeric', month: 'short', year: 'numeric' })} · ${nf(x.dist_ld, 1)} distâncias lunares · ${esc(x.diameter_label)}</title></circle>`; }).join('');
    root.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="ap-svg" role="img" aria-label="Próximas ${a.length} aproximações de asteroides à Terra: data e distância">
      <line x1="${L}" y1="${Y(1)}" x2="${W - R}" y2="${Y(1)}" class="ap-moon"/><text x="${W - R}" y="${Y(1) - 4}" text-anchor="end" class="ap-lab">distância da Lua</text>
      ${[0, 5, 10, 15, 20].filter((v) => v <= maxLD).map((v) => `<text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" class="ap-lab">${v}</text><line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="ap-grid"/>`).join('')}
      ${yrs.map((y) => `<line x1="${X(Date.UTC(y, 0, 1))}" x2="${X(Date.UTC(y, 0, 1))}" y1="${T}" y2="${H - B}" class="ap-grid"/><text x="${X(Date.UTC(y, 0, 1))}" y="${H - 14}" text-anchor="middle" class="ap-lab">${y}</text>`).join('')}
      <text x="12" y="${T + 4}" class="ap-lab" transform="rotate(-90 12 ${H / 2})" text-anchor="middle" dx="${-(H / 2 - T)}">distância (em distâncias lunares)</text>
      <circle cx="${L}" cy="${T}" r="4" fill="#5b9be0"/><text x="${L + 8}" y="${T + 4}" class="ap-lab">Terra (topo do gráfico = 0)</text>
      ${dots}</svg><p class="ap-info muted" aria-live="polite">Toca num ponto para ver o asteroide.</p>
      <p class="sky-note">${a.length} aproximações previstas a menos de 0,05 UA (cerca de ${nf(0.05 * AU / 384400)} distâncias lunares), segundo o NASA/JPL CNEOS. Tamanho do ponto proporcional ao diâmetro estimado (raiz quadrada). Distâncias nominais calculadas pelo JPL; os asteroides com probabilidade de impacto estão na lista Sentry, na página dos asteroides.</p>`;
    root.querySelector('.ap-svg').addEventListener('click', (e) => { const c = e.target.closest('.ap-dot'); if (!c) return; const x = a[+c.dataset.i]; root.querySelector('.ap-info').innerHTML = `<strong>${esc(x.designation)}</strong> · ${dfmt(new Date(x.date), { day: 'numeric', month: 'long', year: 'numeric' })} · a ${nf(x.dist_ld, 1)} distâncias lunares (${nf(x.dist_km / 1e6, 2)} milhões de km) · ${esc(x.diameter_label)} · ${nf(x.v_rel_kms, 1)} km/s`; });
    root.querySelector('.ap-svg').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  }

  // ===================================================================== arranque
  function whenVisible(el, fn) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { fn(); return; }
    const ph = el.querySelector(':scope > .home-empty');
    if (ph) ph.textContent = 'Calculado quando esta parte da página fica visível.';
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: '600px 0px' });
    io.observe(el);
  }
  let main = null;
  function init() {
    if (init.done || !$('orxMain')) return;
    if (!window.Astronomy) { $('orxMain').innerHTML = '<div class="home-empty">O motor de cálculo astronómico não carregou. Recarrega a página.</div>'; return; }
    init.done = true;
    try { main = Orrery($('orxMain'), { view: 'interior', select: 'terra' }); } catch (e) { $('orxMain').innerHTML = '<div class="home-empty">Não foi possível desenhar o Sistema Solar.</div>'; console.error(e); }
    // os blocos abaixo do explorador só são calculados quando chegam perto do ecrã (menos trabalho ao abrir a página)
    whenVisible($('cmpBodies'), () => { try { compare($('cmpBodies')); } catch (e) { console.error(e); } });
    whenVisible($('lunarCal'), () => { try { lunarCalendar($('lunarCal')); } catch (e) { $('lunarCal').innerHTML = '<p class="muted">Calendário lunar indisponível.</p>'; console.error(e); } });
    whenVisible($('eclipseList'), () => { try { eclipses($('eclipseList')); } catch (e) { $('eclipseList').innerHTML = '<p class="muted">Cálculo dos eclipses indisponível.</p>'; console.error(e); } });
    whenVisible($('approachChart'), () => approaches($('approachChart')));
  }
  let mis = null;
  function initMissions() {
    if (mis || !$('orxMissions') || !window.Astronomy) return;
    try { mis = Orrery($('orxMissions'), { view: 'sondas', pitch: 20, select: 'voyager1' }); } catch (e) { console.error(e); }
  }
  const route = () => location.hash.slice(1).split('/')[0];
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'sistema-solar') init(); else main?.stop(); if (e.detail === 'missoes') initMissions(); else mis?.stop(); });
  function start() { if (route() === 'sistema-solar') init(); if (route() === 'missoes') initMissions(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  window.CosmosOrrery = { create: Orrery, FACT, moonSVG, get main() { return main; }, get missions() { return mis; } };
})();
