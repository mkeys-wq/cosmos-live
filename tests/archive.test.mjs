// Integridade do arquivo curado: nenhuma entrada sem fonte, estado válido, datas coerentes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const arc = JSON.parse(await readFile(new URL('../data/curated/archive.json', import.meta.url), 'utf-8'));
const ESTADOS = new Set(['verificado', 'a_verificar', 'revisao', 'corrigido', 'desatualizado']);

test('todas as entradas têm fonte https', () => {
  for (const e of arc.entries) {
    assert.ok(e.sources?.length, `sem fonte: ${e.title}`);
    for (const s of e.sources) assert.match(s.url, /^https:\/\//, `fonte inválida em ${e.title}`);
  }
});

test('estados editoriais válidos; revisão exige nota', () => {
  for (const e of arc.entries) {
    assert.ok(ESTADOS.has(e.status), `estado desconhecido: ${e.status}`);
    if (e.status !== 'verificado') assert.ok(e.review_note, `estado ${e.status} sem nota: ${e.title}`);
  }
});

test('datas válidas e não futuras; ids únicos', () => {
  const ids = new Set();
  for (const e of arc.entries) {
    assert.match(e.date, /^\d{4}-\d{2}(-\d{2})?$/, e.title);
    assert.ok(new Date(e.date) <= new Date(), `data no futuro: ${e.title}`);
    assert.ok(!ids.has(e.id), `id repetido: ${e.id}`); ids.add(e.id);
    assert.ok(e.last_verified && e.history?.length, `sem verificação/histórico: ${e.title}`);
  }
});
