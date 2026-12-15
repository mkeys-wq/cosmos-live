/* COSMOS · Almanaque (Fase 4).
   1. "O céu de Lisboa nesse momento": em cada acontecimento, uma carta calculada (Astronomy Engine) com a altura e a
      direção do Sol, da Lua e dos planetas nomeados, para saber logo se é visível em Portugal e onde olhar.
   2. Linha do tempo dos próximos 12 meses com todos os acontecimentos, por categoria. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const TZ = 'Europe/Lisbon', LIS = { lat: 38.7223, lon: -9.1393 };
  const DIR16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const dir16 = (az) => DIR16[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
  const BODIES = [['Sun', 'Sol', /\b(sol|solar|solstício|equinócio)\b/i, '#ffd27a'], ['Moon', 'Lua', /\blua|lunar|superlua/i, '#e9e4d4'], ['Mercury', 'Mercúrio', /mercúrio/i, '#a8a29a'], ['Venus', 'Vénus', /vénus|venus/i, '#e8c48a'], ['Mars', 'Marte', /marte/i, '#d0683a'], ['Jupiter', 'Júpiter', /júpiter|jupiter/i, '#d4a777'], ['Saturn', 'Saturno', /saturno/i, '#e6cf8f'], ['Uranus', 'Úrano', /úrano|urano/i, '#9fe3ea'], ['Neptune', 'Neptuno', /neptuno/i, '#5b82e8']];

  function horizon(body, date) {
    const A = window.Astronomy, obs = new A.Observer(LIS.lat, LIS.lon, 0), t = A.MakeTime(date);
    const eq = A.Equator(body, t, obs, true, true), h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal');
    return { alt: h.altitude, az: h.azimuth };
  }
  function skyFigure(title, date0) {
    const main = BODIES.filter(([, , re]) => re.test(title));
    if (!main.length || !window.Astronomy) return '';
    // Planetas: o instante astronómico (oposição, conjunção…) pode ser de dia; mostra-se a melhor hora dessa noite.
    let date = date0, best = false;
    const planets = main.filter((m) => !['Sun', 'Moon'].includes(m[0]));
    if (planets.length) {
      let bt = null, ba = -99;
      for (let t = date0.getTime() - 12 * 3600e3; t <= date0.getTime() + 12 * 3600e3; t += 20 * 60e3) {
        const d = new Date(t); if (horizon('Sun', d).alt > -12) continue;
        const a = Math.min(...planets.map((m) => horizon(m[0], d).alt)); if (a > ba) { ba = a; bt = d; }
      }
      if (bt && ba > 0) { date = bt; best = true; }
    }
    const show = [...new Map([...main, BODIES[0], BODIES[1]].map((b) => [b[0], b])).values()]; // inclui sempre o Sol e a Lua, como referência
    const P = show.map(([b, n, , c]) => ({ b, n, c, main: main.some((m) => m[0] === b), ...horizon(b, date) }));
    const R = 120, CX = 140, CY = 140, xy = (alt, az) => { const r = R * (90 - Math.max(alt, -8)) / 90, th = az * Math.PI / 180; return [CX + r * Math.sin(th), CY - r * Math.cos(th)]; };
    // vista de baixo para cima, norte em cima, este à direita (como numa rosa dos ventos no chão)
    const dots = P.map((p) => { const [x, y] = xy(p.alt, p.az); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${p.main ? 8 : 5}" fill="${p.c}" opacity="${p.alt < 0 ? 0.35 : 1}"/><text x="${(x + 11).toFixed(1)}" y="${(y + 4).toFixed(1)}" class="${p.main ? 'alm-main' : ''}">${esc(p.n)}</text>`; }).join('');
    const vis = P.filter((p) => p.main);
    const sun = P.find((p) => p.b === 'Sun');
    const verdict = vis.length ? vis.map((p) => p.alt > 5 ? `${p.n} a ${nf(p.alt)}° de altura, para ${dir16(p.az)}` : `${p.n} abaixo do horizonte (${nf(p.alt)}°)`).join(' · ') : '';
    const dark = sun.alt < -12 ? 'céu escuro' : sun.alt < 0 ? 'crepúsculo' : 'de dia';
    return `<figure class="alm-sky"><svg viewBox="0 0 300 290" role="img" aria-label="Posição no céu de Lisboa no momento do acontecimento: ${esc(P.map((p) => `${p.n} a ${nf(p.alt)} graus de altura, direção ${dir16(p.az)}`).join('; '))}">
        <circle cx="${CX}" cy="${CY}" r="${R}" fill="${sun.alt > 0 ? '#1d3352' : sun.alt > -12 ? '#121a33' : '#070b18'}" stroke="rgba(232,151,94,.7)"/>
        <circle cx="${CX}" cy="${CY}" r="${R * 60 / 90}" fill="none" stroke="rgba(123,180,227,.15)"/><circle cx="${CX}" cy="${CY}" r="${R * 30 / 90}" fill="none" stroke="rgba(123,180,227,.15)"/>
        ${[['N', 0], ['E', 90], ['S', 180], ['O', 270]].map(([l, az]) => { const [x, y] = xy(-14, az); return `<text x="${x}" y="${y + 4}" text-anchor="middle" class="alm-card">${l}</text>`; }).join('')}
        ${dots}<text x="${CX}" y="284" text-anchor="middle">Lisboa · ${esc(dark)}</text></svg>
      <figcaption><strong>O céu de Lisboa ${best ? `à melhor hora dessa noite (${date.toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ })})` : 'nesse momento'}.</strong> ${esc(verdict)}. Centro: por cima da cabeça; círculo: horizonte; norte em cima e este à direita, como num mapa. Calculado com o Astronomy Engine${sun.alt > -6 && vis.some((p) => p.b !== 'Moon') ? '; com o Sol acima de −6° os planetas são difíceis de ver' : ''}.</figcaption></figure>`;
  }
  function enhanceDetail() {
    const box = $('detailContent'); const cd = box?.querySelector('.event-mega-cd'); if (!cd || box.querySelector('.alm-sky')) return;
    const date = box.querySelector('[data-mega-cd]')?.dataset.megaCd, title = box.querySelector('.event-hero h1')?.textContent || '';
    const tag = box.querySelector('.event-hero-tag')?.textContent || '';
    if (!date || /miss|lança|asteroide/i.test(tag)) return; // missões e asteroides: não há posição a mostrar
    try { const html = skyFigure(title, new Date(date)); if (html) cd.insertAdjacentHTML('afterend', html); } catch (e) { console.error('[almanaque]', e); }
  }

  // ---------- linha do tempo ----------
  function timeline() {
    const host = $('catBento'); if (!host || typeof CATEGORIES === 'undefined' || !CATEGORIES.length) return;
    let box = $('almTimeline');
    if (!box) { box = document.createElement('section'); box.id = 'almTimeline'; box.className = 'ss-sec alm-tl'; box.setAttribute('aria-labelledby', 'almTlH'); host.after(box); }
    const now = Date.now(), end = now + 365 * 86400e3, W = 900, L = 150, R = 12, rowH = 30;
    const cats = CATEGORIES.filter((c) => c.events.some((e) => { const t = Date.parse(e.date); return t > now && t < end; }));
    const X = (t) => L + (t - now) / (end - now) * (W - L - R);
    const months = []; const d0 = new Date(now); for (let m = 1; m <= 12; m++) { const t = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + m, 1); if (t < end) months.push(t); }
    const H = 30 + cats.length * rowH + 10;
    box.innerHTML = `<div class="home-sec-head"><div><span class="home-kicker">Próximos 12 meses</span><h2 id="almTlH" class="sec-h2">Linha do <em>tempo</em></h2></div></div>
      <div class="alm-tl-wrap"><svg viewBox="0 0 ${W} ${H}" class="alm-tl-svg" aria-labelledby="almTlH">
        ${months.map((t) => `<line x1="${X(t)}" x2="${X(t)}" y1="18" y2="${H - 6}" class="alm-g"/><text x="${X(t) + 3}" y="12">${new Date(t).toLocaleDateString('pt-PT', { month: 'short', timeZone: 'UTC' }).replace('.', '')}</text>`).join('')}
        ${cats.map((c, i) => { const y = 30 + i * rowH + rowH / 2; return `<text x="0" y="${y + 4}" class="alm-cat">${esc(c.name)}</text><line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="alm-g"/>` + c.events.map((e, k) => ({ e, k })).filter(({ e }) => { const t = Date.parse(e.date); return t > now && t < end; })
          .map(({ e, k }) => `<a href="#calendario/${esc(c.key)}/${k}" aria-label="${esc(e.title)}, ${new Date(e.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: TZ })}"><circle cx="${X(Date.parse(e.date)).toFixed(1)}" cy="${y}" r="6" fill="${esc(c.color)}" class="alm-dot"><title>${esc(e.title)} · ${new Date(e.date).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: TZ })}</title></circle></a>`).join(''); }).join('')}
      </svg></div>
      <p class="sky-note">Cada ponto é um acontecimento: toca para abrir. Datas em hora de Portugal.</p>`;
  }

  const obs = new MutationObserver(() => enhanceDetail());
  function start() {
    const dc = $('detailContent'); if (dc) obs.observe(dc, { childList: true });
    enhanceDetail(); timeline();
  }
  window.addEventListener('cosmos:data', () => setTimeout(timeline, 0));
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'calendario') setTimeout(() => { timeline(); enhanceDetail(); }, 0); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  window.__COSMOS_ALM = { skyFigure, timeline };
})();
