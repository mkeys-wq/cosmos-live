/* COSMOS · Laboratório: simulações interativas (gravidade, órbitas, movimento orbital, fases, eclipses, marés,
   velocidade da luz, viagens). Física simplificada e indicada em cada simulação; constantes de referência da NASA/IAU. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const reduce = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#E8975E';
  function canvas(id) {
    const c = $(id); if (!c) return null; const dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return { c, x, w, h };
  }
  const human = (s) => {
    if (!isFinite(s)) return '—';
    if (s < 60) return `${nf(s, s < 10 ? 2 : 1)} s`;
    if (s < 3600) return `${Math.floor(s / 60)} min ${nf(s % 60)} s`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ${nf(s % 3600 / 60)} min`;
    if (s < 365.25 * 86400) return `${nf(s / 86400, 1)} dias`;
    const y = s / (365.25 * 86400); return y < 1e3 ? `${nf(y, 1)} anos` : y < 1e6 ? `${nf(y / 1e3, 1)} mil anos` : y < 1e9 ? `${nf(y / 1e6, 1)} milhões de anos` : `${nf(y / 1e9, 1)} mil milhões de anos`;
  };

  // ---------------------------------------------------------------- 1. Gravidade
  const BODIES = [['Lua', 1.62], ['Mercúrio', 3.7], ['Marte', 3.71], ['Vénus', 8.87], ['Terra', 9.81], ['Saturno', 10.44], ['Neptuno', 11.15], ['Júpiter', 24.79], ['Plutão', 0.62], ['Ceres', 0.28], ['Sol', 274]];
  function gravity() {
    const sel = $('gBody'); if (!sel) return;
    sel.innerHTML = BODIES.map(([n, g]) => `<option value="${g}" ${n === 'Marte' ? 'selected' : ''}>${n} (${nf(g, 2)} m/s²)</option>`).join('');
    let anim = 0;
    const run = () => {
      const g = +sel.value, m = +$('gMass').value, h = +$('gH').value, name = sel.options[sel.selectedIndex].text.split(' (')[0];
      $('gMassV').textContent = nf(m); $('gHV').textContent = nf(h);
      const tE = Math.sqrt(2 * h / 9.81), tB = Math.sqrt(2 * h / g);
      $('gOut').innerHTML = `Em ${name}, uma pessoa de ${nf(m)} kg pesa <strong>${nf(m * g)} N</strong>, o mesmo que ${nf(m * g / 9.81, 1)} kg pesariam na Terra. Um objeto largado de ${nf(h)} m cai em <strong>${nf(tB, 2)} s</strong> (na Terra: ${nf(tE, 2)} s). Um salto de 50 cm na Terra chegaria a <strong>${nf(0.5 * 9.81 / g, 2)} m</strong>.`;
      cancelAnimationFrame(anim);
      const K = canvas('gCanvas'); if (!K) return; const { x, w, h: H } = K; const top = 20, bot = H - 20, T = Math.max(tE, tB);
      const draw = (t) => {
        x.clearRect(0, 0, w, H); x.fillStyle = css('--hairline'); x.fillRect(0, bot, w, 2);
        [[w * 0.3, 9.81, 'Terra', '#7BB4E3'], [w * 0.7, g, name, '#E8975E']].forEach(([cx, gg, lab, col]) => {
          const y = top + Math.min(1, 0.5 * gg * t * t / h) * (bot - top - 10);
          x.fillStyle = col; x.beginPath(); x.arc(cx, y, 9, 0, 7); x.fill();
          x.fillStyle = css('--text-muted'); x.font = '12px "Space Grotesk"'; x.textAlign = 'center'; x.fillText(lab, cx, H - 4);
        });
      };
      if (reduce()) { draw(T); return; }
      const t0 = performance.now(), scale = Math.max(1, T / 4);
      const step = (now) => { const t = (now - t0) / 1000 * scale; draw(Math.min(t, T)); if (t < T) anim = requestAnimationFrame(step); };
      anim = requestAnimationFrame(step);
    };
    ['gBody', 'gMass', 'gH'].forEach((id) => $(id).addEventListener('input', run));
    $('gDrop').addEventListener('click', run); run();
  }

  // ---------------------------------------------------------------- 2. Órbitas (Newton)
  function orbits() {
    if (!$('oCanvas')) return;
    const GM = 398600.4418, RE = 6371; let anim = 0;
    const run = () => {
      const alt = +$('oAlt').value, f = +$('oV').value / 100;
      $('oAltV').textContent = nf(alt); $('oVV').textContent = nf(f * 100);
      const r0 = RE + alt, vc = Math.sqrt(GM / r0), ve = Math.sqrt(2) * vc, v = f * vc;
      const eps = v * v / 2 - GM / r0, a = -GM / (2 * eps), e = Math.abs(r0 * v * v / GM - 1);
      const peri = a * (1 - e), apo = a * (1 + e);
      let txt;
      if (eps >= 0) txt = `A ${nf(v, 2)} km/s a nave atinge ou passa a velocidade de escape (${nf(ve, 2)} km/s) e <strong>afasta-se da Terra para sempre</strong>.`;
      else if (Math.min(peri, r0) < RE) txt = '<strong>A nave cai na Terra</strong>: a esta velocidade a trajetória cruza a superfície antes de completar uma volta.';
      else if (Math.min(peri, r0) < RE + 100) txt = `Órbita demasiado baixa: o ponto mais próximo fica a ${nf(Math.min(peri, r0) - RE)} km de altitude, dentro da atmosfera. <strong>A nave reentra e cai.</strong>`;
      else { const T = 2 * Math.PI * Math.sqrt(a ** 3 / GM); txt = `Órbita ${e < 0.01 ? 'circular' : 'elíptica'}: altitude entre <strong>${nf(Math.min(peri, apo) - RE)} km</strong> e <strong>${nf(Math.max(peri, apo) - RE)} km</strong>, uma volta a cada <strong>${human(T)}</strong>. Velocidade circular a esta altitude: ${nf(vc, 2)} km/s; de escape: ${nf(ve, 2)} km/s.`; }
      $('oOut').innerHTML = txt;
      cancelAnimationFrame(anim);
      const K = canvas('oCanvas'); const { x, w, h } = K; const cx = w / 2, cy = h / 2;
      const span = eps < 0 ? Math.max(apo, r0) * 1.1 : r0 * 4; const k = Math.min(w, h) / 2 / span;
      let px = r0, py = 0, vx = 0, vy = v; const trail = [];
      const dt = 10; let crashed = false;
      const frame = () => {
        for (let i = 0; i < 30 && !crashed; i++) {
          const r = Math.hypot(px, py), ax = -GM * px / r ** 3, ay = -GM * py / r ** 3;
          vx += ax * dt / 2; vy += ay * dt / 2; px += vx * dt; py += vy * dt;
          const r2 = Math.hypot(px, py), bx = -GM * px / r2 ** 3, by = -GM * py / r2 ** 3; vx += bx * dt / 2; vy += by * dt / 2;
          if (r2 < RE) crashed = true; trail.push([px, py]); if (trail.length > 4000) trail.shift();
        }
        x.clearRect(0, 0, w, h);
        x.fillStyle = '#2E6FB0'; x.beginPath(); x.arc(cx, cy, RE * k, 0, 7); x.fill();
        x.strokeStyle = 'rgba(123,180,227,.25)'; x.beginPath(); x.arc(cx, cy, (RE + 100) * k, 0, 7); x.stroke();
        x.strokeStyle = '#E8975E'; x.lineWidth = 1.5; x.beginPath(); trail.forEach(([X, Y], i) => i ? x.lineTo(cx + X * k, cy - Y * k) : x.moveTo(cx + X * k, cy - Y * k)); x.stroke();
        x.fillStyle = '#FFB577'; x.beginPath(); x.arc(cx + px * k, cy - py * k, 4, 0, 7); x.fill();
        if (!crashed && Math.hypot(px, py) < span * 1.5) anim = requestAnimationFrame(frame);
      };
      if (reduce()) { for (let i = 0; i < 200; i++) { /* pré-calcula sem animar */ } }
      frame();
    };
    ['oAlt', 'oV'].forEach((id) => $(id).addEventListener('input', run)); run();
  }

  // ---------------------------------------------------------------- 3. Movimento orbital (Kepler)
  function kepler() {
    if (!$('kCanvas')) return;
    let anim = 0;
    const run = () => {
      const a = +$('kA').value, e = +$('kE').value; $('kAV').textContent = nf(a, 2); $('kEV').textContent = nf(e, 2);
      const T = Math.pow(a, 1.5), vp = 29.78 * Math.sqrt((1 + e) / (a * (1 - e))), va = 29.78 * Math.sqrt((1 - e) / (a * (1 + e)));
      $('kOut').innerHTML = `Com semieixo maior de ${nf(a, 2)} UA, um planeta demora <strong>${T < 2 ? nf(T * 365.25) + ' dias' : nf(T, 2) + ' anos'}</strong> a dar uma volta ao Sol (3.ª lei de Kepler: T² = a³). Velocidade no periélio: <strong>${nf(vp, 1)} km/s</strong>; no afélio: <strong>${nf(va, 1)} km/s</strong> (2.ª lei: varre áreas iguais em tempos iguais). Comparação: Terra 1 UA, Marte 1,52 UA, Júpiter 5,2 UA.`;
      cancelAnimationFrame(anim);
      const K = canvas('kCanvas'); const { x, w, h } = K; const k = Math.min(w / 2.3, h / 2.3) / (a * (1 + e)) * 0.95;
      const fx = w / 2 + a * e * k * 0.5, cy = h / 2; let M = 0; const wedges = [];
      const pos = (M) => { let E = M; for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); const X = a * (Math.cos(E) - e), Y = a * Math.sqrt(1 - e * e) * Math.sin(E); return [fx + X * k, cy - Y * k]; };
      const frame = () => {
        x.clearRect(0, 0, w, h);
        for (const [m0, col] of wedges) { x.fillStyle = col; x.beginPath(); x.moveTo(fx, cy); for (let t = 0; t <= 1.0001; t += 0.05) x.lineTo(...pos(m0 + t * 0.6)); x.closePath(); x.fill(); }
        x.strokeStyle = 'rgba(232,151,94,.6)'; x.beginPath(); for (let t = 0; t <= 6.3; t += 0.03) { const p = pos(t); t ? x.lineTo(...p) : x.moveTo(...p); } x.closePath(); x.stroke();
        x.fillStyle = '#FFD27A'; x.beginPath(); x.arc(fx, cy, 7, 0, 7); x.fill();
        const p = pos(M); x.fillStyle = '#7BB4E3'; x.beginPath(); x.arc(p[0], p[1], 5, 0, 7); x.fill();
        M += 0.02; if (M > 2 * Math.PI) M -= 2 * Math.PI;
        if (!reduce()) anim = requestAnimationFrame(frame);
      };
      wedges.push([0, 'rgba(123,180,227,.25)'], [Math.PI - 0.3, 'rgba(232,151,94,.25)']);
      frame();
    };
    ['kA', 'kE'].forEach((id) => $(id).addEventListener('input', run)); run();
  }

  // ---------------------------------------------------------------- 4. Fases da Lua
  const PH = (d) => d < 1 || d > 28.5 ? 'Lua nova' : d < 6.4 ? 'Lua crescente' : d < 8.4 ? 'Quarto crescente' : d < 13.8 ? 'Crescente gibosa' : d < 15.8 ? 'Lua cheia' : d < 21.1 ? 'Minguante gibosa' : d < 23.1 ? 'Quarto minguante' : 'Lua minguante';
  function moonPath(ill, waxing, c, r) { const rx = Math.abs(1 - 2 * ill) * r, S = waxing ? 1 : 0, T = ill < 0.5 ? 1 - S : S; return `M${c},${c - r} A${r},${r} 0 0 ${S} ${c},${c + r} A${rx},${r} 0 0 ${T} ${c},${c - r} Z`; }
  function phases() {
    if (!$('pCanvas')) return;
    const run = () => {
      const d = +$('pDay').value; $('pDayV').textContent = nf(d, 1);
      const ang = d / 29.53 * 2 * Math.PI, ill = (1 - Math.cos(ang)) / 2, waxing = d < 29.53 / 2;
      const rise = (6 + d / 29.53 * 24) % 24;
      $('pOut').innerHTML = `<strong>${PH(d)}</strong>: ${nf(ill * 100)} % do disco iluminado. Nasce por volta das <strong>${String(Math.floor(rise)).padStart(2, '0')}:${String(Math.round(rise % 1 * 60) % 60).padStart(2, '0')}</strong> e põe-se cerca de 12 horas depois (valores médios; atrasa-se cerca de 50 minutos por dia).`;
      $('pView').innerHTML = `<svg viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="${PH(d)}, ${nf(ill * 100)} % iluminada"><circle cx="60" cy="60" r="54" fill="#2A2E3A"/>${ill > 0.98 ? '<circle cx="60" cy="60" r="54" fill="#EDE7DA"/>' : ill > 0.02 ? `<path d="${moonPath(ill, waxing, 60, 54)}" fill="#EDE7DA"/>` : ''}</svg>`;
      const K = canvas('pCanvas'); const { x, w, h } = K; const cx = w / 2 + 30, cy = h / 2, R = Math.min(w, h) * 0.32;
      x.clearRect(0, 0, w, h);
      x.fillStyle = '#FFD27A'; x.beginPath(); x.arc(24, cy, 16, 0, 7); x.fill(); x.fillStyle = css('--text-muted'); x.font = '11px "Space Grotesk"'; x.textAlign = 'center'; x.fillText('luz do Sol →', 24, cy + 34);
      x.strokeStyle = 'rgba(123,180,227,.35)'; x.setLineDash([3, 4]); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#2E6FB0'; x.beginPath(); x.arc(cx, cy, 14, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(cx, cy, 14, -Math.PI / 2, Math.PI / 2); x.fill();
      const mx = cx - R * Math.cos(ang), my = cy + R * Math.sin(ang); // sentido direto, visto de cima do polo norte
      x.fillStyle = '#EDE7DA'; x.beginPath(); x.arc(mx, my, 9, 0, 7); x.fill(); x.fillStyle = 'rgba(10,12,20,.85)'; x.beginPath(); x.arc(mx, my, 9, -Math.PI / 2, Math.PI / 2); x.fill();
      x.fillStyle = css('--text-muted'); x.fillText('Terra', cx, cy + 30); x.fillText('Lua', mx, my - 14);
    };
    $('pDay').addEventListener('input', run);
    $('pPlay').addEventListener('click', () => { let d = +$('pDay').value; const t = setInterval(() => { d = (d + 0.25) % 29.5; $('pDay').value = d; run(); }, 40); setTimeout(() => clearInterval(t), 4800); });
    run();
  }

  // ---------------------------------------------------------------- 5. Eclipses
  function eclipses() {
    if (!$('eCanvas')) return;
    const run = () => {
      const node = +$('eNode').value, dist = +$('eDist').value, type = $('eType').value;
      $('eNodeV').textContent = nf(node, 1); $('eDistV').textContent = nf(dist);
      const beta = Math.asin(Math.sin(5.145 * Math.PI / 180) * Math.sin(node * Math.PI / 180)) * 180 / Math.PI; // latitude da Lua
      const moonDiam = 2 * Math.atan(1737.4 / (dist - 6378)) * 180 / Math.PI * 60, sunDiam = 32; // minutos de arco (Sol ≈ 31,6–32,7′)
      let res;
      if (type === 'solar') res = node < 10.5 ? (moonDiam >= sunDiam ? '<strong>Eclipse solar total</strong>: a Lua, a esta distância, parece maior do que o Sol e tapa-o por completo numa faixa estreita da Terra.' : '<strong>Eclipse solar anular</strong>: a Lua está longe e parece mais pequena do que o Sol, deixando um anel de fogo.') : node < 18.5 ? '<strong>Eclipse solar parcial</strong>: a sombra principal passa ao lado da Terra; só a penumbra a toca.' : '<strong>Sem eclipse</strong>: a Lua nova passa acima ou abaixo do Sol.';
      else res = node < 9.5 ? '<strong>Eclipse lunar total</strong>: a Lua cheia entra toda na sombra da Terra e fica avermelhada.' : node < 12.2 ? '<strong>Eclipse lunar parcial</strong>: só parte da Lua entra na sombra.' : node < 17.4 ? '<strong>Eclipse lunar penumbral</strong>: a Lua só escurece ligeiramente na penumbra.' : '<strong>Sem eclipse</strong>: a Lua cheia passa acima ou abaixo da sombra da Terra.';
      $('eOut').innerHTML = `${res} A Lua está ${nf(Math.abs(beta), 2)}° ${beta >= 0 ? 'acima' : 'abaixo'} do plano da órbita da Terra e parece medir ${nf(moonDiam, 1)}′ (o Sol mede cerca de 32′). Limites aproximados; os valores exatos dependem também das distâncias ao Sol.`;
      const K = canvas('eCanvas'); const { x, w, h } = K; const cy = h / 2, off = beta * (h / 2.2) / 6;
      x.clearRect(0, 0, w, h);
      x.strokeStyle = css('--hairline-bright'); x.setLineDash([4, 4]); x.beginPath(); x.moveTo(0, cy); x.lineTo(w, cy); x.stroke(); x.setLineDash([]);
      x.fillStyle = css('--text-muted'); x.font = '11px "Space Grotesk"'; x.fillText('plano da órbita da Terra (eclíptica)', 10, cy - 8);
      x.fillStyle = '#FFD27A'; x.beginPath(); x.arc(40, cy, 28, 0, 7); x.fill();
      const ex = type === 'solar' ? w - 70 : w * 0.55, mx = type === 'solar' ? w * 0.55 : w - 70;
      const my = cy - off;
      x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath();
      if (type === 'solar') { x.moveTo(mx, my - 8); x.lineTo(w, my + (my - cy) * 0.0 - 2); x.lineTo(w, my + 2); x.lineTo(mx, my + 8); } else { x.moveTo(ex, cy - 14); x.lineTo(w, cy - 6); x.lineTo(w, cy + 6); x.lineTo(ex, cy + 14); }
      x.closePath(); x.fill();
      x.fillStyle = '#2E6FB0'; x.beginPath(); x.arc(ex, cy, 14, 0, 7); x.fill();
      x.fillStyle = '#EDE7DA'; x.beginPath(); x.arc(mx, my, 6, 0, 7); x.fill();
      x.fillStyle = css('--text-muted'); x.textAlign = 'center'; x.fillText('Terra', ex, cy + 30); x.fillText('Lua', mx, my - 12); x.textAlign = 'left';
    };
    ['eNode', 'eDist', 'eType'].forEach((id) => $(id).addEventListener('input', run)); run();
  }

  // ---------------------------------------------------------------- 6. Marés
  function tides() {
    if (!$('tCanvas')) return;
    const run = () => {
      const a = +$('tAng').value; $('tAngV').textContent = nf(a);
      const r = a * Math.PI / 180, m = 1, s = 0.46;
      // a maré é um efeito de "dupla protuberância": soma de tensores com período de 180°
      const X = m + s * Math.cos(2 * r), Y = s * Math.sin(2 * r), amp = Math.hypot(X, Y), dir = Math.atan2(Y, X) / 2;
      const pct = (amp - (m - s)) / (2 * s) * 100;
      const kind = amp > 1.38 ? 'Marés vivas' : amp < 0.62 ? 'Marés mortas' : 'Marés intermédias';
      $('tOut').innerHTML = `<strong>${kind}</strong>: amplitude cerca de ${nf(amp / (m + s) * 100)} % da máxima. ${a < 15 || a > 165 ? 'Com o Sol, a Terra e a Lua alinhados (Lua nova ou cheia), as forças somam-se.' : a > 75 && a < 105 ? 'Com o Sol e a Lua em ângulo reto (quartos crescente e minguante), as forças compensam-se em parte.' : 'Entre os dois extremos.'} A Lua causa cerca de dois terços do efeito; o Sol, perto de metade do da Lua (46 %). Em Portugal continental a amplitude típica vai de cerca de 1 m (mortas) a mais de 3,5 m (vivas).`;
      const K = canvas('tCanvas'); const { x, w, h } = K; const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.18;
      x.clearRect(0, 0, w, h);
      x.fillStyle = '#FFD27A'; x.beginPath(); x.arc(20, cy, 12, 0, 7); x.fill(); x.fillStyle = css('--text-muted'); x.font = '11px "Space Grotesk"'; x.fillText('Sol', 10, cy + 28);
      x.save(); x.translate(cx, cy); x.rotate(-dir); x.fillStyle = 'rgba(123,180,227,.45)'; x.beginPath(); x.ellipse(0, 0, R * (1 + 0.35 * amp / 1.46), R * (1 - 0.15 * amp / 1.46), 0, 0, 7); x.fill(); x.restore();
      x.fillStyle = '#2E6FB0'; x.beginPath(); x.arc(cx, cy, R * 0.85, 0, 7); x.fill();
      const mx = cx - Math.cos(r) * R * 3, my = cy - Math.sin(r) * R * 3;
      x.fillStyle = '#EDE7DA'; x.beginPath(); x.arc(mx, my, 7, 0, 7); x.fill(); x.fillStyle = css('--text-muted'); x.textAlign = 'center'; x.fillText('Lua', mx, my - 12); x.textAlign = 'left';
    };
    $('tAng').addEventListener('input', run); run();
  }

  // ---------------------------------------------------------------- 7. Velocidade da luz
  const C = 299792.458;
  const DEST = [['Lua', 384400, 'da Lua'], ['Sol', 149.6e6, 'do Sol'], ['Marte (mais perto)', 54.6e6, 'de Marte'], ['Marte (mais longe)', 401e6, 'de Marte'], ['Júpiter (média)', 778.5e6 - 149.6e6, 'de Júpiter'], ['Neptuno (média)', 4.5e9, 'de Neptuno'], ['Voyager 1 (nov. 2026)', 25.9e9, 'da Voyager 1'], ['Proxima Centauri', 4.0e13, 'de Proxima Centauri'], ['Centro da Via Láctea', 2.55e17, 'do centro da Via Láctea'], ['Galáxia de Andrómeda', 2.37e19, 'da Galáxia de Andrómeda']];
  function light() {
    const sel = $('lDest'); if (!sel) return;
    sel.innerHTML = DEST.map(([n], i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>${n}</option>`).join('');
    let anim = 0;
    const run = () => {
      const [n, km, de] = DEST[+sel.value], t = km / C;
      $('lOut').innerHTML = `A luz, a 299 792 km/s, demora <strong>${human(t)}</strong> a chegar ${de} até nós. O que vemos ${de} é como era há esse tempo. ${t > 600 ? 'É por isso que as sondas distantes não podem ser comandadas em tempo real.' : ''}`;
      cancelAnimationFrame(anim); const K = canvas('lCanvas'); const { x, w, h } = K; const cy = h / 2;
      const lg = (v) => 40 + (Math.log10(v) - 5) / (19.5 - 5) * (w - 80);
      const draw = (p) => {
        x.clearRect(0, 0, w, h); x.strokeStyle = css('--hairline-bright'); x.beginPath(); x.moveTo(40, cy); x.lineTo(w - 40, cy); x.stroke();
        x.font = '10px "Space Grotesk"'; x.textAlign = 'center';
        DEST.forEach(([dn, dk], i) => { const X = lg(dk); x.fillStyle = i === +sel.value ? '#FFB577' : css('--text-muted'); x.beginPath(); x.arc(X, cy, i === +sel.value ? 5 : 3, 0, 7); x.fill(); if (i === +sel.value || i % 3 === 0) x.fillText(dn.split(' (')[0], X, cy + (i % 2 ? 22 : -12)); });
        x.fillStyle = '#7BB4E3'; x.beginPath(); x.arc(40, cy, 6, 0, 7); x.fill(); x.fillStyle = css('--text-muted'); x.fillText('Terra', 40, cy + 22);
        x.fillStyle = '#FFF2C4'; x.beginPath(); x.arc(lg(km) - (lg(km) - 40) * p, cy, 4, 0, 7); x.fill();
        x.fillText('escala logarítmica: cada marca é 10 vezes mais longe', w / 2, h - 6);
      };
      if (reduce()) { draw(1); return; }
      const t0 = performance.now(); const step = (now) => { const p = Math.min(1, (now - t0) / 2500); draw(p); if (p < 1) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step);
    };
    sel.addEventListener('input', run); run();
  }

  // ---------------------------------------------------------------- 8. Viagens espaciais
  const VEH = [['A pé (5 km/h)', 5], ['De carro (120 km/h)', 120], ['De avião (900 km/h)', 900], ['ISS (27 600 km/h)', 27600], ['Voyager 1 (61 000 km/h)', 61000], ['Parker Solar Probe, máximo (690 000 km/h)', 690000], ['À velocidade da luz', C * 3600]];
  function travel() {
    const v = $('vVeh'), d = $('vDest'); if (!v) return;
    v.innerHTML = VEH.map(([n], i) => `<option value="${i}" ${i === 4 ? 'selected' : ''}>${n}</option>`).join('');
    d.innerHTML = DEST.map(([n], i) => `<option value="${i}" ${i === 3 ? 'selected' : ''}>${n}</option>`).join('');
    const run = () => {
      const [vn, kmh] = VEH[+v.value], [dn, km] = DEST[+d.value], s = km / kmh * 3600;
      $('vOut').innerHTML = `${vn.split(' (')[0]}, a viagem até ${dn} demoraria <strong>${human(s)}</strong> em linha reta, sem acelerar nem travar. ${km > 1e13 && kmh < C * 3600 ? 'Mesmo a nave mais rápida já construída levaria milhares de anos a chegar à estrela mais próxima.' : ''} As missões reais seguem trajetórias curvas e usam a gravidade dos planetas, por isso demoram outro tempo (a Europa Clipper, por exemplo, leva cerca de 5 anos e meio até Júpiter).`;
    };
    v.addEventListener('input', run); d.addEventListener('input', run); run();
  }

  function init() { [gravity, orbits, kepler, phases, eclipses, tides, light, travel].forEach((f) => { try { f(); } catch (e) { console.error('[laboratório]', f.name, e); } }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => document.querySelectorAll('.lab input, .lab select').forEach((el) => el.dispatchEvent(new Event('input'))), 200); });
})();
