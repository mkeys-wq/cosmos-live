/* COSMOS · Calendário de lançamentos: lê /data/launches.json (Launch Library 2) e desenha no browser. */
(function () {
  'use strict';
  const out = document.getElementById('lanOut'); if (!out) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = 'Europe/Lisbon';
  const when = (l) => { const d = new Date(l.net); const p = l.net_precision; if (p === 'mês') return d.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric', timeZone: TZ }); if (p === 'dia') return d.toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ }); return d.toLocaleString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }); };
  const cd = (iso) => { const s = Math.max(0, (new Date(iso) - Date.now()) / 1000); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`; };
  const ST = { Go: ['Confirmado', 'ok'], TBC: ['A confirmar', 'warn'], TBD: ['Data por definir', 'muted'], Hold: ['Em espera', 'warn'], 'In Flight': ['Em voo', 'info'], Success: ['Sucesso', 'ok'], Failure: ['Falhou', 'bad'], 'Partial Failure': ['Falha parcial', 'warn'] };
  const country = (loc) => { const m = String(loc || '').split(',').pop().trim(); return { USA: 'EUA', 'United States': 'EUA', China: 'China', 'People\'s Republic of China': 'China', 'New Zealand': 'Nova Zelândia', 'French Guiana': 'Guiana Francesa', Kazakhstan: 'Cazaquistão', Russia: 'Rússia', 'Russian Federation': 'Rússia', India: 'Índia', Japan: 'Japão' }[m] || m; };
  let D = null, f = { prov: '', when: 'todos' };

  function card(l) {
    const st = ST[l.status] || [l.status_label || l.status || '—', 'muted'];
    const future = new Date(l.net) > Date.now();
    return `<li class="lan-card">
      <div class="lan-top"><span class="status status-${st[1]}">${esc(l.status_label || st[0])}</span>${future && l.net_precision !== 'mês' && l.net_precision !== 'dia' ? `<span class="lan-cd" data-net="${esc(l.net)}">T− ${cd(l.net)}</span>` : ''}</div>
      <h3>${esc(l.mission || l.name)}</h3>
      <p class="lan-when"><time datetime="${esc(l.net)}">${when(l)}</time>${l.window_start && l.window_end && l.window_start !== l.window_end ? ` <span class="muted">· janela até ${new Date(l.window_end).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: TZ })}</span>` : ''}</p>
      <dl class="lan-dl"><div><dt>Foguetão</dt><dd>${esc(l.rocket || '—')}</dd></div><div><dt>Operador</dt><dd>${esc(l.provider || '—')}</dd></div><div><dt>Órbita</dt><dd>${esc(l.orbit || '—')}</dd></div><div><dt>Local</dt><dd>${esc(l.pad_location || '—')}</dd></div></dl>
      ${l.mission_description ? `<details><summary>Descrição da missão (original, em inglês)</summary><p lang="en">${esc(l.mission_description)}</p></details>` : ''}
      ${l.weather_concerns ? `<p class="muted">Meteorologia: ${esc(l.weather_concerns)}${l.probability != null ? ` · ${l.probability} % de condições favoráveis` : ''}</p>` : l.probability != null ? `<p class="muted">${l.probability} % de condições meteorológicas favoráveis</p>` : ''}
      <p class="lan-links">${l.webcast ? `<a href="${esc(l.webcast)}" target="_blank" rel="noopener">${l.webcast_live ? '● Transmissão em direto' : 'Transmissão oficial'}</a>` : '<span class="muted">Sem transmissão anunciada</span>'}${l.info ? ` · <a href="${esc(l.info)}" target="_blank" rel="noopener">Página da missão</a>` : ''}</p>
    </li>`;
  }
  function render() {
    const all = D.launches || [];
    const provs = [...new Set(all.map((l) => l.provider).filter(Boolean))].sort();
    const now = Date.now();
    const list = all.filter((l) => (!f.prov || l.provider === f.prov) && (f.when === 'todos' || (f.when === 'proximos' ? new Date(l.net) >= now - 3600e3 : new Date(l.net) < now - 3600e3)));
    const up = list.filter((l) => new Date(l.net) >= now - 3600e3).sort((a, b) => new Date(a.net) - new Date(b.net));
    const past = list.filter((l) => new Date(l.net) < now - 3600e3).sort((a, b) => new Date(b.net) - new Date(a.net));
    const byProv = {}; all.filter((l) => new Date(l.net) >= now - 3600e3).forEach((l) => { byProv[l.provider] = (byProv[l.provider] || 0) + 1; });
    out.innerHTML = `<section class="block"><div class="exo-tools">
        <label>Operador <select id="lanProv"><option value="">Todos</option>${provs.map((p) => `<option ${f.prov === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
        <label>Mostrar <select id="lanWhen"><option value="todos">Próximos e recentes</option><option value="proximos" ${f.when === 'proximos' ? 'selected' : ''}>Só próximos</option><option value="recentes" ${f.when === 'recentes' ? 'selected' : ''}>Só recentes</option></select></label></div>
        <p class="muted" role="status">${up.length} próximos · ${past.length} recentes · por operador nos próximos: ${Object.entries(byProv).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${esc(p)} ${n}`).join(', ') || '—'}</p></section>
      ${up.length ? `<h2 class="sub-h">Próximos</h2><ul class="lan-grid">${up.map(card).join('')}</ul>` : ''}
      ${past.length ? `<h2 class="sub-h">Resultados recentes</h2><ul class="lan-grid">${past.map(card).join('')}</ul>` : ''}
      ${!up.length && !past.length ? '<p class="muted">Nenhum lançamento com estes filtros.</p>' : ''}
      <p class="muted">Atualizado ${D._meta?.fetched_at ? new Date(D._meta.fetched_at).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '—'}. Para receber um aviso antes de um lançamento, ativa os <a href="/#controlo">alertas no Centro de Controlo</a>.</p>`;
    out.querySelector('#lanProv').onchange = (e) => { f.prov = e.target.value; render(); };
    out.querySelector('#lanWhen').onchange = (e) => { f.when = e.target.value; render(); };
  }
  (window.cosmosFetch || fetch)('/data/launches.json', {}, 20000).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    D = d; if (!d.launches?.length) { out.innerHTML = '<p class="muted">Sem lançamentos nesta recolha.</p>'; return; }
    render(); setInterval(() => document.querySelectorAll('[data-net]').forEach((n) => { n.textContent = 'T− ' + cd(n.dataset.net); }), 30000);
  }).catch(() => { out.innerHTML = '<p class="status status-warn">Não foi possível carregar os lançamentos. Tenta mais tarde.</p>'; });
})();
