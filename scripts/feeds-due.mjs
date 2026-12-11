#!/usr/bin/env node
// Decide que recolhas estão em atraso, a partir de data/status.json.
// O agendamento do GitHub Actions falha muitas vezes (intervalos reais de 3 a 13 h com um cron de 3 h),
// por isso o workflow acorda de hora a hora e só recolhe o que já passou do prazo.
// Escreve "frequent=true|false" e "daily=true|false" em $GITHUB_OUTPUT (ou no stdout).
import { readFileSync, appendFileSync } from 'node:fs';

export const PRAZO_FREQUENTE_MIN = 150; // ~2,5 h: o IPMA observa de hora a hora; as outras fontes mudam a cada poucas horas
export const PRAZO_DIARIO_H = 20;

export function due(status, now = Date.now()) {
  const age = (feed) => {
    const t = status?.feeds?.[feed]?.last_attempt;
    return t ? (now - Date.parse(t)) / 60000 : Infinity;
  };
  return {
    frequent: Math.min(age('atmosfera'), age('apod')) >= PRAZO_FREQUENTE_MIN,
    daily: Math.min(age('gibs'), age('probes')) >= PRAZO_DIARIO_H * 60,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let status = null;
  try { status = JSON.parse(readFileSync('data/status.json', 'utf8')); } catch { /* sem estado: recolher tudo */ }
  const force = process.argv.includes('--force');
  const d = force ? { frequent: true, daily: true } : due(status);
  const out = `frequent=${d.frequent}\ndaily=${d.daily}\n`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, out);
  process.stdout.write(out);
}
