#!/usr/bin/env node
// scripts/compute-sky.mjs — gera data/events.json a partir de CÁLCULOS ASTRONÓMICOS,
// não de datas escritas à mão.
//
// Motor: Astronomy Engine 2.1.19 (Don Cross, MIT) — https://github.com/cosinekitty/astronomy
// Precisão típica: ±1 minuto para fases da Lua, estações e eclipses; ±horas para
// picos de chuvas de meteoros (que dependem do modelo da IMO, não de cálculo exato).
//
// Fontes complementares (lidas de data/, geradas pelos outros scripts):
//   data/launches.json          → Launch Library 2 (The Space Devs)
//   data/close-approaches.json  → JPL Small-Body Database, Close-Approach API
//   data/curated/milestones.json → marcos de missões, curados manualmente COM fonte
//
// Uso: node scripts/compute-sky.mjs [--from=2026-10-01] [--months=30]

import * as A from 'astronomy-engine';
import { join } from 'node:path';
import { DATA, readJson, writeJson } from './lib/feed.mjs';

// ---------------------------------------------------------------- configuração
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const NOW = args.now ? new Date(args.now) : new Date();
const FROM = args.from ? new Date(args.from) : new Date(NOW.getTime() - 75 * 86400e3);
const MONTHS = Number(args.months || 36);
const TO = new Date(Date.UTC(FROM.getUTCFullYear(), FROM.getUTCMonth() + MONTHS, 1));

// Observador de referência (Lisboa). Os horários e visibilidades são para Portugal continental.
const LISBOA = new A.Observer(38.7223, -9.1393, 60);
const CIDADES = [
  ['Lisboa', new A.Observer(38.7223, -9.1393, 60)],
  ['Porto', new A.Observer(41.1579, -8.6291, 80)],
  ['Bragança', new A.Observer(41.8061, -6.7567, 690)],
  ['Faro', new A.Observer(37.0194, -7.9304, 10)],
  ['Funchal', new A.Observer(32.6669, -16.9241, 50)],
  ['Ponta Delgada', new A.Observer(37.7412, -25.6756, 50)],
];

const ENGINE = 'Astronomy Engine 2.1.19';
const ENGINE_URL = 'https://github.com/cosinekitty/astronomy';

// ---------------------------------------------------------------- utilitários
const iso = t => (t instanceof Date ? t : t.date).toISOString();
const inWindow = t => { const d = t instanceof Date ? t : t.date; return d >= FROM && d < TO; };
const fmtKm = km => Math.round(km).toLocaleString('pt-PT') + ' km';
const pct = x => `${Math.round(x * 100)}%`;
const PONTOS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
const compass = az => PONTOS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
const hhmm = d => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' });
const diaMes = d => d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'Europe/Lisbon' });

function horizontal(body, time, obs = LISBOA) {
  const eq = A.Equator(body, time, obs, true, true);
  const hor = A.Horizon(time, obs, eq.ra, eq.dec, 'normal');
  return { alt: hor.altitude, az: hor.azimuth, ra: eq.ra, dec: eq.dec };
}
function constelacao(raHours, dec) { const c = A.Constellation(raHours, dec); return CONST_PT[c.symbol] || c.name; }
const moonIllum = t => A.Illumination(A.Body.Moon, t).phase_fraction;

// Nomes portugueses das constelações (símbolos IAU).
const CONST_PT = {
  And: 'Andrómeda', Ant: 'Máquina Pneumática', Aps: 'Ave do Paraíso', Aqr: 'Aquário', Aql: 'Águia', Ara: 'Altar', Ari: 'Carneiro',
  Aur: 'Cocheiro', Boo: 'Boieiro', Cae: 'Buril', Cam: 'Girafa', Cnc: 'Caranguejo', CVn: 'Cães de Caça', CMa: 'Cão Maior',
  CMi: 'Cão Menor', Cap: 'Capricórnio', Car: 'Quilha', Cas: 'Cassiopeia', Cen: 'Centauro', Cep: 'Cefeu', Cet: 'Baleia',
  Cha: 'Camaleão', Cir: 'Compasso', Col: 'Pomba', Com: 'Cabeleira de Berenice', CrA: 'Coroa Austral', CrB: 'Coroa Boreal',
  Crv: 'Corvo', Crt: 'Taça', Cru: 'Cruzeiro do Sul', Cyg: 'Cisne', Del: 'Golfinho', Dor: 'Dourado', Dra: 'Dragão',
  Equ: 'Cavalo Menor', Eri: 'Erídano', For: 'Fornalha', Gem: 'Gémeos', Gru: 'Grou', Her: 'Hércules', Hor: 'Relógio',
  Hya: 'Hidra', Hyi: 'Hidra Macho', Ind: 'Índio', Lac: 'Lagarto', Leo: 'Leão', LMi: 'Leão Menor', Lep: 'Lebre',
  Lib: 'Balança', Lup: 'Lobo', Lyn: 'Lince', Lyr: 'Lira', Men: 'Mesa', Mic: 'Microscópio', Mon: 'Unicórnio', Mus: 'Mosca',
  Nor: 'Esquadro', Oct: 'Oitante', Oph: 'Ofiúco', Ori: 'Orionte', Pav: 'Pavão', Peg: 'Pégaso', Per: 'Perseu', Phe: 'Fénix',
  Pic: 'Pintor', Psc: 'Peixes', PsA: 'Peixe Austral', Pup: 'Popa', Pyx: 'Bússola', Ret: 'Retículo', Sge: 'Flecha',
  Sgr: 'Sagitário', Sco: 'Escorpião', Scl: 'Escultor', Sct: 'Escudo', Ser: 'Serpente', Sex: 'Sextante', Tau: 'Touro',
  Tel: 'Telescópio', Tri: 'Triângulo', TrA: 'Triângulo Austral', Tuc: 'Tucano', UMa: 'Ursa Maior', UMi: 'Ursa Menor',
  Vel: 'Vela', Vir: 'Virgem', Vol: 'Peixe Voador', Vul: 'Raposa',
};

const NOME = { Mercury: 'Mercúrio', Venus: 'Vénus', Mars: 'Marte', Jupiter: 'Júpiter', Saturn: 'Saturno', Uranus: 'Urano', Neptune: 'Neptuno', Moon: 'Lua', Sun: 'Sol' };

function ev(base) {
  return {
    method: 'calculo',
    source: ENGINE,
    sourceUrl: ENGINE_URL,
    precision: 'minuto',
    ...base,
  };
}

// ================================================================ ECLIPSES
function eclipses() {
  const out = [];
  const KIND = { penumbral: 'penumbral', partial: 'parcial', total: 'total', annular: 'anular', hybrid: 'híbrido' };

  // --- Lunares
  for (let e = A.SearchLunarEclipse(FROM); e.peak.date < TO; e = A.NextLunarEclipse(e.peak)) {
    const p = e.peak;
    const m = horizontal(A.Body.Moon, p);
    const kind = KIND[e.kind];
    const durMin = e.sd_total > 0 ? e.sd_total * 2 : e.sd_partial > 0 ? e.sd_partial * 2 : e.sd_penum * 2;
    const durLabel = e.sd_total > 0 ? 'totalidade' : e.sd_partial > 0 ? 'fase parcial' : 'fase penumbral';
    const half = (e.sd_partial > 0 ? e.sd_partial : e.sd_penum) * 60e3;
    const altIni = horizontal(A.Body.Moon, new Date(p.date.getTime() - half)).alt;
    const altFim = horizontal(A.Body.Moon, new Date(p.date.getTime() + half)).alt;
    const visivel = m.alt > 0 || altIni > 0 || altFim > 0;
    const notaHorizonte = visivel && m.alt <= 0 ? (altIni > 0 ? ' A Lua põe-se durante o eclipse.' : ' A Lua nasce já durante o eclipse.') : '';
    const partialBegin = e.sd_partial > 0 ? new Date(p.date.getTime() - e.sd_partial * 60e3) : null;
    const partialEnd = e.sd_partial > 0 ? new Date(p.date.getTime() + e.sd_partial * 60e3) : null;
    out.push(ev({
      date: iso(p),
      title: `Eclipse lunar ${kind}`,
      short: !visivel ? 'Não visível de Portugal (Lua abaixo do horizonte)'
        : m.alt > 0 ? `Visível de Portugal · Lua a ${Math.round(m.alt)}° de altura no máximo`
        : 'Parcialmente visível de Portugal (Lua perto do horizonte)',
      description:
        `A Lua atravessa a ${e.kind === 'penumbral' ? 'penumbra' : 'sombra'} da Terra. ` +
        (e.kind === 'penumbral'
          ? 'Num eclipse penumbral o escurecimento é subtil e difícil de notar à vista desarmada.'
          : `Obscuração máxima de ${pct(e.obscuration)} do disco lunar. ` +
            (e.kind === 'total' ? 'Durante a totalidade a Lua fica avermelhada pela luz refratada na atmosfera terrestre.' : '')) +
        ` Duração da ${durLabel}: ${Math.round(durMin)} minutos.` +
        (partialBegin ? ` Em Lisboa, a fase parcial decorre entre as ${hhmm(partialBegin)} e as ${hhmm(partialEnd)}.` : '') +
        notaHorizonte +
        ' Seguro de observar sem qualquer proteção.',
      tags: ['Lunar', kind[0].toUpperCase() + kind.slice(1), visivel ? 'PT: visível' : 'PT: não visível'],
      magnitude: e.obscuration ? `Obscuração ${pct(e.obscuration)}` : undefined,
      duration: `${Math.round(durMin)} min (${durLabel})`,
      location: visivel ? 'Portugal e outras regiões com a Lua acima do horizonte' : 'Outras regiões do globo',
      viewing: visivel ? { direction: compass(m.az), altitude: `${Math.round(m.alt)}°`, constellation: constelacao(m.ra, m.dec), bestTime: hhmm(p.date) } : undefined,
      visibleFromPT: visivel,
    }));
  }

  // --- Solares (globais + circunstâncias locais em Portugal)
  for (let g = A.SearchGlobalSolarEclipse(FROM); g.peak.date < TO; g = A.NextGlobalSolarEclipse(g.peak)) {
    const kind = KIND[g.kind];
    const locais = [];
    for (const [nome, obs] of CIDADES) {
      try {
        const l = A.SearchLocalSolarEclipse(new Date(g.peak.date.getTime() - 86400e3), obs);
        // Visível se o Sol estiver acima do horizonte no início ou no máximo (eclipses ao pôr/nascer do Sol contam).
        if (Math.abs(l.peak.time.date - g.peak.date) < 86400e3 && (l.peak.altitude > 0 || l.partial_begin.altitude > 0 || l.partial_end.altitude > 0)) {
          locais.push({ nome, obsc: l.obscuration, kind: KIND[l.kind], alt: l.peak.altitude, t: l.peak.time.date, begin: l.partial_begin.time.date, end: l.partial_end.time.date, sunsetDuring: l.partial_end.altitude < 0, sunriseDuring: l.partial_begin.altitude < 0 });
        }
      } catch { /* sem eclipse local nesta janela */ }
    }
    const visivel = locais.length > 0;
    const melhor = locais.slice().sort((a, b) => b.obsc - a.obsc)[0];
    const lis = locais.find(x => x.nome === 'Lisboa');
    const centrais = locais.filter(x => x.kind !== 'parcial');
    const resumoPT = !visivel ? 'Não visível de Portugal'
      : centrais.length ? `${centrais[0].kind[0].toUpperCase() + centrais[0].kind.slice(1)} em ${centrais.map(x => x.nome).join(' e ')} · parcial no resto do país`
      : `Parcial em Portugal · até ${pct(melhor.obsc)} do Sol coberto (${melhor.nome})`;
    const linhaCidade = x => `${x.nome}: ${x.kind}, ${pct(x.obsc)} às ${hhmm(x.t)}${x.sunsetDuring ? ' (o Sol põe-se ainda eclipsado)' : x.sunriseDuring ? ' (o Sol nasce já eclipsado)' : ''}`;
    const lat = g.latitude != null ? `${Math.abs(g.latitude).toFixed(1)}°${g.latitude >= 0 ? 'N' : 'S'}` : null;
    const lon = g.longitude != null ? `${Math.abs(g.longitude).toFixed(1)}°${g.longitude >= 0 ? 'E' : 'O'}` : null;
    out.push(ev({
      date: iso(g.peak),
      title: `Eclipse solar ${kind}`,
      short: resumoPT,
      description:
        `A Lua passa entre a Terra e o Sol. ` +
        (lat ? `O máximo global ocorre a ${lat}, ${lon}. ` : '') +
        (visivel
          ? `Circunstâncias em Portugal (obscuração = fração do disco solar coberta) — ` + locais.map(linhaCidade).join(' · ') + '. '
          : 'A faixa de visibilidade não abrange Portugal. ') +
        'Nunca olhes diretamente para o Sol sem filtro certificado ISO 12312-2.',
      tags: ['Solar', kind[0].toUpperCase() + kind.slice(1), visivel ? (centrais.length ? `PT: ${centrais[0].kind}` : 'PT: parcial') : 'PT: não visível'],
      magnitude: visivel ? `Até ${pct(melhor.obsc)} em ${melhor.nome}` : undefined,
      cities: visivel ? locais.map(x => ({ city: x.nome, kind: x.kind, obscuration: Math.round(x.obsc * 1000) / 1000, peak: x.t.toISOString(), begin: x.begin.toISOString(), end: x.end.toISOString() })) : undefined,
      location: visivel ? locais.map(x => x.nome).join(' · ') : (lat ? `Máximo em ${lat}, ${lon}` : undefined),
      viewing: lis ? (() => { const s = horizontal(A.Body.Sun, lis.t); return { direction: compass(s.az), altitude: `${Math.round(s.alt)}°`, constellation: constelacao(s.ra, s.dec), bestTime: `${hhmm(lis.begin)}–${hhmm(lis.end)}` }; })() : undefined,
      visibleFromPT: visivel,
      link: 'https://eclipse.gsfc.nasa.gov/solar.html',
      // Mapa da NASA (Fred Espenak) para este eclipse: o parâmetro é a data do máximo (AAAAMMDD).
      map_url: `https://eclipse.gsfc.nasa.gov/SEsearch/SEsearchmap.php?Ecl=${iso(g.peak).slice(0, 10).replace(/-/g, '')}`,
      references: [
        { label: 'NASA · Eclipse Predictions by Fred Espenak', url: `https://eclipse.gsfc.nasa.gov/SEsearch/SEsearchmap.php?Ecl=${iso(g.peak).slice(0, 10).replace(/-/g, '')}` },
        { label: 'Cálculo COSMOS · Astronomy Engine', url: 'https://github.com/cosinekitty/astronomy' },
      ],
    }));
  }
  return out;
}

// ================================================================ LUA
function luas() {
  const out = [];
  let t = A.MakeTime(FROM);
  for (let i = 0; i < 40; i++) {
    const full = A.SearchMoonPhase(180, t, 40);
    if (!full || full.date >= TO) break;
    const km = A.GeoMoon(full).Length() * A.KM_PER_AU;
    const superlua = km < 360000;
    const microlua = km > 405000;
    const m = horizontal(A.Body.Moon, full);
    const nasce = A.SearchRiseSet(A.Body.Moon, LISBOA, +1, A.MakeTime(new Date(full.date.getTime() - 20 * 3600e3)), 1);
    out.push(ev({
      date: iso(full),
      title: superlua ? 'Superlua cheia' : microlua ? 'Lua cheia (microlua)' : 'Lua cheia',
      short: superlua ? `Lua cheia muito próxima da Terra · ${fmtKm(km)}` : `Lua cheia a ${fmtKm(km)}`,
      description:
        `Lua cheia às ${hhmm(full.date)} (hora de Portugal), a ${fmtKm(km)} da Terra. ` +
        (superlua ? 'Por estar abaixo de 360 000 km (critério usado aqui para "superlua"), o disco parece ligeiramente maior e mais brilhante do que numa Lua cheia média — a diferença é real, mas difícil de notar sem comparação. '
          : microlua ? 'Está perto do apogeu, por isso o disco parece ligeiramente mais pequeno do que o habitual. ' : '') +
        `Encontra-se na constelação ${constelacao(m.ra, m.dec)}.` +
        (nasce ? ` Em Lisboa, nasce às ${hhmm(nasce.date)} a ${compass(horizontal(A.Body.Moon, nasce).az)}.` : '') +
        ' Noites de Lua cheia não são boas para ver meteoros ou galáxias ténues.',
      tags: superlua ? ['Superlua', fmtKm(km)] : ['Lua cheia', fmtKm(km)],
      viewing: { direction: nasce ? `${compass(horizontal(A.Body.Moon, nasce).az)} ao nascer` : 'Toda a noite', altitude: 'Toda a noite', constellation: constelacao(m.ra, m.dec), bestTime: nasce ? `Nasce ${hhmm(nasce.date)}` : 'Toda a noite' },
      distanceKm: Math.round(km),
    }));
    t = full.AddDays(5);
  }
  return out;
}

// ================================================================ ESTAÇÕES
function estacoes() {
  const out = [];
  const nomes = [
    ['mar_equinox', 'Equinócio de março', 'Início da primavera no hemisfério norte. Dia e noite com duração quase igual em todo o planeta.'],
    ['jun_solstice', 'Solstício de junho', 'Dia mais longo do ano no hemisfério norte: o Sol atinge a máxima declinação norte.'],
    ['sep_equinox', 'Equinócio de setembro', 'Início do outono no hemisfério norte. Dia e noite com duração quase igual em todo o planeta.'],
    ['dec_solstice', 'Solstício de dezembro', 'Noite mais longa do ano no hemisfério norte: o Sol atinge a máxima declinação sul.'],
  ];
  for (let y = FROM.getUTCFullYear(); y <= TO.getUTCFullYear(); y++) {
    const s = A.Seasons(y);
    for (const [k, title, desc] of nomes) {
      const t = s[k];
      if (!inWindow(t)) continue;
      out.push(ev({
        date: iso(t), title,
        short: k.includes('equinox') ? 'Dia e noite quase iguais' : k === 'jun_solstice' ? 'Dia mais longo no norte' : 'Noite mais longa no norte',
        description: `${desc} Instante astronómico: ${diaMes(t.date)} às ${hhmm(t.date)} (hora de Portugal).`,
        tags: k.includes('equinox') ? ['Equinócio'] : ['Solstício'],
      }));
    }
  }
  return out;
}

// ================================================================ PLANETAS
function planetas() {
  const out = [];
  // Oposições (planetas exteriores): elongação ≈ 180°
  for (const body of [A.Body.Mars, A.Body.Jupiter, A.Body.Saturn, A.Body.Uranus, A.Body.Neptune]) {
    let t = A.MakeTime(new Date(FROM.getTime() - 400 * 86400e3));
    for (let i = 0; i < 6; i++) {
      let found = null;
      for (const rel of [0, 180]) {
        const c = A.SearchRelativeLongitude(body, rel, t);
        if (A.Elongation(body, c).elongation > 170 && (!found || c.ut < found.ut)) found = c;
      }
      if (!found || found.date >= TO) break;
      if (inWindow(found)) {
        const nome = NOME[body];
        const mag = A.Illumination(body, found).mag;
        const km = A.GeoVector(body, found, true).Length() * A.KM_PER_AU;
        const h = horizontal(body, found);
        out.push(ev({
          date: iso(found), title: `${nome} em oposição`,
          short: `Visível toda a noite · magnitude ${mag.toFixed(1)}`,
          description:
            `A Terra passa entre o Sol e ${nome}: o planeta nasce ao pôr do Sol, culmina por volta da meia-noite e põe-se ao amanhecer. ` +
            `Distância à Terra: ${(km / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 0 })} milhões de km. Magnitude ${mag.toFixed(1)}` +
            (body === A.Body.Uranus ? ' — no limite da visão desarmada em céu muito escuro; usa binóculos.' : body === A.Body.Neptune ? ' — precisa de telescópio.' : ' — fácil de ver à vista desarmada.') +
            ` Está na constelação ${constelacao(h.ra, h.dec)}.`,
          tags: [nome, 'Oposição', `mag ${mag.toFixed(1)}`],
          magnitude: `mag ${mag.toFixed(1)}`,
          viewing: { direction: 'E ao anoitecer · S à meia-noite', altitude: 'Toda a noite', constellation: constelacao(h.ra, h.dec), bestTime: 'Toda a noite' },
        }));
      }
      t = found.AddDays(30);
    }
  }
  // Máximas elongações de Mercúrio e Vénus
  for (const body of [A.Body.Mercury, A.Body.Venus]) {
    let t = A.MakeTime(FROM);
    for (let i = 0; i < 20; i++) {
      const e = A.SearchMaxElongation(body, t);
      if (e.time.date >= TO) break;
      const nome = NOME[body];
      const manha = e.visibility === 'morning';
      const h = horizontal(body, e.time);
      out.push(ev({
        date: iso(e.time),
        title: `${nome} na máxima elongação ${manha ? 'oeste' : 'este'}`,
        short: `${manha ? 'Antes do nascer do Sol' : 'Depois do pôr do Sol'} · ${e.elongation.toFixed(0)}° do Sol`,
        description:
          `${nome} atinge o maior afastamento aparente do Sol (${e.elongation.toFixed(1)}°). ` +
          `É a melhor altura para o observar ${manha ? 'de madrugada, baixo no horizonte a leste' : 'ao anoitecer, baixo no horizonte a oeste'}.` +
          (body === A.Body.Mercury ? ' Mercúrio nunca se afasta muito do Sol — procura um horizonte desimpedido.' : ''),
        tags: [nome, manha ? 'Madrugada' : 'Anoitecer', `${e.elongation.toFixed(0)}°`],
        viewing: { direction: manha ? 'E' : 'O', altitude: 'Baixo', constellation: constelacao(h.ra, h.dec), bestTime: manha ? 'Antes do amanhecer' : 'Após o pôr do Sol' },
      }));
      t = e.time.AddDays(10);
    }
  }
  // Conjunções entre planetas brilhantes (separação < 2°, longe do Sol)
  const brilhantes = [A.Body.Mercury, A.Body.Venus, A.Body.Mars, A.Body.Jupiter, A.Body.Saturn];
  const sep = (b1, b2, t) => A.AngleBetween(A.GeoVector(b1, t, true), A.GeoVector(b2, t, true));
  for (let i = 0; i < brilhantes.length; i++) for (let j = i + 1; j < brilhantes.length; j++) {
    const b1 = brilhantes[i], b2 = brilhantes[j];
    let prev2 = null, prev1 = null;
    for (let d = FROM.getTime(); d < TO.getTime(); d += 86400e3) {
      const s = sep(b1, b2, new Date(d));
      if (prev2 && prev1 && prev1.s < prev2.s && prev1.s <= s && prev1.s < 2) {
        // refinar com passo horário
        let best = prev1;
        for (let h = prev1.d - 86400e3; h <= prev1.d + 86400e3; h += 3600e3) { const x = sep(b1, b2, new Date(h)); if (x < best.s) best = { d: h, s: x }; }
        const tt = new Date(best.d);
        const fromSun = Math.min(A.AngleFromSun(b1, tt), A.AngleFromSun(b2, tt));
        if (fromSun > 12) {
          const h1 = horizontal(b1, tt);
          const manha = A.Elongation(b1, tt).visibility === 'morning';
          out.push(ev({
            date: tt.toISOString(),
            title: `Conjunção de ${NOME[b1]} e ${NOME[b2]}`,
            short: `${best.s.toFixed(1)}° de separação · ${manha ? 'madrugada' : 'anoitecer'}`,
            description:
              `${NOME[b1]} e ${NOME[b2]} aparecem muito próximos no céu, separados por apenas ${best.s.toFixed(1)}° (a Lua cheia mede cerca de 0,5°). ` +
              `É um alinhamento de perspetiva: na realidade estão a centenas de milhões de km um do outro. ` +
              `Melhor visto ${manha ? 'antes do amanhecer, a leste' : 'depois do pôr do Sol, a oeste'}.`,
            tags: [NOME[b1], NOME[b2], `${best.s.toFixed(1)}°`],
            precision: 'hora',
            viewing: { direction: manha ? 'E' : 'O', altitude: `${fromSun.toFixed(0)}° do Sol`, constellation: constelacao(h1.ra, h1.dec), bestTime: manha ? 'Antes do amanhecer' : 'Após o pôr do Sol' },
          }));
        }
      }
      prev2 = prev1; prev1 = { d, s };
    }
  }
  return out;
}

// ================================================================ METEOROS
// Parâmetros da IMO Meteor Shower Working List (longitude solar do pico em J2000,
// radiante em graus, ZHR, velocidade, corpo progenitor). Fonte: https://www.imo.net/resources/calendar/
const CHUVAS = [
  { nome: 'Quadrântidas', ls: 283.15, ra: 230, dec: 49, zhr: 80, v: 41, pai: 'asteroide 2003 EH1', nota: 'Pico muito curto (poucas horas).' },
  { nome: 'Líridas', ls: 32.32, ra: 271, dec: 34, zhr: 18, v: 49, pai: 'cometa C/1861 G1 (Thatcher)', nota: 'Uma das chuvas registadas há mais tempo.' },
  { nome: 'Eta Aquáridas', ls: 45.5, ra: 338, dec: -1, zhr: 50, v: 66, pai: 'cometa 1P/Halley', nota: 'Radiante baixo em Portugal: observa nas horas antes do amanhecer.' },
  { nome: 'Perseidas', ls: 140.0, ra: 48, dec: 58, zhr: 100, v: 59, pai: 'cometa 109P/Swift-Tuttle', nota: 'A chuva mais popular do verão.' },
  { nome: 'Dracónidas', ls: 195.4, ra: 262, dec: 54, zhr: 10, v: 20, pai: 'cometa 21P/Giacobini-Zinner', nota: 'Normalmente fraca, mas já produziu explosões. Melhor ao início da noite.' },
  { nome: 'Oriónidas', ls: 208.0, ra: 95, dec: 16, zhr: 20, v: 66, pai: 'cometa 1P/Halley', nota: 'Meteoros rápidos, por vezes com rasto persistente.' },
  { nome: 'Leónidas', ls: 235.27, ra: 152, dec: 22, zhr: 15, v: 71, pai: 'cometa 55P/Tempel-Tuttle', nota: 'Historicamente capaz de tempestades (1833, 1966).' },
  { nome: 'Gemínidas', ls: 262.2, ra: 112, dec: 33, zhr: 150, v: 35, pai: 'asteroide 3200 Faetonte', nota: 'Geralmente a chuva mais intensa do ano.' },
  { nome: 'Úrsidas', ls: 270.7, ra: 217, dec: 76, zhr: 10, v: 33, pai: 'cometa 8P/Tuttle', nota: 'Radiante circumpolar: observável toda a noite.' },
];

function meteoros() {
  const out = [];
  for (let y = FROM.getUTCFullYear(); y <= TO.getUTCFullYear(); y++) {
    for (const c of CHUVAS) {
      // A IMO publica λ☉ em J2000; o motor usa o equinócio da data → corrigir a precessão.
      const T = (y - 2000) / 100;
      const lsDate = (c.ls + 1.3969713 * T) % 360;
      const start = new Date(Date.UTC(y, 0, 1));
      const peak = A.SearchSunLongitude(lsDate, start, 370);
      if (!peak || !inWindow(peak)) continue;
      // Melhor hora: maior altura do radiante com o Sol abaixo de -12°, até 14 h do pico.
      let best = null;
      for (let d = peak.date.getTime() - 14 * 3600e3; d <= peak.date.getTime() + 14 * 3600e3; d += 20 * 60e3) {
        const t = new Date(d);
        if (horizontal(A.Body.Sun, t).alt > -12) continue;
        const h = A.Horizon(t, LISBOA, c.ra / 15, c.dec, 'normal');
        if (!best || h.altitude > best.alt) best = { t, alt: h.altitude, az: h.azimuth };
      }
      const lua = best ? moonIllum(best.t) : moonIllum(peak);
      const luaAlt = best ? horizontal(A.Body.Moon, best.t).alt : 0;
      const luaNota = lua < 0.25 || luaAlt < 0 ? 'Lua não incomoda — boas condições.' : lua < 0.6 ? `Lua ${pct(lua)} iluminada — condições razoáveis.` : `Lua ${pct(lua)} iluminada e acima do horizonte — só os meteoros mais brilhantes serão visíveis.`;
      out.push(ev({
        date: iso(peak),
        title: `${c.nome} · pico`,
        short: `Até ~${c.zhr}/h em céu perfeito · Lua ${pct(lua)}`,
        description:
          `Pico previsto pela International Meteor Organization (λ☉ = ${c.ls}°). A Terra atravessa os detritos deixados pelo ${c.pai}. ` +
          `Taxa horária zenital (ZHR) de cerca de ${c.zhr} — o número real visto é sempre menor, sobretudo com poluição luminosa. ` +
          `Velocidade de entrada ${c.v} km/s. ${c.nota} ` +
          (best ? `Em Lisboa, o radiante está mais alto (${Math.round(best.alt)}°) por volta das ${hhmm(best.t)}. ` : '') +
          luaNota,
        tags: [`ZHR ~${c.zhr}`, `${c.v} km/s`, `Lua ${pct(lua)}`],
        precision: 'horas',
        method: 'calculo',
        source: 'IMO (parâmetros) + Astronomy Engine (cálculo)',
        sourceUrl: 'https://www.imo.net/resources/calendar/',
        viewing: best ? { direction: compass(best.az), altitude: `${Math.round(best.alt)}°`, constellation: constelacao(c.ra / 15, c.dec), bestTime: hhmm(best.t) } : undefined,
        moonIllumination: Math.round(lua * 100) / 100,
      }));
    }
  }
  return out;
}

// ================================================================ MISSÕES & PEQUENOS CORPOS
async function missoes() {
  const out = [];
  const launches = await readJson(join(DATA, 'launches.json'));
  for (const l of (launches?.launches || []).slice(0, 12)) {
    const d = new Date(l.net);
    if (!(d >= FROM && d < TO)) continue;
    out.push({
      date: d.toISOString(),
      title: `Lançamento · ${l.name}`,
      short: `${l.provider || 'Operador por confirmar'} · ${l.status_label || 'estado por confirmar'}`,
      description: (l.mission_description || `Lançamento ${l.rocket ? 'do foguetão ' + l.rocket : ''} a partir de ${l.pad || 'local por confirmar'}.`) +
        ` Estado atual: ${l.status_label || 'desconhecido'}. As datas de lançamento mudam com frequência — esta é a previsão mais recente publicada.`,
      tags: [l.provider, l.rocket, l.orbit].filter(Boolean).slice(0, 3),
      location: l.pad_location || l.pad,
      method: 'feed', source: 'Launch Library 2 (The Space Devs)', sourceUrl: l.url || 'https://thespacedevs.com/llapi',
      precision: l.net_precision || 'variável',
      forecast: true,
    });
  }
  const curated = await readJson(join(DATA, 'curated', 'milestones.json'));
  for (const m of curated?.milestones || []) {
    const d = new Date(m.date);
    if (!(d >= FROM && d < TO)) continue;
    out.push({ ...m, method: 'curado', forecast: d > NOW });
  }
  return out;
}

async function pequenosCorpos() {
  const out = [];
  const ca = await readJson(join(DATA, 'close-approaches.json'));
  for (const a of (ca?.approaches || []).filter(x => x.dist_ld < 5 || x.h < 21).slice(0, 25)) {
    const d = new Date(a.date);
    if (!(d >= FROM && d < TO)) continue;
    out.push({
      date: d.toISOString(),
      title: `Asteroide ${a.designation} passa perto da Terra`,
      short: `${a.dist_ld.toLocaleString('pt-PT', { maximumFractionDigits: 1 })} distâncias lunares · ~${a.diameter_label}`,
      description:
        `Passagem mais próxima a ${Math.round(a.dist_km).toLocaleString('pt-PT')} km (${a.dist_ld.toFixed(2)} vezes a distância Terra–Lua), ` +
        `a ${a.v_rel_kms.toFixed(1)} km/s relativamente à Terra. Diâmetro estimado: ${a.diameter_label} (a partir da magnitude absoluta H = ${a.h}). ` +
        'Órbita calculada pelo JPL — não há risco de impacto nesta passagem.',
      tags: [`${a.dist_ld.toFixed(1)} LD`, a.diameter_label, `H ${a.h}`],
      designation: a.designation,
      method: 'feed', source: 'NASA/JPL Small-Body Database (CAD API)', sourceUrl: `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(a.designation)}`,
      precision: 'minuto', forecast: true,
    });
  }
  const curated = await readJson(join(DATA, 'curated', 'milestones.json'));
  // Lista curada só entra se o JPL ainda não trouxer o mesmo objeto (evita duplicados).
  const fromJpl = new Set(out.map(e => e.designation));
  for (const m of curated?.small_bodies || []) {
    const d = new Date(m.date);
    if (d >= FROM && d < TO && !fromJpl.has(m.designation)) out.push({ ...m, method: 'curado', forecast: d > NOW });
  }
  return out;
}

// ================================================================ MONTAGEM
const CATS = [
  { key: 'eclipses', name: 'Eclipses', area: 'eclipses', color: '#E8975E', tagline: 'Calculados para Portugal',
    description: 'Eclipses solares e lunares calculados a partir das órbitas da Terra e da Lua, com a visibilidade e os horários para cidades portuguesas.', fn: eclipses },
  { key: 'meteoros', name: 'Chuvas de Meteoros', area: 'meteoros', color: '#FF9060', tagline: 'Picos previstos pela IMO',
    description: 'Todos os anos a Terra atravessa nuvens de poeira deixadas por cometas e asteroides. As datas dos picos seguem o modelo da International Meteor Organization; a direção, a melhor hora e a fase da Lua são calculadas para Lisboa.', fn: meteoros },
  { key: 'luas', name: 'Luas Cheias & Superluas', area: 'luas', color: '#C9D6E8', tagline: 'Fases e distância da Lua',
    description: 'Todas as luas cheias, com a distância exata à Terra. Chamamos "superlua" a uma Lua cheia a menos de 360 000 km.', fn: luas },
  { key: 'missoes', name: 'Missões & Lançamentos', area: 'missoes', color: '#7BB4E3', tagline: 'Próximos lançamentos e marcos',
    description: 'Lançamentos orbitais previstos (Launch Library 2, atualizado automaticamente) e marcos de missões publicados pelas agências espaciais. As datas de lançamento mudam com frequência.', fn: missoes },
  { key: 'estacoes', name: 'Estações', area: 'estacoes', color: '#B8A76E', tagline: 'Equinócios e solstícios',
    description: 'Os instantes exatos em que começam as estações astronómicas.', fn: estacoes },
  { key: 'planetas', name: 'Planetas', area: 'planetas', color: '#E4C580', tagline: 'Oposições, elongações, conjunções',
    description: 'Os melhores momentos para observar cada planeta, calculados a partir das suas órbitas: oposições, máximas elongações de Mercúrio e Vénus e conjunções entre planetas brilhantes.', fn: planetas },
  { key: 'cometas', name: 'Asteroides & Cometas', area: 'cometas', color: '#8DE0E8', tagline: 'Passagens próximas da Terra',
    description: 'Asteroides que passam perto da Terra segundo o JPL (NASA) e regressos de cometas periódicos conhecidos.', fn: pequenosCorpos },
];

async function main() {
  const categories = [];
  for (const c of CATS) {
    let events = [];
    try { events = await c.fn(); } catch (err) { console.warn(`[sky] ${c.key}: ${err.message}`); }
    events = events.filter(Boolean).map(e => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
    events.sort((a, b) => new Date(a.date) - new Date(b.date));
    const { fn, ...meta } = c;
    categories.push({ ...meta, events });
    console.log(`[sky] ${c.key}: ${events.length} eventos`);
  }
  const out = {
    _meta: {
      feed: 'sky', kind: 'calculo',
      generated_at: new Date().toISOString(),
      window: { from: FROM.toISOString(), to: TO.toISOString() },
      engine: ENGINE, engine_url: ENGINE_URL,
      reference_observer: 'Lisboa (38.72°N, 9.14°O)',
      note: 'Gerado automaticamente. Eventos com method="calculo" vêm de cálculo astronómico; "feed" de APIs oficiais; "curado" de fontes citadas em sourceUrl.',
    },
    categories,
  };
  await writeJson(args.out ? args.out : join(DATA, 'events.json'), out);
  const total = categories.reduce((n, c) => n + c.events.length, 0);
  console.log(`[sky] events.json gravado · ${total} eventos`);
  return total;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(err => { console.error('[sky] erro:', err); process.exit(1); });
}
export { main as computeSky, eclipses, luas, estacoes, planetas, meteoros };
