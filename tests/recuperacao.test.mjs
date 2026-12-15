import { test } from 'node:test';
import assert from 'node:assert/strict';
import { due } from '../scripts/feeds-due.mjs';
import { pickLatest } from '../scripts/fetch-gibs.mjs';

const st = (min, h) => {
  const now = Date.parse('2026-12-11T22:00:00Z');
  const t = (m) => new Date(now - m * 60000).toISOString();
  return [{ feeds: { atmosfera: { last_attempt: t(min) }, apod: { last_attempt: t(min) }, gibs: { last_attempt: t(h * 60) }, probes: { last_attempt: t(h * 60) } } }, now];
};

test('recolhas: nada em atraso logo depois de uma recolha', () => {
  assert.deepEqual(due(...st(30, 2)), { frequent: false, daily: false });
});
test('recolhas: frequentes em atraso ao fim de 2,5 h', () => {
  assert.deepEqual(due(...st(160, 3)), { frequent: true, daily: false });
});
test('recolhas: diárias em atraso ao fim de 20 h (o caso de 13 h sem execuções)', () => {
  assert.deepEqual(due(...st(13 * 60, 21)), { frequent: true, daily: true });
});
test('recolhas: sem status.json recolhe tudo', () => {
  assert.deepEqual(due(null), { frequent: true, daily: true });
});
test('GIBS: entre candidatos escolhe a imagem mais recente', () => {
  const caps = {
    VIIRS_SNPP_CorrectedReflectance_TrueColor: { default_date: '2026-11-02' },
    VIIRS_NOAA20_CorrectedReflectance_TrueColor: { default_date: '2026-12-10' },
    VIIRS_NOAA21_CorrectedReflectance_TrueColor: { default_date: '2026-12-09' },
  };
  assert.equal(pickLatest(Object.keys(caps), caps), 'VIIRS_NOAA20_CorrectedReflectance_TrueColor');
  assert.equal(pickLatest([], caps), null);
});

import { parseColormap } from '../scripts/fetch-gibs.mjs';
test('GIBS: lê a legenda oficial (mapa de cores) com unidades e cores', () => {
  const xml = '<ColorMaps><ColorMap title="No Data"><Entries><ColorMapEntry rgb="0,0,0" transparent="true" nodata="true"/></Entries><Legend type="classification"><LegendEntry rgb="0,0,0" tooltip="No Data"/></Legend></ColorMap>'
    + '<ColorMap title="SST" units="C"><Entries><ColorMapEntry rgb="1,2,3" value="[0,1)"/></Entries><Legend type="continuous">'
    + Array.from({ length: 30 }, (_, i) => `<LegendEntry rgb="${i * 8},0,${255 - i * 8}" tooltip="${i} &amp;ndash; ${i + 1} C" id="${i}"/>`).join('') + '</Legend></ColorMap></ColorMaps>';
  const s = parseColormap(xml);
  assert.equal(s.units, 'C');
  assert.equal(s.type, 'continuous');
  assert.equal(s.stops.length, 12, 'reduzida a 12 cores');
  assert.equal(s.stops[0].c, '#0000ff');
  assert.equal(parseColormap('<x/>'), null);
});

import { parseCO2, parseGistemp } from '../scripts/fetch-clima.mjs';
test('clima: lê o CO₂ da NOAA e a temperatura da NASA, ignorando meses em falta', () => {
  assert.deepEqual(parseCO2('# comentário\nyear,month,decimal date,average,deseasonalized\n1958,3,1958.2027,315.71,314.44,-1,-9.99,-0.99\n'), [['1958-03', 315.71, 314.44]]);
  const g = parseGistemp('Land-Ocean: Global Means\nYear,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N\n1880,-.18,-.24,-.09,-.16,-.10,-.21,-.18,-.10,-.14,-.23,-.22,-.18,-.17,***\n2026,1.2,***,***,***,***,***,***,***,***,***,***,***,****,****\n');
  assert.deepEqual(g, [[1880, -0.17]]);
});
