/* COSMOS · Efemérides do Sol e da Lua para o local preferido: nascer, pôr, crepúsculos, fases, perigeu/apogeu
   e calendário lunar do mês. Cálculos no browser com o Astronomy Engine. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const QN = ['Lua nova', 'Quarto crescente', 'Lua cheia', 'Quarto minguante'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const loc = () => { let l = null; try { l = JSON.parse(localStorage.getItem('cosmos-planetas-local') || 'null'); } catch { /* ignora */ } return l && Number.isFinite(l.lat) ? l : { name: 'Lisboa, Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' }; };
  let month = null; // {y, m} no fuso do local

  function partsIn(d, tz) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).filter((x) => x.type !== 'literal').map((x) => [x.type, +x.value])); return p; }
  function tzOffsetMin(date, tz) {
    const q = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date).filter((x) => x.type !== 'literal').map((x) => [x.type, +x.value]));
    return (Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second) - date.getTime()) / 60000;
  }
  function localMidnight(y, m, d, tz) { let t = Date.UTC(y, m, d); for (let i = 0; i < 2; i++) t = Date.UTC(y, m, d) - tzOffsetMin(new Date(t), tz) * 60000; return new Date(t); }
  const hm = (d, tz) => d ? d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '—';
  const dm = (d, tz) => d.toLocaleString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: tz });

  function moonSvg(ill, waxing, r = 11) {
    const c = r + 1, rx = Math.abs(1 - 2 * ill) * r, S = waxing ? 1 : 0, T = ill < 0.5 ? 1 - S : S;
    const lit = ill < 0.02 ? '' : ill > 0.98 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="#EDE7DA"/>`
      : `<path d="M${c},${c - r} A${r},${r} 0 0 ${S} ${c},${c + r} A${rx.toFixed(2)},${r} 0 0 ${T} ${c},${c - r} Z" fill="#EDE7DA"/>`;
    return `<svg width="${2 * c}" height="${2 * c}" viewBox="0 0 ${2 * c} ${2 * c}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="#2A2E3A" stroke="#4a4f60" stroke-width=".6"/>${lit}</svg>`;
  }

  function render() {
    const out = $('ephOut'); if (!out) return;
    const A = window.Astronomy; if (!A) { out.innerHTML = '<div class="home-empty">O motor de cálculo não carregou.</div>'; return; }
    const L = loc(), tz = L.tz || 'UTC', obs = new A.Observer(L.lat, L.lon, 0);
    $('ephLoc').textContent = L.name;
    const now = new Date(), p = partsIn(now, tz);
    const day0 = localMidnight(p.year, p.month - 1, p.day, tz), t0 = A.MakeTime(day0);
    const find = (body, dir, alt) => { try { return alt == null ? A.SearchRiseSet(body, obs, dir, t0, 1.2)?.date : A.SearchAltitude(body, obs, dir, t0, 1.2, alt)?.date; } catch { return null; } };
    const sr = find('Sun', +1), ss = find('Sun', -1);
    const tw = [['Civil (−6°)', -6], ['Náutico (−12°)', -12], ['Astronómico (−18°)', -18]].map(([n, a]) => [n, find('Sun', +1, a), find('Sun', -1, a)]);
    const mr = find('Moon', +1), ms = find('Moon', -1);
    const tn = A.MakeTime(now), ill = A.Illumination('Moon', tn).phase_fraction, ph = A.MoonPhase(tn);
    const dist = A.GeoMoon(tn); const km = Math.hypot(dist.x, dist.y, dist.z) * 149597870.7;
    let q = A.SearchMoonQuarter(tn); const quarters = []; for (let i = 0; i < 4; i++) { quarters.push(q); q = A.NextMoonQuarter(q); }
    let aps = A.SearchLunarApsis(tn); const apsides = [aps, A.NextLunarApsis(aps)];
    const dayLen = sr && ss ? (ss - sr) / 3600e3 : null;
    const phaseName = ph < 6 || ph > 354 ? 'Lua nova' : ph < 84 ? 'Lua crescente' : ph < 96 ? 'Quarto crescente' : ph < 174 ? 'Crescente gibosa' : ph < 186 ? 'Lua cheia' : ph < 264 ? 'Minguante gibosa' : ph < 276 ? 'Quarto minguante' : 'Lua minguante';
    const polar = !sr && !ss;
    out.innerHTML = `<div class="eph-grid">
      <section class="eph-card"><h3>Sol hoje</h3>${polar ? `<p>${L.lat > 0 === (p.month >= 4 && p.month <= 9) ? 'Sol da meia-noite: o Sol não se põe.' : 'Noite polar: o Sol não nasce.'}</p>` : `
        <dl class="eph-dl"><div><dt>Nascer</dt><dd>${hm(sr, tz)}</dd></div><div><dt>Pôr</dt><dd>${hm(ss, tz)}</dd></div><div><dt>Duração do dia</dt><dd>${dayLen != null ? `${Math.floor(dayLen)} h ${nf((dayLen % 1) * 60)} min` : '—'}</dd></div></dl>`}
        <table class="eph-tbl"><caption>Crepúsculos</caption><thead><tr><th scope="col">Tipo</th><th scope="col">Manhã</th><th scope="col">Tarde</th></tr></thead><tbody>${tw.map(([n, a, b]) => `<tr><th scope="row">${n}</th><td>${hm(a, tz)}</td><td>${hm(b, tz)}</td></tr>`).join('')}</tbody></table>
        <p class="muted">"—" quando o Sol não chega a essa altura neste dia. A noite astronómica (melhor para céu profundo) começa no fim do crepúsculo astronómico.</p></section>
      <section class="eph-card"><h3>Lua agora</h3><div class="eph-moon">${moonSvg(ill, ph < 180, 34)}<div><p class="eph-phase">${phaseName}</p><p>${nf(ill * 100)} % iluminada · ${nf(km)} km da Terra</p><p>Nasce ${hm(mr, tz)} · põe-se ${hm(ms, tz)}</p></div></div>
        <h4>Próximas fases</h4><ul class="eph-list">${quarters.map((x) => `<li>${moonSvg(x.quarter === 0 ? 0 : x.quarter === 2 ? 1 : 0.5, x.quarter === 1, 9)} <strong>${QN[x.quarter]}</strong> <span class="muted">${dm(x.time.date, tz)}</span></li>`).join('')}</ul>
        <h4>Perigeu e apogeu</h4><ul class="eph-list">${apsides.map((a) => `<li><strong>${a.kind === 0 ? 'Perigeu' : 'Apogeu'}</strong> <span class="muted">${dm(a.time.date, tz)} · ${nf(a.dist_km)} km</span></li>`).join('')}</ul></section>
    </div>
    ${calendar(A, tz)}
    <p class="sky-note">Horas locais (${esc(tz)}) para ${esc(L.name)}, calculadas no teu browser com o Astronomy Engine; nascer e pôr com refração padrão e o bordo superior do disco. As fases são instantes globais, iguais em todo o mundo.</p>`;
  }

  function calendar(A, tz) {
    const now = new Date(), p = partsIn(now, tz);
    if (!month) month = { y: p.year, m: p.month - 1 };
    const { y, m } = month, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
    const qs = []; let q = A.SearchMoonQuarter(A.MakeTime(new Date(Date.UTC(y, m, 1) - 2 * 864e5)));
    for (let i = 0; i < 7; i++) { qs.push(q); q = A.NextMoonQuarter(q); }
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<li class="eph-day eph-empty" aria-hidden="true"></li>';
    for (let d = 1; d <= days; d++) {
      const noon = new Date(localMidnight(y, m, d, tz).getTime() + 12 * 3600e3), t = A.MakeTime(noon);
      const ill = A.Illumination('Moon', t).phase_fraction, ph = A.MoonPhase(t);
      const qd = qs.find((x) => { const pp = partsIn(x.time.date, tz); return pp.year === y && pp.month === m + 1 && pp.day === d; });
      const today = p.year === y && p.month === m + 1 && p.day === d;
      cells += `<li class="eph-day${today ? ' eph-today' : ''}${qd ? ' eph-q' : ''}"><span class="eph-dn">${d}</span>${moonSvg(ill, ph < 180, 11)}<span class="sr-only">${d} de ${MESES[m]}: ${nf(ill * 100)} % iluminada${qd ? ', ' + QN[qd.quarter] : ''}</span>${qd ? `<span class="eph-qn" aria-hidden="true">${QN[qd.quarter].replace('Quarto ', '')}</span>` : `<span class="eph-pct" aria-hidden="true">${nf(ill * 100)}%</span>`}</li>`;
    }
    return `<section class="eph-cal"><div class="cal-mhead"><button type="button" class="sky-city" data-eph="-1" aria-label="Mês anterior">←</button><h3 class="cal-mtitle" aria-live="polite">Calendário lunar · ${MESES[m].charAt(0).toUpperCase() + MESES[m].slice(1)} de ${y}</h3><button type="button" class="sky-city" data-eph="1" aria-label="Mês seguinte">→</button><button type="button" class="sky-city" data-eph="0">Este mês</button></div>
      <div class="eph-dow" aria-hidden="true">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((x) => `<span>${x}</span>`).join('')}</div><ul class="eph-days">${cells}</ul>
      <p class="muted">Aspeto da Lua ao meio-dia local, como se vê do hemisfério norte (no hemisfério sul a parte iluminada aparece invertida).</p></section>`;
  }

  function init() {
    if (init.done || !$('efemerides')) return; init.done = true;
    $('efemerides').addEventListener('click', (e) => { const b = e.target.closest('[data-eph]'); if (!b) return; const d = +b.dataset.eph; if (d === 0) month = null; else { month.m += d; if (month.m < 0) { month.m = 11; month.y--; } if (month.m > 11) { month.m = 0; month.y++; } } render(); });
    render();
  }
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'observar') init(); });
  window.addEventListener('cosmos:data', () => { if (location.hash.slice(1).split('/')[0] === 'observar') init(); });
  window.addEventListener('cosmos:local', () => { if (init.done) { month = null; render(); } });
  window.__COSMOS_EPH = { render, moonSvg };
})();
