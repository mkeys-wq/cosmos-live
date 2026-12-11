/* COSMOS · "O que posso observar esta noite?" — recomendações para o local preferido, o equipamento e os interesses.
   Tudo calculado no browser: Astronomy Engine (Sol, Lua, planetas, estrelas, Messier), satellite.js (ISS) e o calendário. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const DIR = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const dir = (az) => DIR[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
  const PKEY = 'cosmos.estanoite';
  const prefs = () => { try { return Object.assign({ equip: 'binoculos', int: ['planetas', 'lua', 'estrelas', 'ceu-profundo', 'satelites', 'meteoros'] }, JSON.parse(localStorage.getItem(PKEY) || '{}')); } catch { return { equip: 'binoculos', int: ['planetas', 'lua', 'estrelas', 'ceu-profundo', 'satelites', 'meteoros'] }; } };
  const savePrefs = (p) => { try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* ignora */ } };
  const loc = () => { let l = null; try { l = JSON.parse(localStorage.getItem('cosmos-planetas-local') || 'null'); } catch { /* ignora */ } return l && Number.isFinite(l.lat) ? l : { name: 'Lisboa, Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' }; };
  const hm = (d, tz) => d ? d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz }) : '—';
  const PL = [['Mercury', 'Mercúrio', 'mercurio'], ['Venus', 'Vénus', 'venus'], ['Mars', 'Marte', 'marte'], ['Jupiter', 'Júpiter', 'jupiter'], ['Saturn', 'Saturno', 'saturno'], ['Uranus', 'Urano', 'urano'], ['Neptune', 'Neptuno', 'neptuno']];
  const EQUIP_LIM = { olho: 4.5, binoculos: 7.5, telescopio: 10 };
  const EQUIP_TXT = { olho: 'a olho nu', binoculos: 'com binóculos', telescopio: 'com um pequeno telescópio' };
  let ceu = null;

  function nightWindow(A, obs, tz) {
    // Primeiro a noite em curso (se já passou o pôr do Sol); se essa já acabou, a próxima.
    return nightFrom(A, obs, new Date(Date.now() - 18 * 3600e3)) || nightFrom(A, obs, new Date());
  }
  function nightFrom(A, obs, startDate) {
    const now = new Date();
    const t0 = A.MakeTime(startDate);
    const set = A.SearchRiseSet('Sun', obs, -1, t0, 2);
    const from = set ? set : A.MakeTime(now);
    const dusk = A.SearchAltitude('Sun', obs, -1, from, 1, -18) || A.SearchAltitude('Sun', obs, -1, from, 1, -12);
    const dawn = A.SearchAltitude('Sun', obs, +1, dusk || from, 1, -18) || A.SearchAltitude('Sun', obs, +1, dusk || from, 1, -12);
    const rise = A.SearchRiseSet('Sun', obs, +1, from, 2);
    let a = dusk ? dusk.date : set ? new Date(set.date.getTime() + 3600e3) : now;
    let b = dawn ? dawn.date : rise ? new Date(rise.date.getTime() - 3600e3) : new Date(a.getTime() + 8 * 3600e3);
    if (b < now) return null;
    if (a < now) a = now;
    return { set: set?.date, dusk: dusk?.date, dawn: dawn?.date, rise: rise?.date, a, b, mid: new Date((a.getTime() + b.getTime()) / 2), polar: !dusk };
  }
  function bestAlt(A, obs, raDeg, decDeg, body, win) {
    let best = { alt: -90, t: null, az: 0 };
    for (let t = win.a.getTime(); t <= win.b.getTime(); t += 15 * 60e3) {
      const d = new Date(t); let eq;
      if (body) eq = A.Equator(body, d, obs, true, true); else eq = { ra: raDeg / 15, dec: decDeg };
      const h = A.Horizon(d, obs, eq.ra, eq.dec, 'normal');
      if (h.altitude > best.alt) best = { alt: h.altitude, t: d, az: h.azimuth };
    }
    return best;
  }

  async function render() {
    const out = $('tonightOut'); if (!out) return;
    const A = window.Astronomy;
    if (!A) { out.innerHTML = '<div class="home-empty">O motor de cálculo não carregou.</div>'; return; }
    if (!ceu) { try { ceu = await (await fetch('data/curated/ceu.json')).json(); } catch { ceu = { stars: [], dsos: [], constellations: [] }; } }
    const P = prefs(), L = loc(), tz = L.tz || 'UTC', obs = new A.Observer(L.lat, L.lon, 0);
    $('tonightLoc').textContent = L.name;
    const win = nightWindow(A, obs, tz);
    if (!win) { out.innerHTML = '<div class="home-empty">Não foi possível calcular a noite para este local.</div>'; return; }
    const lim = EQUIP_LIM[P.equip];
    const cards = [];
    const want = (k) => P.int.includes(k);

    // Lua
    const mt = A.MakeTime(win.mid), ill = A.Illumination('Moon', mt).phase_fraction, phase = A.MoonPhase(mt);
    const mBest = bestAlt(A, obs, 0, 0, 'Moon', win);
    const moonName = phase < 22.5 || phase > 337.5 ? 'Lua nova' : phase < 67.5 ? 'Lua crescente' : phase < 112.5 ? 'Quarto crescente' : phase < 157.5 ? 'Crescente gibosa' : phase < 202.5 ? 'Lua cheia' : phase < 247.5 ? 'Minguante gibosa' : phase < 292.5 ? 'Quarto minguante' : 'Lua minguante';
    const moonBright = ill > 0.6 && mBest.alt > 10;
    if (want('lua')) cards.push({ score: mBest.alt > 10 ? 50 + (ill > 0.2 && ill < 0.8 ? 20 : 0) : 0, html: `<h3>${moonName}</h3><p>${nf(ill * 100)} % iluminada. ${mBest.alt > 10 ? `Mais alta por volta das ${hm(mBest.t, tz)}, a ${dir(mBest.az)} (${nf(mBest.alt)}°).` : 'Abaixo do horizonte durante a noite escura.'} ${ill > 0.15 && ill < 0.85 ? 'Fase ótima para ver crateras junto à linha de sombra' + (P.equip === 'olho' ? ', melhor ainda com binóculos.' : '.') : ''}</p>`, kind: 'Lua', href: '/universo/lua.html' });

    // Planetas
    if (want('planetas')) for (const [b, n, slug] of PL) {
      const best = bestAlt(A, obs, 0, 0, b, win);
      const mag = A.Illumination(b, A.MakeTime(best.t || win.mid)).mag;
      if (best.alt < 12 || mag > lim) continue;
      const tip = { Jupiter: P.equip === 'olho' ? 'Com binóculos firmes vês as quatro luas galileanas.' : 'Vês as quatro luas galileanas e, ao telescópio, as faixas de nuvens.', Saturn: P.equip === 'telescopio' ? 'Os anéis e a lua Titã veem-se bem a 50× ou mais.' : 'Os anéis precisam de um telescópio (a partir de cerca de 30×).', Venus: 'Com binóculos ou telescópio vês a fase, como uma pequena Lua.', Mars: P.equip === 'telescopio' ? 'Procura a calote polar e manchas escuras.' : 'Reconhece-se pela cor alaranjada.', Mercury: 'Procura-o baixo, perto do horizonte, logo depois do pôr ou antes do nascer do Sol.', Uranus: 'Parece uma estrela ténue esverdeada; usa um mapa.', Neptune: 'Só com telescópio, como um ponto azulado.' }[b] || '';
      cards.push({ score: 40 + best.alt / 2 - mag * 4, kind: 'Planeta', href: `/universo/${slug}.html`, html: `<h3>${n}</h3><p>Magnitude ${nf(mag, 1)}. Mais alto às ${hm(best.t, tz)}, a ${dir(best.az)}, ${nf(best.alt)}° acima do horizonte. ${esc(tip)}</p>` });
    }
    // Estrelas e constelações (a meio da noite)
    const t = A.MakeTime(win.mid), rot = A.Rotation_EQJ_HOR(t, obs);
    const hor = (ra, de) => { const h = A.HorizonFromVector(A.RotateVector(rot, A.VectorFromSphere(new A.Spherical(de, ra, 1), t)), 'normal'); return [h.lat, h.lon]; };
    if (want('estrelas')) {
      const top = ceu.stars.filter((s) => s[4] && s[2] < 1.3).map((s) => { const [alt, az] = hor(s[0], s[1]); return { s, alt, az }; }).filter((x) => x.alt > 25).sort((a, b) => a.s[2] - b.s[2]).slice(0, 4);
      if (top.length) {
        const con = (id) => ceu.constellations.find((c) => c.id === id)?.name || id;
        cards.push({ score: 35, kind: 'Estrelas', href: '#mapa-ceu', html: `<h3>Estrelas brilhantes às ${hm(win.mid, tz)}</h3><p>${top.map((x) => `<strong>${esc(x.s[4])}</strong> (${esc(con(x.s[5]))}) a ${dir(x.az)}, ${nf(x.alt)}°`).join(' · ')}.</p>` });
      }
    }
    // Céu profundo (Messier)
    if (want('ceu-profundo')) {
      const dsoLim = { olho: 5, binoculos: 7.5, telescopio: 9.5 }[P.equip];
      const hits = ceu.dsos.filter((d) => d.mag != null && d.mag <= dsoLim).map((d) => { const [alt, az] = hor(d.ra, d.dec); return { d, alt, az }; })
        .filter((x) => x.alt > 35).sort((a, b) => a.d.mag - b.d.mag).slice(0, 5);
      if (hits.length) cards.push({ score: moonBright ? 15 : 38, kind: 'Céu profundo', href: '#mapa-ceu', html: `<h3>Céu profundo ${EQUIP_TXT[P.equip]}</h3><p>${hits.map((x) => `<strong>${esc(x.d.id)}</strong>${x.d.name ? ' · ' + esc(x.d.name) : ''} (${esc(x.d.type.toLowerCase())}, mag. ${nf(x.d.mag, 1)}) a ${dir(x.az)}`).join('; ')}.${moonBright ? ' A Lua muito iluminada vai apagar os mais ténues: tenta antes de ela nascer ou depois de se pôr.' : ''}</p>` });
    }
    // ISS
    if (want('satelites') && window.__COSMOS_PASSES) {
      const p = window.__COSMOS_PASSES(L, 1.2).filter((x) => x.start >= win.set && x.start <= (win.rise || win.b));
      if (p.length) cards.push({ score: 60, kind: 'Satélite', href: '#satelites', html: `<h3>Passagem da ISS</h3><p>${p.slice(0, 2).map((x) => `Às ${hm(x.start, tz)}, de ${dir(x.azStart)} para ${dir(x.azEnd)}, até ${nf(x.max)}° de altura`).join('; ')}. Vê-se a olho nu como um ponto brilhante que não pisca.</p>` });
    }
    // Chuvas de meteoros (± 3 dias do pico)
    if (want('meteoros') && typeof CATEGORIES !== 'undefined') {
      const met = CATEGORIES.find((c) => c.key === 'meteoros');
      const ev = met?.events.map((e, i) => ({ e, i })).find(({ e }) => Math.abs(new Date(e.date) - win.mid) < 3.5 * 864e5);
      if (ev) cards.push({ score: 70, kind: 'Meteoros', href: `#calendario/meteoros/${ev.i}`, html: `<h3>${esc(ev.e.title)}</h3><p>${esc(ev.e.short || '')}. ${ev.e.viewing ? `Radiante em ${esc(ev.e.viewing.constellation)}, a ${esc(ev.e.viewing.direction)}; melhor por volta das ${esc(ev.e.viewing.bestTime)} (hora de Lisboa).` : ''} Deita-te, longe das luzes, e dá 20 minutos aos olhos.</p>` });
    }

    cards.sort((a, b) => b.score - a.score);
    const dark = win.polar ? 'O céu não chega a ficar totalmente escuro esta noite (crepúsculo toda a noite).' : `Céu escuro das ${hm(win.dusk, tz)} às ${hm(win.dawn, tz)}.`;
    out.innerHTML = `<p class="tn-head"><strong>${esc(L.name)}</strong> · pôr do Sol ${hm(win.set, tz)} · ${dark} ${moonBright ? `A Lua (${nf(ill * 100)} %) ilumina o céu e esconde os objetos ténues.` : 'Lua discreta: boa noite para objetos ténues.'}</p>
      ${cards.length ? `<ol class="tn-list">${cards.map((c) => `<li class="tn-card"><span class="tn-kind">${esc(c.kind)}</span>${c.html}<a class="tn-more" href="${c.href}">${c.href.startsWith('#mapa') ? 'Ver no mapa do céu' : c.href.startsWith('#') ? 'Ver detalhes' : 'Ficha completa'} →</a></li>`).join('')}</ol>` : `<div class="home-empty">Nada de especial ${EQUIP_TXT[P.equip]} com os interesses escolhidos. Experimenta outro equipamento ou mais interesses.</div>`}
      <p class="sky-note">A previsão de nuvens está no planeador abaixo. Horas locais (${esc(tz)}). Cálculos no teu browser com o Astronomy Engine.</p>`;
  }

  function init() {
    if (init.done || !$('esta-noite')) return; init.done = true;
    const P = prefs();
    document.querySelectorAll('#tonightEquip input').forEach((i) => { i.checked = i.value === P.equip; i.addEventListener('change', () => { const p = prefs(); p.equip = i.value; savePrefs(p); render(); }); });
    document.querySelectorAll('#tonightInt input').forEach((i) => { i.checked = P.int.includes(i.value); i.addEventListener('change', () => { const p = prefs(); p.int = [...document.querySelectorAll('#tonightInt input:checked')].map((x) => x.value); savePrefs(p); render(); }); });
    render();
  }
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'observar') init(); });
  window.addEventListener('cosmos:data', () => { if (init.done) render(); else if (location.hash.slice(1).split('/')[0] === 'observar') init(); });
  window.addEventListener('cosmos:local', () => { if (init.done) render(); });
  window.__COSMOS_TONIGHT = { render };
})();
