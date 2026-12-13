import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVectors, SONDAS } from '../scripts/fetch-trajectories.mjs';

test('trajetórias: lê o CSV de vetores do JPL Horizons', () => {
  const txt = 'cabeçalho\n$$SOE\n2461387.500000000, A.D. 2026-Dec-13 00:00:00.0000, -1.0E+02, -1.3E+02,  6.0E+01,\n2461388.500000000, A.D. 2026-Dec-14 00:00:00.0000, -1.0E+02, -1.3E+02,  6.0E+01,\n$$EOE\nfim';
  const p = parseVectors(txt);
  assert.equal(p.length, 2);
  assert.deepEqual(p[0], ['2026-12-13', -100, -130, 60]);
  assert.equal(parseVectors('sem dados').length, 0);
});

test('trajetórias: nove sondas, cada uma com identificador do Horizons e missão', () => {
  assert.equal(SONDAS.length, 9);
  for (const s of SONDAS) { assert.match(s.id, /^-\d+$/); assert.ok(s.mission && s.start); }
});
