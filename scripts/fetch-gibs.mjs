#!/usr/bin/env node
// Camadas de observação da Terra para o PLANETA AGORA, a partir do NASA GIBS (sem chave).
// Lê o documento de capacidades WMTS e guarda, para cada camada escolhida, o nível máximo de zoom,
// o formato, a data mais recente disponível, o intervalo de datas e a legenda oficial.
// Uma camada que não exista no documento fica de fora (o site não a mostra).
import { runFeed, http } from './lib/feed.mjs';

const CAPS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml';
// id GIBS → como a apresentamos. "kind": observação direta, estimativa por satélite ou análise (modelo + observações).
const CAMADAS = [
  { id: 'VIIRS_SNPP_CorrectedReflectance_TrueColor', title: 'Nuvens e superfície (cor real)', group: 'base', kind: 'observacao', what: 'Imagem em cor real do satélite Suomi NPP (instrumento VIIRS), composta pelas passagens do dia.' },
  { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', title: 'Nuvens e superfície (Terra/MODIS)', group: 'base', kind: 'observacao', what: 'Imagem em cor real do satélite Terra (instrumento MODIS).' },
  { id: 'MODIS_Terra_Land_Surface_Temp_Day', title: 'Temperatura da superfície terrestre (dia)', group: 'overlay', kind: 'observacao', what: 'Temperatura do solo medida por satélite durante o dia; não é a temperatura do ar.' },
  { id: 'GHRSST_L4_MUR_Sea_Surface_Temperature', title: 'Temperatura da superfície do mar', group: 'overlay', kind: 'analise', what: 'Análise diária (GHRSST MUR) que combina vários satélites e boias; preenche zonas com nuvens.' },
  { id: 'IMERG_Precipitation_Rate', title: 'Precipitação', group: 'overlay', kind: 'estimativa', what: 'Estimativa da intensidade de precipitação a partir da constelação GPM (IMERG).' },
  { id: 'MODIS_Terra_NDSI_Snow_Cover', title: 'Neve', group: 'overlay', kind: 'observacao', what: 'Cobertura de neve detetada pelo MODIS (índice NDSI).' },
  { id: 'AMSRU2_Sea_Ice_Concentration_12km', title: 'Gelo marinho', group: 'overlay', kind: 'observacao', what: 'Concentração de gelo marinho medida por micro-ondas (AMSR2).' },
  { id: 'Coastlines_15m', title: 'Linhas de costa', group: 'ref', kind: 'referencia', what: 'Contornos da costa (OpenStreetMap, via GIBS).' },
  { id: 'Reference_Labels_15m', title: 'Nomes de lugares', group: 'ref', kind: 'referencia', what: 'Etiquetas de referência (OpenStreetMap, via GIBS).' },
  { id: 'VIIRS_SNPP_Thermal_Anomalies_375m_All', title: 'Incêndios e anomalias térmicas', group: 'overlay', kind: 'observacao', what: 'Pontos quentes detetados pelo VIIRS; podem incluir fontes industriais.' },
];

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
    out[id] = {
      matrix_set: sets[0]?.name || null, max_zoom: sets[0]?.level ?? null,
      ext: fmt === 'jpeg' ? 'jpg' : fmt || null, default_date: def,
      range: vals.length ? vals[vals.length - 1] : null,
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
      const layers = CAMADAS.filter(c => caps[c.id]?.matrix_set && caps[c.id]?.ext).map(c => ({ ...c, ...caps[c.id],
        url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${c.id}/default/${caps[c.id].default_date ? '{time}/' : ''}${caps[c.id].matrix_set}/{z}/{y}/{x}.${caps[c.id].ext}` }));
      if (!layers.some(l => l.group === 'base')) throw new Error('nenhuma camada de base disponível no GIBS');
      const em_falta = CAMADAS.filter(c => !layers.find(l => l.id === c.id)).map(c => c.id);
      return { layers, missing: em_falta };
    },
  });
}
