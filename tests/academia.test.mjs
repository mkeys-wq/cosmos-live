// Integridade da Academia: cada pergunta tem uma única resposta válida, explicação e fonte https;
// cada passo de um percurso aponta para um elemento que existe no site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const A = JSON.parse(await readFile(new URL('../data/curated/academia.json', import.meta.url), 'utf-8'));
const html = await readFile(new URL('../index.html', import.meta.url), 'utf-8');

test('percursos completos e ids únicos', () => {
  const ids = new Set();
  for (const p of A.paths) {
    assert.ok(!ids.has(p.id), `id repetido ${p.id}`); ids.add(p.id);
    assert.ok(p.title && p.summary && p.objectives?.length >= 3, `${p.id}: falta título, resumo ou objetivos`);
    assert.ok(p.steps?.length >= 3 && p.quiz?.length >= 5, `${p.id}: poucos passos ou perguntas`);
    assert.ok(p.teacher?.activities?.length >= 2 && p.teacher?.discussion?.length >= 1, `${p.id}: ficha do professor incompleta`);
  }
});

test('cada pergunta tem uma resposta válida, explicação e fonte', () => {
  for (const p of A.paths) for (const q of p.quiz) {
    assert.ok(q.options.length >= 3, `${p.id}: "${q.q}" com poucas opções`);
    assert.equal(new Set(q.options).size, q.options.length, `${p.id}: opções repetidas em "${q.q}"`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, `${p.id}: resposta inválida em "${q.q}"`);
    assert.ok(q.explanation?.length > 20, `${p.id}: sem explicação em "${q.q}"`);
    assert.match(q.source, /^https:\/\//, `${p.id}: fonte inválida em "${q.q}"`);
  }
});

test('os passos apontam para rotas e elementos existentes', () => {
  const routes = html.match(/const routes = \[([^\]]+)\]/)[1];
  for (const p of A.paths) for (const s of p.steps) {
    assert.ok(routes.includes(`'${s.route}'`), `${p.id}: rota inexistente ${s.route}`);
    assert.ok(html.includes(`id="${s.anchor}"`), `${p.id}: elemento inexistente #${s.anchor}`);
  }
});
