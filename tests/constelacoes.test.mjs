import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const D = JSON.parse(readFileSync(new URL('../data/curated/constelacoes.json', import.meta.url)));
const C = Object.fromEntries(D.constellations.map((c) => [c.id, c]));

test('constelações: as 88 da UAI, cada uma com fronteira e figura', () => {
  assert.equal(D.constellations.length, 88);
  for (const c of D.constellations) {
    assert.ok(c.bounds.length >= 1, c.id);
    assert.ok(c.lines.length >= 1, c.id);
    assert.ok(c.name && c.la && c.gen, c.id);
  }
  assert.equal(C.Ser.bounds.length, 2, 'Serpente tem duas partes (cabeça e cauda)');
});

test('constelações: áreas calculadas batem com as oficiais da UAI (±1,5 graus quadrados)', () => {
  const uai = { Hya: 1302.84, Vir: 1294.43, UMa: 1279.66, Cet: 1231.41, Her: 1225.15, Eri: 1137.92, Ori: 594.12, Cru: 68.45, UMi: 255.86, Oct: 291.05, Ser: 636.93, Equ: 71.64 };
  for (const [k, a] of Object.entries(uai)) assert.ok(Math.abs(C[k].area - a) < 1.5, `${k}: ${C[k].area} vs ${a}`);
  const total = D.constellations.reduce((s, c) => s + c.area, 0);
  assert.ok(Math.abs(total - 41252.96) < 5, `céu inteiro: ${total}`);
});

test('constelações: visibilidade de Portugal e melhor época', () => {
  assert.equal(C.Cru.pt, 'nunca');
  assert.equal(C.Ori.pt, 'total');
  assert.equal(C.Cen.pt, 'parcial');  // a Cruz do Sul nunca nasce; o Centauro só em parte
  assert.equal(C.UMi.dmax, 90);
  assert.equal(C.Oct.dmin, -90);
  assert.equal(C.Ori.month, 1);  // Orion: serões de inverno
  assert.equal(C.Sco.season, 'verão');
  assert.equal(C.Peg.season, 'outono');
});

test('constelações: objetos Messier atribuídos pela fronteira', () => {
  assert.ok(C.Ori.messier.includes('M42'));
  assert.ok(C.And.messier.includes('M31'));
  assert.ok(C.Sgr.messier.length >= 15);
  assert.equal(D.messier.filter((m) => m.con).length, 110);
});

test('constelações: estrelas com distância e constelação', () => {
  const F = D._meta.star_fields; const i = (k) => F.indexOf(k);
  const sirius = D.stars.find((s) => s[i('name')] === 'Sírio');
  assert.equal(sirius[i('con')], 'CMa');
  assert.ok(Math.abs(sirius[i('ly')] - 8.6) < 1);
  assert.ok(D.stars.length > 4500);
  assert.ok(D.stars.every((s) => C[s[i('con')]] || s[i('con')] === 'Ser'), 'todas as estrelas pertencem a uma constelação');
});
