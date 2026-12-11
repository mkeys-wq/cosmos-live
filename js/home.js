// COSMOS · página inicial: hero, descoberta, planetas, céu desta noite, missões,
// Terra e espaço, história e comunidade. Usa os dados carregados por js/cosmos-live.js
// (evento 'cosmos:data') e o Astronomy Engine (window.Astronomy) para os cálculos.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let U, D;

  // ------------------------------------------------------------ planetas
  // NASA Planetary Fact Sheet (nssdc.gsfc.nasa.gov/planetary/factsheet). Temperatura média à superfície
  // (ou ao nível de 1 bar nos gigantes gasosos).
  const PLANETS = [
    { key: 'Mercury', name: 'Mercúrio', diam: 4879, dist: 57.9, year: 88.0, day: 4222.6, g: 3.7, temp: 167, color: '#9a8f86',
      text: 'O planeta mais pequeno e o mais próximo do Sol. Quase sem atmosfera, passa de cerca de 430 °C de dia para −180 °C de noite.' },
    { key: 'Venus', name: 'Vénus', diam: 12104, dist: 108.2, year: 224.7, day: 2802.0, g: 8.9, temp: 464, color: '#e2c38f',
      text: 'Parecido com a Terra em tamanho, mas com uma atmosfera densa de dióxido de carbono que o torna o planeta mais quente do Sistema Solar.' },
    { key: 'Earth', name: 'Terra', diam: 12756, dist: 149.6, year: 365.2, day: 24.0, g: 9.8, temp: 15, color: '#5b8fd1',
      text: 'O único lugar onde se conhece vida. A água líquida cobre cerca de 71% da superfície.' },
    { key: 'Mars', name: 'Marte', diam: 6792, dist: 228.0, year: 687.0, day: 24.7, g: 3.7, temp: -65, color: '#c8643b',
      text: 'Um deserto frio onde fica o Olympus Mons, o maior vulcão conhecido do Sistema Solar. Já teve água líquida à superfície.' },
    { key: 'Jupiter', name: 'Júpiter', diam: 142984, dist: 778.5, year: 4331, day: 9.9, g: 23.1, temp: -110, color: '#d6b48c',
      text: 'O maior planeta: caberiam lá dentro mais de 1300 Terras. A Grande Mancha Vermelha é uma tempestade maior do que a Terra.' },
    { key: 'Saturn', name: 'Saturno', diam: 120536, dist: 1432.0, year: 10747, day: 10.7, g: 9.0, temp: -140, color: '#e6d3a3',
      text: 'Famoso pelos anéis de gelo e rocha. A sua densidade média é inferior à da água.' },
    { key: 'Uranus', name: 'Úrano', diam: 51118, dist: 2867.0, year: 30589, day: 17.2, g: 8.7, temp: -195, color: '#9fd4dc',
      text: 'Roda quase deitado, com o eixo inclinado cerca de 98°, provavelmente por causa de uma colisão antiga.' },
    { key: 'Neptune', name: 'Neptuno', diam: 49528, dist: 4515.0, year: 59800, day: 16.1, g: 11.0, temp: -200, color: '#4f74c9',
      text: 'O planeta mais distante do Sol, com os ventos mais rápidos medidos no Sistema Solar, acima de 2000 km/h.' },
  ];
  const AU_KM = 149597870.7;

  function planetCard(p) {
    const A = window.Astronomy, now = new Date();
    let live = '';
    if (A) {
      const helio = A.HelioVector(A.Body[p.key], now).Length() * AU_KM;
      const geo = p.key === 'Earth' ? null : A.GeoVector(A.Body[p.key], now, true).Length() * AU_KM;
      live = `<div><dt>Ao Sol, agora</dt><dd>${U.nf(helio / 1e6, 1)} <small>milhões de km</small></dd></div>` +
        (geo ? `<div><dt>À Terra, agora</dt><dd>${U.nf(geo / 1e6, 1)} <small>milhões de km</small></dd></div>` : '');
    }
    const yr = p.year > 1000 ? `${U.nf(p.year / 365.25, 1)} <small>anos terrestres</small>` : `${U.nf(p.year, 1)} <small>dias</small>`;
    const day = p.day > 100 ? `${U.nf(p.day / 24, 1)} <small>dias terrestres</small>` : `${U.nf(p.day, 1)} <small>horas</small>`;
    $('planetCard').innerHTML = `<div><span class="home-kicker">Planeta ${PLANETS.indexOf(p) + 1} a partir do Sol</span><h3>${p.name}</h3><p>${p.text}</p></div>
      <dl class="planet-facts">
        <div><dt>Diâmetro</dt><dd>${U.nf(p.diam)} <small>km</small></dd></div>
        <div><dt>Gravidade</dt><dd>${U.nf(p.g, 1)} <small>m/s²</small></dd></div>
        <div><dt>Um ano dura</dt><dd>${yr}</dd></div>
        <div><dt>Um dia dura</dt><dd>${day}</dd></div>
        <div><dt>Temperatura média</dt><dd>${p.temp > 0 ? '' : '−'}${U.nf(Math.abs(p.temp))} <small>°C</small></dd></div>
        <div><dt>Distância média ao Sol</dt><dd>${U.nf(p.dist, 1)} <small>milhões de km</small></dd></div>
        ${live}
      </dl>`;
  }
  function renderPlanets() {
    const row = $('planetsRow');
    const max = 132; // Júpiter
    row.innerHTML = PLANETS.map((p, i) => {
      const d = Math.max(3, p.diam / 142984 * max);
      return `<button type="button" class="planet-btn" data-i="${i}" aria-pressed="${p.key === 'Earth'}" aria-label="${p.name}, ${U.nf(p.diam)} km de diâmetro">
        <span class="planet-disc" style="width:${d.toFixed(1)}px;height:${d.toFixed(1)}px;background:radial-gradient(circle at 35% 30%, ${p.color}, ${p.color}88 70%, #0008)"></span><span>${p.name}</span></button>`;
    }).join('');
    row.addEventListener('click', e => {
      const b = e.target.closest('.planet-btn'); if (!b) return;
      row.querySelectorAll('.planet-btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      planetCard(PLANETS[+b.dataset.i]);
    });
    planetCard(PLANETS[2]);
  }

  // ------------------------------------------------------------ céu desta noite
  const CITIES = [
    { name: 'Lisboa', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' },
    { name: 'Porto', lat: 41.1496, lon: -8.6110, tz: 'Europe/Lisbon' },
    { name: 'Coimbra', lat: 40.2033, lon: -8.4103, tz: 'Europe/Lisbon' },
    { name: 'Bragança', lat: 41.8061, lon: -6.7567, tz: 'Europe/Lisbon' },
    { name: 'Faro', lat: 37.0194, lon: -7.9322, tz: 'Europe/Lisbon' },
    { name: 'Funchal', lat: 32.6669, lon: -16.9241, tz: 'Atlantic/Madeira' },
    { name: 'Ponta Delgada', lat: 37.7412, lon: -25.6756, tz: 'Atlantic/Azores' },
  ];
  const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const dir = az => DIRS[Math.round(((az % 360) + 360) % 360 / 45) % 8];
  const SKY_BODIES = [['Mercury', 'Mercúrio'], ['Venus', 'Vénus'], ['Mars', 'Marte'], ['Jupiter', 'Júpiter'], ['Saturn', 'Saturno'], ['Uranus', 'Úrano'], ['Neptune', 'Neptuno']];
  function moonName(ang) {
    if (ang < 10 || ang >= 350) return 'Lua nova';
    if (ang < 80) return 'Crescente';
    if (ang < 100) return 'Quarto crescente';
    if (ang < 170) return 'Crescente gibosa';
    if (ang < 190) return 'Lua cheia';
    if (ang < 260) return 'Minguante gibosa';
    if (ang < 280) return 'Quarto minguante';
    return 'Minguante';
  }
  function renderSky(city) {
    const A = window.Astronomy, box = $('skyTonight');
    if (!A) { box.innerHTML = '<div><p class="muted">O motor de cálculo não carregou. Recarrega a página.</p></div><div></div>'; return; }
    const obs = new A.Observer(city.lat, city.lon, 0);
    const t = d => d ? d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: city.tz }) : '—';
    const now = new Date();
    // Noite em curso ou a próxima: do pôr do Sol ao nascer seguinte.
    let set = A.SearchRiseSet(A.Body.Sun, obs, -1, new Date(now.getTime() - 16 * 3600e3), 2)?.date;
    let rise = set && A.SearchRiseSet(A.Body.Sun, obs, +1, set, 1)?.date;
    if (!set || !rise || rise < now) { set = A.SearchRiseSet(A.Body.Sun, obs, -1, now, 1)?.date; rise = set && A.SearchRiseSet(A.Body.Sun, obs, +1, set, 1)?.date; }
    const naut = A.SearchAltitude(A.Body.Sun, obs, -1, set, 1, -12)?.date;
    const astro = A.SearchAltitude(A.Body.Sun, obs, -1, set, 1, -18)?.date;
    const ref = now > (naut || set) && now < rise ? now : (naut || set);
    const night = ref === now ? 'agora' : `às ${t(ref)}`;

    const rows = [];
    for (const [key, name] of SKY_BODIES) {
      const b = A.Body[key];
      const eq = A.Equator(b, ref, obs, true, true), hz = A.Horizon(ref, obs, eq.ra, eq.dec, 'normal');
      const mag = A.Illumination(b, ref).mag;
      const eye = mag <= 6 ? 'à vista desarmada' : 'binóculos ou telescópio';
      if (hz.altitude > 5) rows.push({ name, when: night, alt: `${U.nf(hz.altitude)}°`, dir: dir(hz.azimuth), mag, eye });
      else if (hz.altitude > 0) {
        // Já nasceu mas ainda está baixo (ou está prestes a pôr-se).
        const rising = hz.azimuth < 180, later = new Date(ref.getTime() + 3600e3);
        const eq2 = A.Equator(b, later, obs, true, true), hz2 = A.Horizon(later, obs, eq2.ra, eq2.dec, 'normal');
        rows.push({ name, when: rising ? 'a nascer, ainda baixo' : 'baixo, a pôr-se', alt: rising ? `${U.nf(hz2.altitude)}° (1 h depois)` : `${U.nf(hz.altitude)}°`, dir: dir(hz.azimuth), mag, eye });
      } else {
        const r = A.SearchRiseSet(b, obs, +1, ref, 1)?.date;
        if (r && r < rise) {
          const later = new Date(r.getTime() + 3600e3);
          const eq2 = A.Equator(b, later, obs, true, true), hz2 = A.Horizon(later, obs, eq2.ra, eq2.dec, 'normal');
          rows.push({ name, when: `nasce às ${t(r)}`, alt: `${U.nf(hz2.altitude)}° (1 h depois)`, dir: dir(hz2.azimuth), mag, eye });
        }
      }
    }
    rows.sort((a, b) => a.mag - b.mag);
    const ang = A.MoonPhase(ref), ill = A.Illumination(A.Body.Moon, ref).phase_fraction;
    const mrise = A.SearchRiseSet(A.Body.Moon, obs, +1, set, 1)?.date, mset = A.SearchRiseSet(A.Body.Moon, obs, -1, set, 1)?.date;
    const dateLbl = set.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: city.tz });
    box.innerHTML = `<div>
        <span class="home-kicker">Noite de ${U.esc(dateLbl)} · ${U.esc(city.name)}</span>
        <div class="sky-times">
          <div><span>Pôr do Sol</span><span>${t(set)}</span></div>
          <div><span>Céu escuro (fim do crepúsculo astronómico)</span><span>${t(astro)}</span></div>
          <div><span>Nascer do Sol</span><span>${t(rise)}</span></div>
          <div><span>Lua</span><span>${moonName(ang)} · ${U.nf(ill * 100)}%</span></div>
          <div><span>Nascer / pôr da Lua</span><span>${t(mrise)} / ${t(mset)}</span></div>
        </div>
      </div>
      <div>
        <span class="home-kicker">Planetas esta noite · posição ${U.esc(night)}</span>
        ${rows.length ? `<table class="sky-table"><thead><tr><th>Planeta</th><th>Quando</th><th>Altura</th><th>Direção</th><th>Brilho</th></tr></thead><tbody>
          ${rows.map(r => `<tr><td>${r.name}</td><td>${U.esc(r.when)}</td><td class="num">${r.alt}</td><td class="num">${r.dir}</td><td class="num" title="${r.eye}">mag ${U.nf(r.mag, 1)}</td></tr>`).join('')}
        </tbody></table>
        <p class="sky-note">Quanto menor a magnitude, mais brilhante. Até cerca de 6 vê-se à vista desarmada com céu escuro; acima disso são precisos binóculos ou telescópio.</p>`
        : '<p class="muted">Nenhum planeta bem posicionado esta noite.</p>'}
      </div>`;
  }
  function setupSky() {
    let idx = 0;
    try { const s = localStorage.getItem('cosmos-city'); if (s && CITIES[+s]) idx = +s; } catch { /* sem armazenamento */ }
    const bar = $('skyCities');
    bar.innerHTML = CITIES.map((c, i) => `<button type="button" class="sky-city" data-i="${i}" aria-pressed="${i === idx}">${c.name}</button>`).join('');
    bar.addEventListener('click', e => {
      const b = e.target.closest('.sky-city'); if (!b) return;
      bar.querySelectorAll('.sky-city').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      try { localStorage.setItem('cosmos-city', b.dataset.i); } catch { /* ignora */ }
      renderSky(CITIES[+b.dataset.i]);
    });
    renderSky(CITIES[idx]);
  }

  // ------------------------------------------------------------ hero e descoberta
  function renderHero() {
    const a = D.apod;
    const media = $('heroMedia'), cr = $('heroCredit');
    if (a?.media_type === 'image' && a.url) {
      const img = new Image();
      img.onload = () => { media.style.backgroundImage = `url("${a.url.replace(/"/g, '%22')}")`; media.classList.add('ready'); };
      img.src = a.url;
      media.setAttribute('aria-label', `Imagem astronómica do dia: ${a.title}`);
      cr.innerHTML = `Imagem do dia: <a href="${U.esc(a.page_url || 'https://science.nasa.gov/apod/')}" target="_blank" rel="noopener">${U.esc(a.title)}</a> · ${a.copyright ? `© ${U.esc(a.copyright)}` : 'NASA'} · APOD ${U.esc(a.date)}`;
    } else media.setAttribute('aria-hidden', 'true');
  }
  function renderDiscovery() {
    const el = $('discovery'), arts = D.news?.articles || [];
    // Preferir resultados científicos de agências; evitar prémios, contratos e anúncios administrativos.
    const score = x => {
      const t = `${x.title} ${x.summary || ''}`;
      let n = /NASA|ESA|JPL|ESO|JAXA/i.test(x.site || '') ? 2 : 0;
      if (/discover|detect|reveal|observ|telescope|image|found|evidence|planet|galax|star|black hole|asteroid|comet|moon|sun/i.test(t)) n += 3;
      if (/prize|award|contract|challenge|hiring|budget|funding|partnership|agreement/i.test(t)) n -= 4;
      return n;
    };
    const pick = arts.filter(x => !/^APOD\b/i.test(x.title)).sort((a, b) => score(b) - score(a))[0];
    if (!pick) { el.innerHTML = '<div class="home-empty">Sem notícias disponíveis neste momento.</div>'; return; }
    const date = pick.published_at || pick.published || pick.date;
    el.innerHTML = `<div class="disc-img" ${pick.image ? `style="background-image:url('${U.esc(pick.image).replace(/'/g, '%27')}')"` : ''} role="img" aria-label="${U.esc(pick.title)}"></div>
      <div class="disc-body">
        <span class="disc-tag">${U.esc(pick.site || '')}${date ? ` · ${U.fmtDate(date)}` : ''} · texto original em inglês</span>
        <h3 lang="en">${U.esc(pick.title)}</h3>
        <p lang="en">${U.esc((pick.summary || '').slice(0, 420))}${(pick.summary || '').length > 420 ? '…' : ''}</p>
        <a class="home-link" href="${U.esc(pick.url)}" target="_blank" rel="noopener">Ler na fonte (${U.esc(pick.site || 'original')}) →</a>
        <p class="home-src">${U.badge('periodico')} Recolhido da ${U.esc(D.news._meta?.source || 'Spaceflight News API')} ${U.ago(D.news._meta?.fetched_at)}. Não traduzimos automaticamente para não introduzir erros.</p>
      </div>`;
  }

  // ------------------------------------------------------------ missões
  function renderMissions() {
    const el = $('homeMissions');
    const L = (D.launches?.launches || []).filter(l => new Date(l.net).getTime() > Date.now() - 3600e3).slice(0, 2);
    const v1 = (D.probes?.probes || []).find(p => p.key === 'voyager1');
    const cards = L.map(l => `<div class="hcard">${U.badge('previsao')}<span class="when">${U.fmtDate(l.net, l.net_precision)}${['minuto', 'segundo', 'hora'].includes(l.net_precision) ? ` · ${U.fmtTime(l.net)}` : ''}</span>
      <h3>${U.esc(l.mission || l.name)}</h3><p class="muted">${U.esc(l.provider || '')} · ${U.esc(l.rocket || '')}${l.status_label ? ` · ${U.esc(l.status_label)}` : ''}</p>
      <div class="big" data-net="${U.esc(l.net)}">T− ${U.countdown(l.net)}</div></div>`);
    if (v1) {
      const km = v1.distance_km + (v1.range_rate_kms || 0) * (Date.now() - new Date(v1.epoch).getTime()) / 1000;
      cards.push(`<div class="hcard">${U.badge('periodico')}<span class="when">Desde 1977 · espaço interestelar</span><h3>Voyager 1</h3>
        <div class="big">${U.nf(km / 1e9, 2)} <span style="font-size:1rem">mil milhões de km</span></div>
        <p class="muted">A luz demora ${U.nf(km / 299792.458 / 3600, 1)} horas a chegar até nós. Distância calculada a partir da NASA/JPL Horizons.</p></div>`);
    }
    el.innerHTML = cards.length ? cards.join('') : '<div class="hcard"><p class="muted">Sem dados de missões disponíveis.</p></div>';
  }

  // ------------------------------------------------------------ Terra e espaço
  function renderEarth() {
    const el = $('homeEarth'), cards = [];
    const sat = D.sat;
    if (sat?.totals?.active) {
      const sl = sat.constellations?.find(c => c.key === 'starlink');
      cards.push(`<div class="hcard">${U.badge('periodico')}<span class="when">Satélites ativos</span><div class="big">${U.nf(sat.totals.active)}</div>
        <p class="muted">${sl ? `${U.nf(sl.pct)}% são da constelação Starlink. ` : ''}Contagem do catálogo do CelesTrak, ${U.ago(sat._meta?.fetched_at)}.</p></div>`);
    }
    const ca = (D.closeApproaches?.approaches || []).find(x => new Date(x.date) > new Date());
    if (ca) cards.push(`<div class="hcard">${U.badge('previsao')}<span class="when">Próxima passagem de asteroide</span><h3>${U.esc(ca.designation)}</h3>
      <div class="big">${U.nf(ca.dist_ld, 1)} <span style="font-size:1rem">× distância Terra–Lua</span></div>
      <p class="muted">${U.fmtDate(ca.date)} · ${U.nf(ca.dist_km / 1e6, 1)} milhões de km · sem risco de impacto. Fonte: NASA/JPL.</p></div>`);
    const kp = D.spaceWeather?.kp?.at?.(-1);
    if (kp) cards.push(`<div class="hcard">${U.badge('periodico')}<span class="when">Clima espacial</span><div class="big">Kp ${U.nf(kp.kp, 1)}</div>
      <p class="muted">${kp.kp >= 5 ? 'Tempestade geomagnética: possíveis auroras a latitudes mais baixas do que o habitual.' : 'Campo magnético da Terra calmo ou pouco perturbado.'} Fonte: NOAA SWPC.</p></div>`);
    el.innerHTML = cards.length ? cards.join('') : '<div class="hcard"><p class="muted">Sem dados disponíveis.</p></div>';
  }

  // ------------------------------------------------------------ história
  async function renderHistory() {
    const el = $('homeHistory');
    let arc = null;
    try { const r = await fetch('data/curated/archive.json', { cache: 'no-cache' }); if (r.ok) arc = await r.json(); } catch { /* falha de rede */ }
    const list = (arc?.entries || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);
    el.innerHTML = list.length ? list.map(e => `<div class="hcard">${U.badge('historico')}<span class="when">${U.esc(e.date_label || '')} ${U.esc(String(e.date).slice(0, 4))}</span>
      <h3><a href="#arquivo" data-route="arquivo" style="color:inherit;text-decoration:none">${U.esc(e.title)}</a></h3>
      <p class="muted">${U.esc(e.description.slice(0, 180))}${e.description.length > 180 ? '…' : ''}</p>
      <p class="home-src">Fonte: <a href="${U.esc(e.sources?.[0]?.url || '#')}" target="_blank" rel="noopener">${U.esc(e.sources?.[0]?.label || '—')}</a></p></div>`).join('')
      : '<div class="hcard"><p class="muted">Não foi possível carregar o arquivo.</p></div>';
  }

  // ------------------------------------------------------------ comunidade
  async function renderCommunity() {
    const el = $('homeCommunity');
    if (typeof API_BASE === 'undefined') { el.innerHTML = '<div class="home-empty">Testemunhos indisponíveis.</div>'; return; }
    try {
      const data = window.cosmosApiGet
        ? await window.cosmosApiGet('/api/testimonials', () => { el.innerHTML = '<div class="home-empty">O serviço de testemunhos está a arrancar depois de um período sem uso. Pode demorar até um minuto…</div>'; })
        : await (await fetch(`${API_BASE}/api/testimonials`)).json();
      const list = data.testimonials || [];
      el.innerHTML = list.length ? list.slice(0, 2).map(x => `<div class="test-card"><div class="test-quote">&ldquo;${U.esc(x.story.slice(0, 260))}${x.story.length > 260 ? '…' : ''}&rdquo;</div>
        <div class="test-meta">${x.name ? `<span><strong>${U.esc(x.name)}</strong></span>` : ''}${x.place ? `<span>${U.esc(x.place)}</span>` : ''}</div></div>`).join('')
        : `<div class="test-card test-invite"><div class="test-quote">Onde estavas a 12 de agosto de 2026, quando a Lua tapou o Sol? Viste uma chuva de estrelas, a ISS a passar ou uma aurora rara em Portugal?</div>
            <div class="test-meta"><span>Os primeiros testemunhos da comunidade COSMOS podem ser os teus.</span></div>
            <a class="btn-cosmos" href="#comunidade" data-route="comunidade">Partilhar a minha observação →</a></div>`;
    } catch {
      el.innerHTML = '<div class="home-empty">O serviço de testemunhos está a arrancar ou indisponível. <a href="#comunidade" data-route="comunidade" style="color:var(--corona)">Ver a Comunidade →</a></div>';
    }
  }

  // ------------------------------------------------------------ arranque
  function tick() {
    document.querySelectorAll('#homeMissions [data-net]').forEach(n => { n.textContent = `T− ${U.countdown(n.dataset.net)}`; });
  }
  function start() {
    U = window.__COSMOS_UTIL; D = window.__COSMOS || {};
    if (!U) return;
    const safe = (fn, id) => { try { fn(); } catch (err) { console.error('[COSMOS home]', id, err); const el = $(id); if (el) el.innerHTML = '<div class="home-empty">Esta secção não carregou. Recarrega a página.</div>'; } };
    safe(renderHero, 'heroCredit'); safe(renderDiscovery, 'discovery'); safe(renderPlanets, 'planetCard');
    safe(setupSky, 'skyTonight'); safe(renderMissions, 'homeMissions'); safe(renderEarth, 'homeEarth');
    renderHistory(); renderCommunity();
    setInterval(tick, 1000);
    $('ctaSky')?.addEventListener('click', e => { e.preventDefault(); const t = $('ceu-esta-noite'); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); t.focus({ preventScroll: true }); });
  }
  if (window.__COSMOS_UTIL) start(); else window.addEventListener('cosmos:data', start, { once: true });
})();
