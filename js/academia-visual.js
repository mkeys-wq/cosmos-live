/* COSMOS · Academia — explorações visuais (Fase 4).
   Cada exploração começa por uma visualização, tem controlos com efeito real, diz que simplificações faz e termina num
   pequeno desafio. Dados reais quando existem: estrelas do catálogo HYG (diagrama HR), exoplanetas confirmados (NASA
   Exoplanet Archive), CO₂ de Mauna Loa (NOAA) e temperatura global (NASA GISTEMP). O resto são cálculos com as fórmulas
   indicadas e constantes de referência (CODATA/IAU). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => n == null || !Number.isFinite(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const sci = (x, d = 2) => { if (!Number.isFinite(x) || x === 0) return nf(x, d); const e = Math.floor(Math.log10(Math.abs(x))); if (e >= -2 && e < 6) return nf(x, e < 0 ? d + 1 : d); return `${nf(x / 10 ** e, d)} × 10${String(e).replace('-', '⁻').split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] ?? c).join('')}`; };
  const get = (f) => (window.cosmosFetch ? window.cosmosFetch(f, {}, 20000) : fetch(f)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const C = 299792458, G = 6.6743e-11, H = 6.62607015e-34, EV = 1.602176634e-19, MSUN = 1.98847e30, LY = 9.4607e15;

  // ---------------------------------------------------------------- desafio (uma pergunta, uma resposta certa)
  function quiz(q) {
    return `<div class="ax-quiz" data-ok="${q.ok}"><p class="ax-q"><span class="kbadge">Desafio</span> ${esc(q.q)}</p>
      <div class="ax-opts" role="group" aria-label="Respostas">${q.o.map((o, i) => `<button type="button" class="sky-city" data-i="${i}">${esc(o)}</button>`).join('')}</div>
      <p class="ax-fb" aria-live="polite" data-why="${esc(q.why)}"></p></div>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.ax-quiz .ax-opts button'); if (!b) return;
    const box = b.closest('.ax-quiz'), ok = +box.dataset.ok === +b.dataset.i, fb = box.querySelector('.ax-fb');
    box.querySelectorAll('.ax-opts button').forEach((x) => x.classList.toggle('ax-right', +x.dataset.i === +box.dataset.ok && ok));
    b.classList.toggle('ax-wrong', !ok);
    fb.innerHTML = `<strong>${ok ? 'Certo.' : 'Ainda não.'}</strong> ${ok ? esc(fb.dataset.why) : 'Experimenta outra vez: a visualização acima ajuda.'}`;
  });
  const simp = (t) => `<p class="sky-note"><span class="kbadge">Simplificações</span> ${t}</p>`;

  // ---------------------------------------------------------------- 1. espectro eletromagnético
  const BANDS = [
    { n: 'Raios gama', a: 1e-16, b: 1e-11, c: '#c79fe0', tel: 'Fermi (NASA)', atm: 'não', ex: 'explosões de estrelas, buracos negros ativos' },
    { n: 'Raios X', a: 1e-11, b: 1e-8, c: '#9f8fe8', tel: 'Chandra (NASA), XMM-Newton (ESA)', atm: 'não', ex: 'gás a milhões de graus, coroa do Sol' },
    { n: 'Ultravioleta', a: 1e-8, b: 3.8e-7, c: '#8f7fe8', tel: 'Hubble (parte)', atm: 'quase nada (a camada de ozono absorve)', ex: 'estrelas jovens e muito quentes' },
    { n: 'Luz visível', a: 3.8e-7, b: 7.5e-7, c: null, tel: 'os teus olhos, Hubble, telescópios na Terra', atm: 'sim', ex: 'estrelas como o Sol, planetas iluminados' },
    { n: 'Infravermelho', a: 7.5e-7, b: 1e-3, c: '#e8975e', tel: 'James Webb (NASA/ESA/CSA)', atm: 'em parte (o vapor de água absorve)', ex: 'poeira, estrelas a nascer, galáxias muito distantes' },
    { n: 'Micro-ondas', a: 1e-3, b: 0.1, c: '#c88a5a', tel: 'Planck (ESA)', atm: 'em parte', ex: 'radiação cósmica de fundo, o "eco" do Big Bang' },
    { n: 'Rádio', a: 0.1, b: 1e4, c: '#a07850', tel: 'ALMA, radiotelescópios', atm: 'sim (janela de rádio)', ex: 'pulsares, hidrogénio frio das galáxias' },
  ];
  function wlColor(nm) {
    let r = 0, g = 0, b = 0;
    if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
    return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
  }
  function espectro(el) {
    const lmin = -14, lmax = 3; // log10 metros
    el.innerHTML = `<svg viewBox="0 0 900 120" class="ax-svg" role="img" aria-label="Espectro eletromagnético, dos raios gama às ondas de rádio, com a parte visível destacada">
        ${BANDS.map((b) => { const x1 = (Math.log10(b.a) - lmin) / (lmax - lmin) * 900, x2 = (Math.log10(b.b) - lmin) / (lmax - lmin) * 900; return b.c ? `<rect x="${x1}" y="30" width="${x2 - x1}" height="44" fill="${b.c}" opacity=".55"/><text x="${(x1 + x2) / 2}" y="96" text-anchor="middle">${b.n}</text>` : `<defs><linearGradient id="axVis"><stop offset="0" stop-color="#7f00ff"/><stop offset=".2" stop-color="#0040ff"/><stop offset=".45" stop-color="#00ff40"/><stop offset=".7" stop-color="#ffe000"/><stop offset="1" stop-color="#ff1000"/></linearGradient></defs><rect x="${x1}" y="30" width="${Math.max(6, x2 - x1)}" height="44" fill="url(#axVis)"/><text x="${(x1 + x2) / 2}" y="22" text-anchor="middle" class="ax-hl">visível</text>`; }).join('')}
        <line class="ax-cursor" x1="0" x2="0" y1="24" y2="80"/></svg>
      <label class="pn-date ax-slider">Comprimento de onda <input type="range" min="${lmin}" max="${lmax}" step="0.05" value="-6.3"></label>
      <div class="metric-row ax-out"></div><div class="ax-band"></div>
      ${simp('As fronteiras entre bandas são convenções (por exemplo, entre micro-ondas e rádio). A transparência da atmosfera depende também da altitude e da humidade.')}
      ${quiz({ q: 'Porque é que o telescópio James Webb observa sobretudo no infravermelho?', o: ['Porque a luz infravermelha é mais rápida', 'Porque atravessa a poeira e chega-nos esticada da luz das galáxias mais antigas', 'Porque o infravermelho tem mais energia do que o ultravioleta'], ok: 1, why: 'A luz das primeiras galáxias foi esticada pela expansão do Universo até ao infravermelho, e o infravermelho atravessa nuvens de poeira que tapam a luz visível. Todas as cores da luz viajam à mesma velocidade.' })}`;
    const inp = el.querySelector('input'), cur = el.querySelector('.ax-cursor');
    const upd = () => {
      const l = 10 ** +inp.value, x = (+inp.value - lmin) / (lmax - lmin) * 900; cur.setAttribute('x1', x); cur.setAttribute('x2', x);
      const b = BANDS.find((k) => l >= k.a && l < k.b) || (l < 1e-11 ? BANDS[0] : BANDS.at(-1)), f = C / l, E = H * f / EV, nm = l * 1e9;
      const lam = l >= 1 ? `${nf(l, l < 10 ? 2 : 0)} m` : l >= 1e-3 ? `${nf(l * 1e3, 1)} mm` : l >= 1e-6 ? `${nf(l * 1e6, 2)} µm` : l >= 1e-9 ? `${nf(nm, 0)} nm` : `${sci(l)} m`;
      el.querySelector('.ax-out').innerHTML = `<div class="metric"><span class="metric-k">Comprimento de onda</span><span class="metric-v">${lam}</span></div>
        <div class="metric"><span class="metric-k">Frequência</span><span class="metric-v">${sci(f)} Hz</span></div>
        <div class="metric"><span class="metric-k">Energia de um fotão</span><span class="metric-v">${sci(E)} eV</span><span class="metric-s">E = h·c/λ</span></div>
        <div class="metric"><span class="metric-k">Banda</span><span class="metric-v" style="color:${b.c || wlColor(nm)}">${b.n}</span></div>`;
      el.querySelector('.ax-band').innerHTML = `<p><strong>Atravessa a atmosfera?</strong> ${esc(b.atm)}. <strong>Quem observa:</strong> ${esc(b.tel)}. <strong>O que revela:</strong> ${esc(b.ex)}.</p>`;
    };
    inp.addEventListener('input', upd); upd();
  }

  // ---------------------------------------------------------------- 2. estrelas: diagrama HR real + evolução
  async function estrelas(el) {
    el.innerHTML = '<div class="home-empty">A carregar o catálogo de estrelas…</div>';
    const D = await get('data/curated/constelacoes.json');
    if (!D) { el.innerHTML = '<p class="muted">Catálogo de estrelas indisponível.</p>'; return; }
    const F = Object.fromEntries(D._meta.star_fields.map((k, i) => [k, i]));
    const pts = D.stars.filter((s) => s[F.bv] != null && s[F.ly] && s[F.ly] < 3000).map((s) => ({ bv: s[F.bv], M: s[F.mag] + 5 - 5 * Math.log10(s[F.ly] / 3.26156), name: s[F.name], m: s[F.mag] }));
    const W = 900, Hh = 460, L = 50, R = 16, T = 14, B = 40, X = (bv) => L + (bv + 0.4) / 2.4 * (W - L - R), Y = (M) => T + (M + 10) / 26 * (Hh - T - B);
    const col = (bv) => bv < 0 ? '#9fb8ff' : bv < 0.3 ? '#d8e2ff' : bv < 0.6 ? '#fff4e0' : bv < 1 ? '#ffd9a0' : bv < 1.4 ? '#ffb878' : '#ff9a6a';
    el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" class="ax-svg ax-hr" role="img" aria-label="Diagrama de Hertzsprung-Russell com ${pts.length} estrelas visíveis a olho nu: cor contra brilho real">
        ${[-10, -5, 0, 5, 10, 15].map((m) => `<line x1="${L}" x2="${W - R}" y1="${Y(m)}" y2="${Y(m)}" class="ax-g"/><text x="${L - 6}" y="${Y(m) + 4}" text-anchor="end">${m > 0 ? '+' : ''}${m}</text>`).join('')}
        ${[-0.3, 0, 0.5, 1, 1.5, 2].map((v) => `<text x="${X(v)}" y="${Hh - 22}" text-anchor="middle">${nf(v, 1)}</text>`).join('')}
        <text x="${(W + L) / 2}" y="${Hh - 4}" text-anchor="middle">cor (índice B−V): ← azul, quente · vermelha, fria →</text><text x="14" y="${Hh / 2}" transform="rotate(-90 14 ${Hh / 2})" text-anchor="middle">brilho real (magnitude absoluta, mais brilhante em cima)</text>
        <g>${pts.map((p, i) => `<circle cx="${X(p.bv).toFixed(1)}" cy="${Y(p.M).toFixed(1)}" r="${p.name ? 2.6 : 1.5}" fill="${col(p.bv)}" data-i="${i}" opacity=".8"/>`).join('')}</g>
        <circle cx="${X(0.65)}" cy="${Y(4.83)}" r="6" fill="none" stroke="#FFB577" stroke-width="2"/><text x="${X(0.65) + 10}" y="${Y(4.83) + 4}" class="ax-hl">Sol</text>
        <text x="${X(-0.2)}" y="${Y(-4)}" class="ax-lab">sequência principal</text><text x="${X(1.3)}" y="${Y(-1)}" class="ax-lab">gigantes</text><text x="${X(0.3)}" y="${Y(-8.5)}" class="ax-lab">supergigantes</text>
        <g class="ax-evo"></g></svg>
      <p class="ax-pick muted" aria-live="polite">Toca numa estrela.</p>
      <label class="pn-date ax-slider">Massa de uma estrela <input type="range" min="-1" max="1.7" step="0.01" value="0"></label>
      <div class="metric-row ax-out"></div>
      ${simp(`Pontos: ${nf(pts.length)} estrelas visíveis a olho nu (catálogo HYG, CC BY-SA 4.0), com o brilho real calculado a partir da distância (paralaxe Hipparcos/Gaia); as mais distantes têm erros maiores. A duração de vida usa a aproximação t ≈ 10 mil milhões de anos × M⁻²·⁵; os limites de massa para cada destino final são aproximados e dependem da composição e da rotação; a posição da \"tua estrela\" no diagrama é aproximada.`)}
      ${quiz({ q: 'Uma estrela com 10 vezes a massa do Sol vive…', o: ['10 vezes mais do que o Sol', 'O mesmo que o Sol', 'Cerca de 300 vezes menos do que o Sol'], ok: 2, why: 'Mais massa significa um núcleo mais quente que queima o combustível muito mais depressa: 10 mil milhões × 10⁻²·⁵ ≈ 30 milhões de anos.' })}`;
    el.querySelector('.ax-hr').addEventListener('click', (e) => { const c = e.target.closest('circle[data-i]'); if (!c) return; const p = pts[+c.dataset.i]; el.querySelector('.ax-pick').innerHTML = `<strong>${esc(p.name || 'Estrela sem nome próprio')}</strong> · magnitude aparente ${nf(p.m, 2)} · absoluta ${nf(p.M, 1)} · B−V ${nf(p.bv, 2)}`; });
    const inp = el.querySelector('input');
    const upd = () => {
      const M = 10 ** +inp.value, life = 1e10 * M ** -2.5, L = M ** 3.5, T = 5772 * M ** 0.5;
      const fate = M < 0.5 ? 'anã branca (daqui a mais tempo do que a idade atual do Universo)' : M < 8 ? 'anã branca, depois de uma fase de gigante vermelha e uma nebulosa planetária' : M < 25 ? 'supernova, deixando uma estrela de neutrões' : 'supernova (ou colapso direto), deixando um buraco negro';
      const bv = Math.max(-0.33, Math.min(1.6, 0.65 - 0.9 * Math.log10(T / 5772) * 2.2)), Mabs = 4.83 - 2.5 * Math.log10(L);
      el.querySelector('.ax-evo').innerHTML = `<circle cx="${X(bv)}" cy="${Y(Math.max(-10, Math.min(16, Mabs)))}" r="9" fill="none" stroke="#9fe3ea" stroke-width="2"/><text x="${X(bv) + 12}" y="${Y(Math.max(-10, Math.min(16, Mabs))) - 8}" class="ax-hl2">a tua estrela</text>`;
      el.querySelector('.ax-out').innerHTML = `<div class="metric"><span class="metric-k">Massa</span><span class="metric-v">${nf(M, M < 1 ? 2 : 1)} × Sol</span></div>
        <div class="metric"><span class="metric-k">Brilho na sequência principal</span><span class="metric-v">${sci(L)} × Sol</span><span class="metric-s">L ≈ M³·⁵</span></div>
        <div class="metric"><span class="metric-k">Vida na sequência principal</span><span class="metric-v">${life >= 1e9 ? nf(life / 1e9, 1) + ' mil milhões' : nf(life / 1e6, 0) + ' milhões'} de anos</span></div>
        <div class="metric"><span class="metric-k">Destino</span><span class="metric-v ax-small">${fate}</span></div>`;
    };
    inp.addEventListener('input', upd); upd();
  }

  // ---------------------------------------------------------------- 3. buracos negros
  function buracos(el) {
    const REF = [['Lisboa (concelho, ~10 km)', 5e3], ['a Terra', 6.371e6], ['o Sol', 6.957e8], ['a órbita da Terra', 1.496e11], ['a órbita de Neptuno', 4.5e12]];
    const PRE = [['Estelar típico', 10], ['Sagitário A* (centro da Via Láctea)', 4.3e6], ['M87* (primeira imagem, 2019)', 6.5e9]];
    el.innerHTML = `<div class="ax-bh"><svg viewBox="0 0 400 300" class="ax-svg" role="img" aria-label="Tamanho do horizonte de acontecimentos comparado com um objeto de referência"><g class="ax-bhg"></g></svg>
        <div><label class="pn-date ax-slider">Massa (em massas do Sol, escala logarítmica) <input type="range" min="0" max="10.5" step="0.05" value="1"></label>
        <div class="plan-row">${PRE.map(([n, m]) => `<button type="button" class="sky-city" data-m="${m}">${esc(n)}</button>`).join('')}</div>
        <div class="metric-row ax-out"></div></div></div>
      ${simp('Buraco negro sem rotação nem carga (solução de Schwarzschild): raio r = 2GM/c². A "força de maré" é a diferença de aceleração entre a cabeça e os pés de uma pessoa de 2 m no horizonte, na aproximação de Newton.')}
      ${quiz({ q: 'Junto ao horizonte de que buraco negro seria pior cair, por causa da maré?', o: ['Um buraco negro supermassivo', 'Um buraco negro com a massa de uma estrela', 'É igual em todos'], ok: 1, why: 'A maré no horizonte diminui com o quadrado da massa: num buraco negro estelar estica um corpo muito antes do horizonte; num supermassivo quase não se sente ao atravessá-lo.' })}`;
    const inp = el.querySelector('input');
    const upd = () => {
      const Ms = 10 ** +inp.value, M = Ms * MSUN, r = 2 * G * M / C ** 2, tidal = 2 * G * M * 2 / r ** 3;
      const ref = REF.reduce((a, b) => (Math.abs(Math.log10(b[1] / r)) < Math.abs(Math.log10(a[1] / r)) ? b : a));
      const big = Math.max(r, ref[1]), k = 120 / big;
      el.querySelector('.ax-bhg').innerHTML = `<circle cx="150" cy="150" r="${Math.max(1.5, r * k)}" fill="#000" stroke="#FFB577" stroke-width="2"/><circle cx="150" cy="150" r="${Math.max(1.5, ref[1] * k)}" fill="none" stroke="#7bb4e3" stroke-dasharray="4 4"/>
        <text x="290" y="130" class="ax-hl">● horizonte</text><text x="290" y="150" class="ax-hl2">○ ${esc(ref[0])}</text>`;
      const rTxt = r < 1e3 ? `${nf(r, 0)} m` : r < 1e9 ? `${nf(r / 1e3, r < 1e5 ? 1 : 0)} km` : `${nf(r / 1.496e11, 2)} UA`;
      el.querySelector('.ax-out').innerHTML = `<div class="metric"><span class="metric-k">Massa</span><span class="metric-v">${sci(Ms)} × Sol</span></div>
        <div class="metric"><span class="metric-k">Raio do horizonte</span><span class="metric-v">${rTxt}</span><span class="metric-s">r = 2GM/c²</span></div>
        <div class="metric"><span class="metric-k">Maré no horizonte</span><span class="metric-v">${sci(tidal / 9.81)} g</span><span class="metric-s">${tidal / 9.81 > 100 ? 'esticaria uma pessoa (esparguetificação)' : 'pouco sentida ao atravessar'}</span></div>`;
    };
    inp.addEventListener('input', upd); el.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { inp.value = Math.log10(+b.dataset.m); upd(); }));
    upd();
  }

  // ---------------------------------------------------------------- 4. relatividade restrita
  function relatividade(el) {
    el.innerHTML = `<div class="ax-rel"><svg viewBox="0 0 400 220" class="ax-svg" role="img" aria-label="Dois relógios: um na Terra e outro numa nave; o da nave anda mais devagar"><g class="ax-clk"></g></svg>
      <div><label class="pn-date ax-slider">Velocidade da nave (fração da velocidade da luz) <input type="range" min="0" max="0.9999" step="0.0001" value="0.8"></label>
      <div class="metric-row ax-out"></div></div></div>
      ${simp('Relatividade restrita, em movimento uniforme e sem aceleração nem gravidade. Uma viagem real precisaria de acelerar e travar. Nos satélites GPS os dois efeitos (velocidade e gravidade) somam cerca de +38 microssegundos por dia, que têm de ser corrigidos.')}
      ${quiz({ q: 'Uma nave a 99 % da velocidade da luz vai a Proxima Centauri (4,24 anos-luz). Quanto tempo passa para quem vai a bordo?', o: ['Cerca de 4,3 anos', 'Cerca de 7 meses', 'Nenhum: chega instantaneamente'], ok: 1, why: 'Na Terra passam 4,24 / 0,99 ≈ 4,3 anos; a bordo, esse tempo divide-se pelo fator γ ≈ 7,1, ou seja, cerca de 0,6 anos.' })}`;
    const inp = el.querySelector('input');
    const upd = () => {
      const b = +inp.value, g = 1 / Math.sqrt(1 - b * b), d = 4.24, te = b ? d / b : Infinity, ts = te / g;
      const hand = (cx, frac, lab) => `<circle cx="${cx}" cy="100" r="60" fill="#0d1428" stroke="#7bb4e3"/><line x1="${cx}" y1="100" x2="${cx + 50 * Math.sin(frac * 2 * Math.PI)}" y2="${100 - 50 * Math.cos(frac * 2 * Math.PI)}" stroke="#FFB577" stroke-width="3"/><text x="${cx}" y="190" text-anchor="middle">${lab}</text>`;
      el.querySelector('.ax-clk').innerHTML = hand(100, 0.75, 'Terra: 1 ano') + hand(300, 0.75 / g, `Nave: ${nf(12 / g, 1)} meses`);
      el.querySelector('.ax-out').innerHTML = `<div class="metric"><span class="metric-k">Fator de Lorentz γ</span><span class="metric-v">${nf(g, g < 10 ? 3 : 1)}</span><span class="metric-s">γ = 1/√(1 − v²/c²)</span></div>
        <div class="metric"><span class="metric-k">Velocidade</span><span class="metric-v">${nf(b * C / 1000, 0)} km/s</span></div>
        <div class="metric"><span class="metric-k">Até Proxima (Terra)</span><span class="metric-v">${b ? nf(te, 2) + ' anos' : '—'}</span></div>
        <div class="metric"><span class="metric-k">Até Proxima (a bordo)</span><span class="metric-v">${b ? nf(ts, 2) + ' anos' : '—'}</span></div>`;
    };
    inp.addEventListener('input', upd); upd();
  }

  // ---------------------------------------------------------------- 5. exoplanetas: catálogo real + trânsito
  async function exoplanetas(el) {
    el.innerHTML = '<div class="home-empty">A carregar o catálogo de exoplanetas…</div>';
    const D = await get('data/exoplanets.json');
    const ps = (D?.planets || []).filter((p) => p.period_d > 0 && p.radius_e > 0);
    const W = 900, Hh = 380, L = 52, R = 14, T = 12, B = 40;
    const X = (p) => L + (Math.log10(p) + 0.5) / 5.5 * (W - L - R), Y = (r) => T + (1 - (Math.log10(r) + 0.5) / 2.0) * (Hh - T - B);
    const MC = { Transit: '#7bb4e3', 'Radial Velocity': '#FFB577', Microlensing: '#9fe3ea', Imaging: '#e07fd0' };
    el.innerHTML = `${ps.length ? `<svg viewBox="0 0 ${W} ${Hh}" class="ax-svg ax-exo" role="img" aria-label="${ps.length} exoplanetas confirmados: período orbital contra tamanho">
        ${[0.5, 1, 2, 4, 11, 20].map((r) => `<line x1="${L}" x2="${W - R}" y1="${Y(r)}" y2="${Y(r)}" class="ax-g"/><text x="${L - 6}" y="${Y(r) + 4}" text-anchor="end">${nf(r, r < 1 ? 1 : 0)}</text>`).join('')}
        ${[1, 10, 100, 1000, 10000].map((d) => `<text x="${X(d)}" y="${Hh - 22}" text-anchor="middle">${nf(d)}</text>`).join('')}
        <text x="${(W + L) / 2}" y="${Hh - 4}" text-anchor="middle">período orbital (dias, escala logarítmica)</text><text x="14" y="${Hh / 2}" transform="rotate(-90 14 ${Hh / 2})" text-anchor="middle">raio (× Terra)</text>
        ${ps.map((p, i) => `<circle cx="${X(p.period_d).toFixed(1)}" cy="${Y(Math.min(30, p.radius_e)).toFixed(1)}" r="1.8" fill="${MC[p.method] || '#aaa'}" opacity=".65" data-i="${i}"/>`).join('')}
        <circle cx="${X(365.25)}" cy="${Y(1)}" r="6" fill="none" stroke="#5b9be0" stroke-width="2"/><text x="${X(365.25) + 9}" y="${Y(1) + 4}" class="ax-hl">Terra</text>
        <circle cx="${X(4331)}" cy="${Y(11.2)}" r="6" fill="none" stroke="#d4a777" stroke-width="2"/><text x="${X(4331) + 9}" y="${Y(11.2) + 4}" class="ax-hl">Júpiter</text></svg>
      <p class="ax-leg">${Object.entries(MC).map(([k, c]) => `<span><i style="background:${c}"></i>${{ Transit: 'trânsito', 'Radial Velocity': 'velocidade radial', Microlensing: 'microlente', Imaging: 'imagem direta' }[k]}</span>`).join('')}</p>
      <p class="ax-pick muted" aria-live="polite">Toca num ponto: ${nf(ps.length)} planetas com período e raio conhecidos, de ${nf(D.total)} confirmados.</p>` : '<p class="muted">Catálogo indisponível de momento.</p>'}
      <h4 class="cx-h3" style="margin-top:20px">Simulador de trânsito</h4>
      <div class="ax-rel"><svg viewBox="0 0 400 220" class="ax-svg" role="img" aria-label="Um planeta passa à frente da estrela e o brilho medido desce"><g class="ax-tr"></g></svg>
        <div><label class="pn-date ax-slider">Raio do planeta (× Terra) <input type="range" class="ax-rp" min="0.3" max="22" step="0.1" value="1"></label>
        <label class="pn-date ax-slider">Raio da estrela (× Sol) <input type="range" class="ax-rs" min="0.1" max="3" step="0.05" value="1"></label>
        <div class="metric-row ax-out"></div></div></div>
      ${simp('Profundidade do trânsito ≈ (raio do planeta / raio da estrela)², sem escurecimento do limbo nem atmosfera. Período e raio dos planetas: NASA Exoplanet Archive; os raios de planetas descobertos por velocidade radial são estimados a partir da massa.')}
      ${quiz({ q: 'Porque é mais fácil encontrar planetas grandes e próximos da estrela pelo método do trânsito?', o: ['Porque tapam mais luz e passam à frente da estrela com mais frequência', 'Porque são mais quentes', 'Porque refletem mais luz'], ok: 0, why: 'Um planeta grande tapa uma fração maior do disco, e uma órbita curta repete o trânsito muitas vezes durante a missão: daí tantos "Júpiteres quentes" no gráfico.' })}`;
    el.querySelector('.ax-exo')?.addEventListener('click', (e) => { const c = e.target.closest('circle[data-i]'); if (!c) return; const p = ps[+c.dataset.i]; el.querySelector('.ax-pick').innerHTML = `<strong>${esc(p.name)}</strong> · ${nf(p.radius_e, 2)} × Terra · ano de ${nf(p.period_d, p.period_d < 10 ? 2 : 0)} dias · ${p.dist_ly ? nf(p.dist_ly) + ' anos-luz' : 'distância desconhecida'} · descoberto em ${p.year} (${esc(p.facility || '')})`; });
    const rp = el.querySelector('.ax-rp'), rs = el.querySelector('.ax-rs');
    const upd = () => {
      const k = (+rp.value * 6371) / (+rs.value * 695700), depth = k * k, sr = 70, pr = Math.max(1.2, k * sr);
      const curve = Array.from({ length: 61 }, (_, i) => { const x = (i - 30) / 30 * 1.6; const d = Math.abs(x) * sr; const f = d < sr - pr ? depth : d < sr + pr ? depth * (sr + pr - d) / (2 * pr) : 0; return `${20 + i * 6},${160 + Math.min(50, f / Math.max(depth, 1e-4) * 40)}`; }).join(' ');
      el.querySelector('.ax-tr').innerHTML = `<circle cx="110" cy="70" r="${sr}" fill="#ffd27a"/><circle cx="130" cy="80" r="${pr}" fill="#05070e"/><polyline points="${curve}" fill="none" stroke="#9fe3ea" stroke-width="2"/><text x="20" y="215" font-size="11">brilho medido ao longo do trânsito</text>`;
      el.querySelector('.ax-out').innerHTML = `<div class="metric"><span class="metric-k">Luz tapada</span><span class="metric-v">${nf(depth * 100, depth < 0.001 ? 4 : 2)} %</span><span class="metric-s">(Rp/R★)²</span></div><div class="metric"><span class="metric-k">Exemplo</span><span class="metric-v ax-small">${depth < 0.0002 ? 'como a Terra à frente do Sol: 0,008 %, só detetável do espaço' : depth < 0.02 ? 'detetável com telescópios espaciais como o TESS' : 'grande o suficiente para telescópios amadores'}</span></div>`;
    };
    rp.addEventListener('input', upd); rs.addEventListener('input', upd); upd();
  }

  // ---------------------------------------------------------------- 6. Big Bang: linha do tempo e lei de Hubble
  function bigbang(el) {
    const EP = [[1e-32 / 3.156e7, 'Inflação', 'O Universo expande-se de forma explosiva'], [3 / 525960, 'Primeiros núcleos', 'Formam-se hélio e lítio (primeiros 3 minutos)'], [3.8e5, 'Luz liberta', 'Os átomos formam-se e a luz viaja livre: é a radiação cósmica de fundo'], [1.5e8, 'Primeiras estrelas', 'Por volta de 100 a 200 milhões de anos'], [1e9, 'Primeiras galáxias grandes', ''], [9.2e9, 'Nasce o Sol', 'Há cerca de 4,6 mil milhões de anos'], [13.8e9, 'Hoje', '13,8 mil milhões de anos']];
    const lx = (y) => 30 + (Math.log10(y) + 40) / (Math.log10(13.8e9) + 40) * 840;
    el.innerHTML = `<svg viewBox="0 0 900 150" class="ax-svg" role="img" aria-label="Linha do tempo do Universo em escala logarítmica, da inflação até hoje">
        <line x1="30" x2="870" y1="70" y2="70" stroke="#7bb4e3"/>${EP.map(([y, n], i) => `<circle cx="${lx(y)}" cy="70" r="5" fill="#FFB577"/><text x="${lx(y)}" y="${i % 2 ? 100 : 50}" text-anchor="middle" class="ax-hl">${esc(n)}</text>`).join('')}
        <text x="30" y="140">escala logarítmica do tempo: cada passo à direita multiplica o tempo</text></svg>
      <ul class="ax-ep">${EP.map(([y, n, t]) => `<li><strong>${esc(n)}</strong> ${y < 1 ? '' : `· ${y >= 1e9 ? nf(y / 1e9, 1) + ' mil milhões de anos' : y >= 1e6 ? nf(y / 1e6) + ' milhões de anos' : nf(y) + ' anos'}`}${t ? ` · ${esc(t)}` : ''}</li>`).join('')}</ul>
      <h4 class="cx-h3" style="margin-top:18px">A lei de Hubble</h4>
      <label class="pn-date ax-slider">Distância de uma galáxia (milhões de parsecs) <input type="range" min="0" max="3.5" step="0.01" value="1.3"></label>
      <div class="metric-row ax-out"></div>
      ${simp('v = H₀ × d com H₀ = 70 km/s/Mpc. As medições atuais dão entre cerca de 67 e 73 (a "tensão de Hubble"). Para galáxias muito distantes a relação deixa de ser linear e é preciso o desvio para o vermelho cosmológico. As datas das épocas são valores de referência do modelo cosmológico padrão (Planck 2018).')}
      ${quiz({ q: 'O que é a radiação cósmica de fundo?', o: ['Luz de estrelas muito antigas', 'A primeira luz que viajou livremente, 380 mil anos depois do Big Bang', 'Ruído dos radiotelescópios'], ok: 1, why: 'Antes disso o Universo era um plasma opaco; quando os átomos se formaram a luz passou a viajar livremente. Hoje chega-nos esticada até às micro-ondas.' })}`;
    const inp = el.querySelector('input');
    const upd = () => { const d = 10 ** +inp.value, v = 70 * d, z = v / (C / 1000); el.querySelector('.ax-out').innerHTML = `<div class="metric"><span class="metric-k">Distância</span><span class="metric-v">${nf(d, d < 10 ? 1 : 0)} Mpc</span><span class="metric-s">${nf(d * 3.2616, d < 10 ? 1 : 0)} milhões de anos-luz</span></div><div class="metric"><span class="metric-k">Velocidade de afastamento</span><span class="metric-v">${nf(v)} km/s</span></div><div class="metric"><span class="metric-k">Desvio para o vermelho (aprox.)</span><span class="metric-v">z ≈ ${nf(z, 3)}</span><span class="metric-s">${z > 0.3 ? 'já fora do regime linear' : 'regime linear'}</span></div>`; };
    inp.addEventListener('input', upd); upd();
  }

  // ---------------------------------------------------------------- 7. alterações climáticas (dados reais)
  async function clima(el) {
    el.innerHTML = '<div class="home-empty">A carregar os dados do clima…</div>';
    const D = await get('data/clima.json');
    if (!D?.co2?.data?.length) { el.innerHTML = '<p class="muted">Os dados do clima (NOAA e NASA) ainda não foram recolhidos. Ficam disponíveis depois da próxima recolha diária.</p>'; return; }
    const co2 = D.co2.data, tp = D.temp.data, last = co2.at(-1), first = co2[0], tl = tp.at(-1);
    el.innerHTML = `<div class="metric-row"><div class="metric"><span class="metric-k">CO₂ em Mauna Loa</span><span class="metric-v">${nf(last[1], 1)} ppm</span><span class="metric-s">${esc(last[0])} · eram ${nf(first[1], 1)} ppm em ${esc(first[0].slice(0, 4))}</span></div>
        <div class="metric"><span class="metric-k">Temperatura global ${tl[0]}</span><span class="metric-v">${tl[1] > 0 ? '+' : ''}${nf(tl[1], 2)} °C</span><span class="metric-s">em relação à média de ${esc(D.temp.baseline)}</span></div></div>
      <div class="wx-ch"><h4 class="cx-h3">Dióxido de carbono na atmosfera (curva de Keeling)</h4><div class="ax-co2"></div></div>
      <div class="wx-ch"><h4 class="cx-h3">Anomalia da temperatura média global</h4><div class="ax-temp"></div></div>
      <p class="sky-note">Fontes: <a href="${esc(D.co2.url)}" target="_blank" rel="noopener">${esc(D.co2.source)}</a> (médias mensais; a linha suave retira o ciclo das estações) e <a href="${esc(D.temp.url)}" target="_blank" rel="noopener">${esc(D.temp.source)}</a> (médias anuais de terra e oceano). Dados de domínio público.</p>
      ${quiz({ q: 'Porque é que a curva do CO₂ sobe e desce todos os anos?', o: ['Por causa das estações do ano no hemisfério norte: as plantas absorvem CO₂ na primavera e no verão', 'Por causa dos erros dos instrumentos', 'Porque as fábricas param no inverno'], ok: 0, why: 'O hemisfério norte tem muito mais terra e vegetação: na estação de crescimento as plantas retiram CO₂; no outono e no inverno a decomposição devolve-o. A tendência de fundo, a subir, vem sobretudo da queima de combustíveis fósseis.' })}`;
    const ts = (ym) => Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 15);
    window.CosmosChart.time(el.querySelector('.ax-co2'), { unit: 'ppm', now: 0, label: 'CO₂ mensal em Mauna Loa', series: [{ name: 'Média mensal', color: '#7bb4e3', points: co2.map((r) => [ts(r[0]), r[1]]) }, { name: 'Sem ciclo sazonal', color: '#FFB577', points: co2.map((r) => [ts(r[0]), r[2]]) }] });
    window.CosmosChart.time(el.querySelector('.ax-temp'), { unit: '°C', now: 0, label: 'Anomalia da temperatura global', series: [{ name: 'Anomalia anual', color: '#e8975e', dots: true, points: tp.map(([y, v]) => [Date.UTC(y, 6, 1), v]) }] });
  }

  // ---------------------------------------------------------------- índice
  const MODS = [
    ['espectro', 'Luz e espectro', 'Das ondas de rádio aos raios gama', espectro],
    ['estrelas', 'Vida das estrelas', 'Diagrama HR com estrelas reais', estrelas],
    ['buracos', 'Buracos negros', 'O tamanho do horizonte', buracos],
    ['relatividade', 'Relatividade', 'O tempo abranda a grande velocidade', relatividade],
    ['exoplanetas', 'Exoplanetas', 'Milhares de mundos e o método do trânsito', exoplanetas],
    ['bigbang', 'Big Bang', 'A história do Universo e a expansão', bigbang],
    ['clima', 'Alterações climáticas', 'CO₂ e temperatura global, dados reais', clima],
  ];
  function init() {
    const box = $('acadVisual'); if (!box || box.dataset.on) return; box.dataset.on = '1';
    box.innerHTML = `<div class="ax-tabs" role="tablist" aria-label="Explorações">${MODS.map(([id, t, s], i) => `<button type="button" role="tab" class="ax-tab" data-ax="${id}" aria-selected="${!i}" tabindex="${i ? -1 : 0}"><strong>${esc(t)}</strong><span>${esc(s)}</span></button>`).join('')}</div>
      <div class="ax-stage" role="tabpanel" aria-live="polite"></div>
      <p class="sky-note">Mais simulações (gravidade, órbitas, fases da Lua, eclipses, marés, velocidade da luz) no <a href="/laboratorio/index.html">Laboratório</a>.</p>`;
    const show = (id) => {
      box.querySelectorAll('.ax-tab').forEach((b) => { const on = b.dataset.ax === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
      const st = box.querySelector('.ax-stage'); st.innerHTML = '';
      const m = MODS.find((x) => x[0] === id); try { m[3](st); } catch (e) { st.innerHTML = '<p class="muted">Não foi possível abrir esta exploração.</p>'; console.error(e); }
    };
    box.querySelector('.ax-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-ax]'); if (b) show(b.dataset.ax); });
    box.querySelector('.ax-tabs').addEventListener('keydown', (e) => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const bs = [...box.querySelectorAll('.ax-tab')]; const i = bs.indexOf(document.activeElement); const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; n.focus(); show(n.dataset.ax); });
    show(MODS[0][0]);
  }
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'academia') init(); });
  const start = () => { if (location.hash.slice(1).split('/')[0] === 'academia') init(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  window.__COSMOS_AX = { MODS: MODS.map((m) => m[0]) };
})();
