// tests/sky.test.mjs — valida o calendário calculado contra datas publicadas.
// Correr: npm test
//
// Referências (fontes públicas):
//  - Eclipses: NASA Eclipse Web Site, Fred Espenak — https://eclipse.gsfc.nasa.gov/
//  - Estações: USNO / IMCCE
//  - Oposições: tabelas de efemérides do JPL Horizons
// Tolerâncias generosas (horas/dias) — o objetivo é apanhar erros grosseiros, não validar segundos.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'cosmos-sky-'));
const out = join(dir, 'events.json');
execFileSync('node', ['scripts/compute-sky.mjs', '--from=2026-09-01', '--months=30', `--out=${out}`], { stdio: 'pipe' });
const data = JSON.parse(readFileSync(out, 'utf-8'));
const all = data.categories.flatMap(c => c.events.map(e => ({ ...e, cat: c.key })));

function find(cat, re, isoDay, tolHours = 24) {
  const target = new Date(isoDay).getTime();
  return all.find(e => e.cat === cat && re.test(e.title) && Math.abs(new Date(e.date).getTime() - target) <= tolHours * 3600e3);
}

test('gera todas as categorias e eventos suficientes', () => {
  assert.equal(data.categories.length, 7);
  for (const k of ['eclipses', 'meteoros', 'luas', 'estacoes', 'planetas']) {
    assert.ok(data.categories.find(c => c.key === k).events.length > 5, `categoria ${k} vazia`);
  }
});

test('eclipse solar total de 2 de agosto de 2027 (máximo ~10:07 UTC)', () => {
  const e = find('eclipses', /solar total/, '2027-08-02T10:07:00Z', 1);
  assert.ok(e, 'não encontrado');
  assert.ok(e.visibleFromPT, 'devia ser visível (parcial) de Portugal');
  const faro = e.cities.find(c => c.city === 'Faro');
  assert.ok(faro.obscuration > 0.95, `Faro devia ter >95% de obscuração, tem ${faro.obscuration}`);
});

test('eclipse anular de 26 de janeiro de 2028 é anular em Faro', () => {
  const e = find('eclipses', /solar anular/, '2028-01-26T15:00:00Z', 6);
  assert.ok(e, 'não encontrado');
  assert.equal(e.cities.find(c => c.city === 'Faro').kind, 'anular');
});

test('eclipses lunares conhecidos', () => {
  assert.ok(find('eclipses', /lunar penumbral/, '2027-02-20T23:13:00Z', 2), 'penumbral 20 fev 2027');
  assert.ok(find('eclipses', /lunar parcial/, '2028-01-12T04:13:00Z', 2), 'parcial 12 jan 2028');
  assert.ok(find('eclipses', /lunar total/, '2028-12-31T16:52:00Z', 2), 'total 31 dez 2028');
});

test('estações astronómicas', () => {
  assert.ok(find('estacoes', /Solstício de dezembro/, '2026-12-21T20:50:00Z', 1));
  assert.ok(find('estacoes', /Equinócio de março/, '2027-03-20T20:25:00Z', 1));
  assert.ok(find('estacoes', /Solstício de junho/, '2027-06-21T14:11:00Z', 1));
});

test('oposições planetárias', () => {
  assert.ok(find('planetas', /Saturno em oposição/, '2026-10-04T12:00:00Z', 24), 'Saturno 4 out 2026');
  assert.ok(find('planetas', /Marte em oposição/, '2027-02-19T15:00:00Z', 24), 'Marte 19 fev 2027');
  assert.ok(find('planetas', /Júpiter em oposição/, '2027-02-11T00:00:00Z', 30), 'Júpiter fev 2027');
});

test('superlua de 24 de dezembro de 2026', () => {
  const e = find('luas', /Superlua/, '2026-12-24T01:28:00Z', 2);
  assert.ok(e && e.distanceKm < 360000);
});

test('picos de chuvas de meteoros dentro de ±1 dia das datas habituais da IMO', () => {
  assert.ok(find('meteoros', /Gemínidas/, '2026-12-14T07:00:00Z', 30), 'Gemínidas 2026');
  assert.ok(find('meteoros', /Quadrântidas/, '2027-01-04T00:00:00Z', 30), 'Quadrântidas 2027');
  assert.ok(find('meteoros', /Perseidas/, '2027-08-13T00:00:00Z', 30), 'Perseidas 2027');
});

test('cada evento tem fonte, método e data válida', () => {
  for (const e of all) {
    assert.ok(!isNaN(new Date(e.date)), `data inválida em ${e.title}`);
    assert.ok(e.source && e.method, `sem fonte/método: ${e.title}`);
  }
});
