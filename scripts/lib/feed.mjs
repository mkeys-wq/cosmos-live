// scripts/lib/feed.mjs — utilitários partilhados pela pipeline de dados do COSMOS.
//
// Princípios:
//  1. Uma falha nunca apaga o último dado válido: só se escreve quando há dados validados.
//  2. Cada recolha fica registada em data/status.json (tentativa, sucesso, erro, fonte).
//  3. Cada ficheiro leva um bloco _meta com fonte, URL de referência e data de recolha.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(__dirname, '..', '..');
export const DATA = join(ROOT, 'data');
const STATUS = join(DATA, 'status.json');

const UA = 'COSMOS-almanaque/0.2 (+https://cosmos-mzht.onrender.com; dados abertos)';

export async function readJson(path, fallback = null) {
  try { return JSON.parse(await readFile(path, 'utf-8')); }
  catch { return fallback; }
}

export async function writeJson(path, obj) {
  await mkdir(dirname(path), { recursive: true });
  // JSON compacto: os ficheiros são lidos pelo browser em cada visita (cerca de 40 % mais pequenos do que indentados)
  await writeFile(path, JSON.stringify(obj) + '\n', 'utf-8');
}

/** fetch com timeout, User-Agent identificável e erro explícito para HTTP != 2xx. */
export async function http(url, { as = 'json', timeoutMs = 20000, headers = {} } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: as === 'json' ? 'application/json' : '*/*', ...headers } });
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${new URL(url).host}`);
    return as === 'json' ? await res.json() : await res.text();
  } finally {
    clearTimeout(t);
  }
}

async function recordStatus(feed, patch) {
  const status = await readJson(STATUS, { _meta: {}, feeds: {} });
  status.feeds[feed] = { ...(status.feeds[feed] || {}), ...patch };
  status._meta.updated = new Date().toISOString();
  status._meta.note = 'Estado de cada fonte de dados. "last_success" é a data do dado mostrado no site.';
  await writeJson(STATUS, status);
}

/**
 * Executa uma recolha.
 * @param {object} opt
 *  - feed: identificador (ex.: "apod")
 *  - file: nome do ficheiro em data/
 *  - label, source, sourceUrl, kind ("periodico" | "calculo" | "previsao")
 *  - run: async () => payload (objeto sem _meta). Lança erro se os dados não forem válidos.
 *  - count: (payload) => número de itens (para o estado)
 */
export async function runFeed({ feed, file, label, source, sourceUrl, kind = 'periodico', run, count }) {
  const now = new Date().toISOString();
  const base = { label, source, source_url: sourceUrl, kind, file: `data/${file}`, last_attempt: now };
  try {
    const payload = await run();
    const out = { _meta: { feed, source, source_url: sourceUrl, kind, fetched_at: now }, ...payload };
    await writeJson(join(DATA, file), out);
    const items = count ? count(payload) : undefined;
    await recordStatus(feed, { ...base, ok: true, last_success: now, error: null, items });
    console.log(`[${feed}] ok${items != null ? ` · ${items} itens` : ''}`);
    return true;
  } catch (err) {
    await recordStatus(feed, { ...base, ok: false, error: String(err.message || err).slice(0, 300) });
    console.warn(`[${feed}] FALHOU — mantém-se o último dado válido. ${err.message || err}`);
    return false;
  }
}

/** Garante que um valor é um URL http(s) válido. */
export function isUrl(u) {
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; }
  catch { return false; }
}
