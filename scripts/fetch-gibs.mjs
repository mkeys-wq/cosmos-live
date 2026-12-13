#!/usr/bin/env node
// Camadas de observação da Terra para o PLANETA AGORA, a partir do NASA GIBS (sem chave).
// Lê o documento de capacidades WMTS e guarda, para cada camada escolhida, o nível máximo de zoom,
// o formato, a data mais recente disponível, o intervalo de datas e a legenda oficial.
// Uma camada que não exista no documento fica de fora (o site não a mostra).
import { runFeed, http } from './lib/feed.mjs';

const CAPS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml';
// id GIBS → como a apresentamos. "kind": observação direta, estimativa por satélite ou análise (modelo + observações).
const CAMADAS = [
  // Cor real VIIRS: o Suomi NPP deixou de ter imagens recentes no GIBS; escolhe-se o satélite com a data mais recente.
  { id: null, latest: true, match: [/^VIIRS_NOAA21_CorrectedReflectance_TrueColor$/, /^VIIRS_NOAA20_CorrectedReflectance_TrueColor$/, /^VIIRS_SNPP_CorrectedReflectance_TrueColor$/],
    title: 'Nuvens e superfície (cor real, VIIRS)', group: 'base', kind: 'observacao', what: 'Imagem em cor real do instrumento VIIRS ({sat}), composta pelas passagens do dia.' },
  { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', title: 'Nuvens e superfície (Terra/MODIS)', group: 'base', kind: 'observacao', what: 'Imagem em cor real do satélite Terra (instrumento MODIS).' },
  { id: 'MODIS_Terra_Land_Surface_Temp_Day', title: 'Temperatura da superfície terrestre (dia)', group: 'overlay', kind: 'observacao', what: 'Temperatura do solo medida por satélite durante o dia; não é a temperatura do ar.' },
  { id: 'GHRSST_L4_MUR_Sea_Surface_Temperature', title: 'Temperatura da superfície do mar', group: 'overlay', kind: 'analise', what: 'Análise diária (GHRSST MUR) que combina vários satélites e boias; preenche zonas com nuvens.' },
  { id: 'IMERG_Precipitation_Rate', title: 'Precipitação', group: 'overlay', kind: 'estimativa', what: 'Estimativa da intensidade de precipitação a partir da constelação GPM (IMERG).' },
  { id: 'MODIS_Terra_NDSI_Snow_Cover', title: 'Neve', group: 'overlay', kind: 'observacao', what: 'Cobertura de neve detetada pelo MODIS (índice NDSI).' },
  { id: null, latest: true, match: [/^AMSRU2_Sea_Ice_Concentration_12km$/, /^AMSR2_Sea_Ice_Concentration_12km$/, /Sea_Ice_Concentration/i],
    title: 'Gelo marinho', group: 'overlay', kind: 'observacao', what: 'Concentração de gelo marinho medida por micro-ondas.' },
  { id: null, match: [/^MODIS_Aqua_L2_Chlorophyll_A$/, /^MODIS_Aqua_Chlorophyll_A$/, /^VIIRS_NOAA20_Chlorophyll_a$/i, /Chlorophyll_A/i],
    title: 'Clorofila (fitoplâncton)', group: 'overlay', kind: 'observacao', what: 'Concentração de clorofila-a estimada pela cor do oceano; indica a abundância de fitoplâncton. Muitas lacunas por causa das nuvens.' },
  { id: null, match: [/^SMAP_L3_Sea_Surface_Salinity_CAP_8Day_RunningMean$/, /^SMAP_L3_Sea_Surface_Salinity_REMSS_8Day_RunningMean$/, /SMAP.*Sea_Surface_Salinity/i, /Sea_Surface_Salinity/i],
    title: 'Salinidade da superfície do mar', group: 'overlay', kind: 'observacao', what: 'Salinidade medida por micro-ondas a partir do satélite SMAP (média móvel de 8 dias, baixa resolução).' },
  { id: 'Coastlines_15m', title: 'Linhas de costa', group: 'ref', kind: 'referencia', what: 'Contornos da costa (OpenStreetMap, via GIBS).' },
  { id: 'Reference_Labels_15m', title: 'Nomes de lugares', group: 'ref', kind: 'referencia', what: 'Etiquetas de referência (OpenStreetMap, via GIBS).' },
  { id: null, match: [/^VIIRS_SNPP_Thermal_Anomalies_375m_All$/, /^VIIRS_NOAA20_Thermal_Anomalies_375m_All$/, /^MODIS_Terra_Thermal_Anomalies_All$/, /Thermal_Anomalies.*All/i],
    title: 'Incêndios e anomalias térmicas', group: 'overlay', kind: 'observacao', what: 'Pontos quentes detetados por satélite (VIIRS ou MODIS); podem incluir fontes industriais e erupções vulcânicas.' },
  { id: null, match: [/^MODIS_Terra_NDVI_8Day$/, /^MODIS_Aqua_NDVI_8Day$/, /^MODIS_Terra_L3_NDVI_16Day$/, /NDVI/i],
    title: 'Vegetação (NDVI)', group: 'overlay', kind: 'observacao', what: 'Índice de vegetação por diferença normalizada: verde mais intenso indica vegetação mais densa e ativa. Composição de vários dias.' },
  { id: null, match: [/^MODIS_Combined_Value_Added_AOD$/, /^MODIS_Terra_Aerosol_Optical_Depth_3km$/, /^MODIS_Terra_Aerosol$/, /Aerosol_Optical_Depth/i],
    title: 'Aerossóis (poeiras, fumo, poluição)', group: 'overlay', kind: 'estimativa', what: 'Espessura ótica dos aerossóis: poeiras do Sara, fumo de incêndios e poluição. Valores altos indicam ar mais carregado; não mede a qualidade do ar ao nível do solo.' },
];

// Mapa de cores GIBS v1.3: <ColorMap title units><Entries>…</Entries><Legend type><LegendEntry rgb tooltip/>…</Legend></ColorMap>
// Devolve { units, type, stops: [{ c: '#rrggbb', t: 'rótulo' }] } com no máximo 12 cores (as pontas mantêm-se).
export function parseColormap(xml) {
  const maps = [...xml.matchAll(/<ColorMap\b([^>]*)>([\s\S]*?)<\/ColorMap>/g)];
  const withLegend = maps.find((m) => /<LegendEntry/.test(m[2]) && !/title="No Data"/i.test(m[1])) || maps.find((m) => /<LegendEntry/.test(m[2]));
  if (!withLegend) return null;
  const attr = (s, k) => (new RegExp(`\\b${k}="([^"]*)"`).exec(s) || [])[1] || '';
  const type = (/<Legend\b[^>]*type="([^"]+)"/.exec(withLegend[2]) || [])[1] || 'continuous';
  const hex = (rgb) => '#' + rgb.split(',').slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('');
  let stops = [...withLegend[2].matchAll(/<LegendEntry\b([^>]*)\/?>/g)].map((m) => ({ c: hex(attr(m[1], 'rgb')), t: attr(m[1], 'tooltip').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') }));
  if (stops.length > 12) { const n = stops.length; stops = Array.from({ length: 12 }, (_, i) => stops[Math.round(i * (n - 1) / 11)]); }
  return stops.length ? { units: attr(withLegend[1], 'units'), type, stops } : null;
}

export function pickLatest(ids, caps) {
  return [...ids].sort((a, b) => String(caps[b].default_date).localeCompare(String(caps[a].default_date)))[0] || null;
}

export function parseCaps(xml) {
  const out = {};
  for (const block of xml.split('<Layer>').slice(1)) {
    const id = block.match(/<ows:Identifier>([^<]+)<\/ows:Identifier>/)?.[1];
    if (!id) continue;
    const sets = [...block.matchAll(/<TileMatrixSet>(GoogleMapsCompatible_Level(\d+))<\/TileMatrixSet>/g)].map(m => ({ name: m[1], level: +m[2] }));
    const fmt = block.match(/<Format>image\/(png|jpeg)<\/Format>/)?.[1];
    const def = block.match(/<Dimension>[\s\S]*?<Default>([^<]+)<\/Default>/)?.[1] || null;
    const vals = [...block.matchAll(/<Value>([^<]+)<\/Value>/g)].map(m => m[1]);
    const legend = [...block.matchAll(/<LegendURL[^>]*xlink:href="([^"]+)"/g)].map(m => m[1]);
    // o documento de capacidades aponta para o mapa de cores oficial de cada camada (o nome nem sempre é o id da camada)
    const colormap = [...block.matchAll(/<ows:Metadata\b[^>]*>/g)].map(m => m[0]).filter(t => /colormap/i.test(t)).map(t => (t.match(/xlink:href="([^"]+)"/) || [])[1]).filter(Boolean).sort((x, y) => (/v1\.3/.test(y) - /v1\.3/.test(x)))[0] || null;
    out[id] = {
      matrix_set: sets[0]?.name || null, max_zoom: sets[0]?.level ?? null,
      ext: fmt === 'jpeg' ? 'jpg' : fmt || null, default_date: def,
      range: vals.length ? vals[vals.length - 1] : null,
      colormap,
      legend: legend.find(u => u.endsWith('.svg') && /H\.svg$|horizontal/i.test(u)) || legend.find(u => u.endsWith('.png')) || legend[0] || null,
    };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await runFeed({
    feed: 'gibs', file: 'gibs.json', label: 'Camadas do Planeta Agora',
    source: 'NASA · Global Imagery Browse Services (GIBS)', sourceUrl: 'https://www.earthdata.nasa.gov/', kind: 'periodico',
    count: p => p.layers.length,
    run: async () => {
      const xml = await http(CAPS, { as: 'text', timeoutMs: 60000 });
      const caps = parseCaps(xml);
      const ids = Object.keys(caps).filter(k => caps[k].matrix_set && caps[k].ext);
      // Camadas indicadas por padrão: escolher o primeiro identificador existente (com data, de preferência).
      for (const c of CAMADAS) {
        if (c.id || !c.match) continue;
        if (c.latest) {
          // Entre todos os candidatos, o que tem a imagem mais recente (evita mostrar um satélite parado como o atual).
          const hits = [...new Set(c.match.flatMap(re => ids.filter(k => re.test(k))))].filter(k => caps[k].default_date);
          c.id = pickLatest(hits, caps);
        } else {
          for (const re of c.match) { const hit = ids.filter(k => re.test(k)).sort((a, b) => !!caps[b].default_date - !!caps[a].default_date)[0]; if (hit) { c.id = hit; break; } }
        }
        if (c.id && c.what.includes('{sat}')) c.what = c.what.replace('{sat}', /NOAA21/.test(c.id) ? 'NOAA-21' : /NOAA20/.test(c.id) ? 'NOAA-20' : 'Suomi NPP');
        delete c.match; delete c.latest;
      }
      const layers = CAMADAS.filter(c => c.id && caps[c.id]?.matrix_set && caps[c.id]?.ext).map(c => ({ ...c, ...caps[c.id],
        url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${c.id}/default/${caps[c.id].default_date ? '{time}/' : ''}${caps[c.id].matrix_set}/{z}/{y}/{x}.${caps[c.id].ext}` }));
      if (!layers.some(l => l.group === 'base')) throw new Error('nenhuma camada de base disponível no GIBS');
      // Legendas oficiais: mapas de cores do GIBS (unidades e cores de cada valor), para as camadas de dados.
      for (const l of layers.filter((x) => x.group === 'overlay')) {
        const url = l.colormap || `https://gibs.earthdata.nasa.gov/colormaps/v1.3/${l.id}.xml`;
        try { l.scale = parseColormap(await http(url, { as: 'text', timeoutMs: 20000 })); } catch (e) { console.warn(`[gibs] legenda de ${l.id} (${url}): ${e.message}`); }
      }
      const em_falta = CAMADAS.filter(c => !layers.find(l => l.id === c.id)).map(c => c.id || c.title);
      // Globo 3D: imagem global equirretangular pedida ao WMS do GIBS (EPSG:4326). Testar um pedido pequeno.
      const wms = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&FORMAT=image/jpeg&LAYERS={layers}&WIDTH={w}&HEIGHT={h}&TIME={time}';
      const base = layers.find(l => l.group === 'base');
      let wms_ok = false;
      try {
        const test = wms.replace('{layers}', base.id).replace('{w}', '64').replace('{h}', '32').replace('{time}', base.default_date || '');
        const r = await fetch(test, { signal: AbortSignal.timeout(30000) });
        wms_ok = r.ok && (r.headers.get('content-type') || '').startsWith('image/');
      } catch { wms_ok = false; }
      return { layers, missing: em_falta, wms: { url: wms, ok: wms_ok } };
    },
  });
}
