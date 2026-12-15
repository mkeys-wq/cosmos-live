/* COSMOS · DataChart: gráficos temporais em SVG, leves e acessíveis, para dados reais.
   window.CosmosChart.time(el, { series, bars, unit, height, tz, now, yMin, yMax, label })
     series: [{ name, points: [[t(ms), valor]], color, dash: true|false, kind: 'observacao'|'previsao'|'modelo' }]
     bars:   [{ name, points: [[t, valor]], color, kind }]   (barras por hora, eixo próprio à direita se rightUnit)
   Toque ou passagem do rato mostra os valores nesse instante. Inclui uma tabela escondida para leitores de ecrã. */
(function () {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 1) => n == null || !Number.isFinite(+n) ? '—' : Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const KIND = { observacao: 'observação', previsao: 'previsão', modelo: 'modelo' };
  function nice(lo, hi, n = 4) {
    if (lo === hi) { lo -= 1; hi += 1; }
    const step0 = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(step0)), step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= step0);
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, t = [];
    for (let v = a; v <= b + step / 2; v += step) t.push(+v.toFixed(6));
    return { lo: a, hi: b, ticks: t };
  }
  function time(el, o) {
    const W = 900, H = o.height || 260, L = 46, R = o.bars && o.rightUnit ? 46 : 16, T = 14, B = 34;
    const all = [...(o.series || []), ...(o.bars || [])].flatMap((s) => s.points.filter((p) => p[1] != null && Number.isFinite(p[1])));
    if (!all.length) { el.innerHTML = '<p class="muted">Sem dados para este gráfico.</p>'; return; }
    const t0 = Math.min(...all.map((p) => p[0])), t1 = Math.max(...all.map((p) => p[0]));
    const lv = (o.series || []).flatMap((s) => s.points.map((p) => p[1]).filter((v) => v != null));
    let ylo = o.yMin ?? Math.min(...(lv.length ? lv : [0])), yhi = o.yMax ?? Math.max(...(lv.length ? lv : [1]));
    if (o.minSpan && yhi - ylo < o.minSpan) { const m = (ylo + yhi) / 2; ylo = m - o.minSpan / 2; yhi = m + o.minSpan / 2; } // não exagerar variações mínimas
    const Y1 = nice(ylo, yhi);
    const bv = (o.bars || []).flatMap((s) => s.points.map((p) => p[1]).filter((v) => v != null));
    const Y2 = nice(0, Math.max(o.barMin ?? 1, ...bv));
    const X = (t) => L + (t - t0) / ((t1 - t0) || 1) * (W - L - R);
    const Y = (v) => T + (1 - (v - Y1.lo) / (Y1.hi - Y1.lo)) * (H - T - B);
    const Yb = (v) => T + (1 - v / Y2.hi) * (H - T - B);
    const tz = o.tz || 'Europe/Lisbon';
    const hh = (t) => new Date(t).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz });
    const dd = (t) => new Date(t).toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', timeZone: tz });
    // marcas de tempo: meia-noite local de cada dia (e o meio-dia se houver espaço)
    const ticks = []; const span = t1 - t0;
    const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    if (span > 3 * 365.25 * 86400e3) { // décadas ou séculos: marcas de 10, 20 ou 50 anos
      const y0 = new Date(t0).getUTCFullYear(), y1 = new Date(t1).getUTCFullYear(), st = (y1 - y0) > 120 ? 20 : (y1 - y0) > 50 ? 10 : 5;
      for (let y = Math.ceil(y0 / st) * st; y <= y1; y += st) ticks.push({ t: Date.UTC(y, 0, 1), mid: true, label: String(y) });
    } else if (span > 20 * 86400e3) { // séries longas: uma marca no início de cada mês
      const d = new Date(t0); for (let m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); m.getTime() <= t1; m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1))) ticks.push({ t: m.getTime(), mid: true, label: MES[m.getUTCMonth()] });
    } else for (let t = t0 - (t0 % 3600e3); t <= t1; t += 3600e3) { const h = +new Date(t).toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz }); if (h === 0 || (span < 4 * 86400e3 && h === 12)) ticks.push({ t, mid: h === 0 }); }
    let s = '';
    s += `<g class="dc-grid">${Y1.ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${nf(v)}</text>`).join('')}</g>`;
    s += `<g class="dc-x">${ticks.map((k) => `<line x1="${X(k.t).toFixed(1)}" x2="${X(k.t).toFixed(1)}" y1="${T}" y2="${H - B}" class="${k.mid ? 'mid' : ''}"/><text x="${X(k.t).toFixed(1)}" y="${H - B + 16}" text-anchor="middle">${k.label || (k.mid ? dd(k.t) : '12 h')}</text>`).join('')}</g>`;
    if (o.unit) s += `<text x="${L - 6}" y="${T - 2}" text-anchor="end" class="dc-unit">${esc(o.unit)}</text>`;
    if (o.bars) {
      const bw = Math.max(1.5, (W - L - R) / Math.max(24, (span / 3600e3)) * 0.7);
      for (const b of o.bars) s += `<g class="dc-bars" style="--c:${b.color}">${b.points.filter((p) => p[1] > 0).map(([t, v]) => `<rect x="${(X(t) - bw / 2).toFixed(1)}" y="${Yb(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - B - Yb(v)).toFixed(1)}"/>`).join('')}</g>`;
      if (o.rightUnit) s += `<g class="dc-grid r">${Y2.ticks.map((v) => `<text x="${W - R + 6}" y="${(Yb(v) + 4).toFixed(1)}">${nf(v)}</text>`).join('')}<text x="${W - R + 6}" y="${T - 2}" class="dc-unit">${esc(o.rightUnit)}</text></g>`;
    }
    for (const se of o.series || []) {
      const segs = []; let cur = [];
      for (const [t, v] of se.points) { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(`${X(t).toFixed(1)},${Y(v).toFixed(1)}`); }
      if (cur.length) segs.push(cur);
      s += `<g class="dc-line${se.dash ? ' dash' : ''}" style="--c:${se.color}">${segs.map((g) => `<polyline points="${g.join(' ')}"/>`).join('')}${se.dots ? se.points.filter((p) => p[1] != null).map(([t, v]) => `<circle cx="${X(t).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.2"/>`).join('') : ''}</g>`;
    }
    if (o.arrows) s += `<g class="dc-arrows">${o.arrows.points.map(([t, deg]) => `<g transform="translate(${X(t).toFixed(1)} ${(H - B - 10)}) rotate(${(deg + 180) % 360})"><path d="M0 -6 L3 3 L0 1 L-3 3Z"/></g>`).join('')}</g>`;
    const now = o.now ?? Date.now();
    if (now > t0 && now < t1) s += `<line class="dc-now" x1="${X(now).toFixed(1)}" x2="${X(now).toFixed(1)}" y1="${T}" y2="${H - B}"/><text class="dc-nowt" x="${(X(now) + 4).toFixed(1)}" y="${T + 10}">agora</text>`;
    s += `<g class="dc-hover" hidden><line y1="${T}" y2="${H - B}"/></g>`;
    const legend = [...(o.series || []), ...(o.bars || [])].map((x) => `<span class="dc-leg"><i class="${x.dash ? 'dash' : ''}${(o.bars || []).includes(x) ? ' bar' : ''}" style="--c:${x.color}"></i>${esc(x.name)}${x.kind ? ` <small>${esc(KIND[x.kind] || x.kind)}</small>` : ''}</span>`).join('');
    // tabela para leitores de ecrã (amostra de 3 em 3 horas)
    const times = [...new Set(all.map((p) => p[0]))].sort((a, b) => a - b).filter((t, i) => i % 3 === 0);
    const val = (se, t) => { const p = se.points.find((q) => q[0] === t); return p ? nf(p[1]) : '—'; };
    const table = `<div class="sr-only"><table><caption>${esc(o.label || 'Dados do gráfico')}</caption><thead><tr><th>Hora</th>${[...(o.series || []), ...(o.bars || [])].map((x) => `<th>${esc(x.name)}</th>`).join('')}</tr></thead><tbody>${times.map((t) => `<tr><th>${dd(t)} ${hh(t)}</th>${[...(o.series || []), ...(o.bars || [])].map((x) => `<td>${val(x, t)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    el.innerHTML = `<div class="dc"><div class="dc-legend">${legend}</div><svg viewBox="0 0 ${W} ${H}" class="dc-svg" role="img" aria-label="${esc(o.label || '')}">${s}</svg><p class="dc-tip" aria-live="polite"></p>${table}</div>`;
    const svg = el.querySelector('svg'), hov = svg.querySelector('.dc-hover'), tip = el.querySelector('.dc-tip');
    const show = (cx) => {
      const b = svg.getBoundingClientRect(), x = (cx - b.left) / b.width * W; if (x < L || x > W - R) return;
      const t = t0 + (x - L) / (W - L - R) * (t1 - t0);
      const near = (pts) => pts.reduce((a, p) => (Math.abs(p[0] - t) < Math.abs(a[0] - t) ? p : a), pts[0]);
      const parts = [...(o.series || []), ...(o.bars || [])].filter((x2) => x2.points.length).map((x2) => { const p = near(x2.points); return Math.abs(p[0] - t) < 2 * 3600e3 && p[1] != null ? `<span style="color:${x2.color}">●</span> ${esc(x2.name)}: <strong>${nf(p[1])} ${esc(x2.unit ?? ((o.bars || []).includes(x2) ? (o.rightUnit || '') : (o.unit || '')))}</strong>` : ''; }).filter(Boolean);
      hov.hidden = false; hov.querySelector('line').setAttribute('x1', x); hov.querySelector('line').setAttribute('x2', x);
      tip.innerHTML = `${dd(t)}, ${hh(t)} · ${parts.join(' · ') || 'sem dados nesta hora'}`;
    };
    svg.addEventListener('pointermove', (e) => show(e.clientX));
    svg.addEventListener('pointerdown', (e) => show(e.clientX));
  }
  window.CosmosChart = { time };
})();
