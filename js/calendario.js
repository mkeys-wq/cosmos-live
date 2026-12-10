/* COSMOS · Calendário celeste: vistas por categoria, mês, ano e lista; filtros; exportação .ics com lembretes. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = 'Europe/Lisbon';
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const KEY = 'cosmos.calendario';
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignora */ } } };
  const ymdLis = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const cats = () => (typeof CATEGORIES !== 'undefined' ? CATEGORIES : []);

  const st = Object.assign({ view: 'categorias', cats: null, period: '12m', pt: false, alarm: '60', month: null, year: null }, store.get());
  function save() { const { view, cats: c, period, pt, alarm } = st; store.set({ view, cats: c, period, pt, alarm }); }

  function allEvents() {
    const out = [];
    cats().forEach((c) => c.events.forEach((ev, i) => out.push({ ...ev, cat: c, idx: i, t: new Date(ev.date) })));
    return out.sort((a, b) => a.t - b.t);
  }
  function filtered(range) {
    const sel = st.cats ? new Set(st.cats) : null;
    return allEvents().filter((e) => (!sel || sel.has(e.cat.key)) && (!st.pt || e.visibleFromPT !== false) && (!range || (e.t >= range[0] && e.t < range[1])));
  }
  function periodRange() {
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const add = { '30d': 30, '3m': 92, '12m': 366, tudo: 3650 }[st.period] || 366;
    return [now, new Date(now.getTime() + add * 864e5)];
  }
  const chip = (e) => `<a class="cal-chip" href="#calendario/${e.cat.key}/${e.idx}" style="--c:${esc(e.cat.color)}" title="${esc(e.title)} · ${esc(e.t.toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }))}">${esc(e.title)}</a>`;

  function renderMonth() {
    const now = new Date();
    if (st.month == null) { const [y, m] = ymdLis(now).split('-').map(Number); st.year = y; st.month = m - 1; }
    const y = st.year, m = st.month;
    const first = new Date(Date.UTC(y, m, 1, 12)), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7;
    const evs = filtered([new Date(Date.UTC(y, m, 1) - 864e5), new Date(Date.UTC(y, m + 1, 1) + 864e5)]);
    const byDay = {}; evs.forEach((e) => { const k = ymdLis(e.t); (byDay[k] = byDay[k] || []).push(e); });
    const today = ymdLis(now);
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<div class="cal-cell cal-empty" aria-hidden="true"></div>';
    for (let d = 1; d <= days; d++) {
      const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const list = byDay[k] || [];
      cells += `<div class="cal-cell${k === today ? ' cal-today' : ''}${list.length ? ' cal-has' : ''}"><span class="cal-dnum" aria-hidden="true">${d}</span><span class="sr-only">${d} de ${MESES[m]}${k === today ? ' (hoje)' : ''}${list.length ? ':' : ', sem acontecimentos'}</span>${list.map(chip).join('')}</div>`;
    }
    const n = evs.filter((e) => ymdLis(e.t).slice(0, 7) === `${y}-${String(m + 1).padStart(2, '0')}`).length;
    return `<div class="cal-mhead"><button type="button" class="sky-city" data-mnav="-1" aria-label="Mês anterior">←</button><h2 class="cal-mtitle" aria-live="polite">${cap(MESES[m])} de ${y} <span class="muted">· ${n} acontecimento${n === 1 ? '' : 's'}</span></h2><button type="button" class="sky-city" data-mnav="1" aria-label="Mês seguinte">→</button><button type="button" class="sky-city" data-mnav="0">Hoje</button></div>
      <div class="cal-grid"><div class="cal-row" aria-hidden="true">${DIAS.map((d) => `<div class="cal-dow">${d}</div>`).join('')}</div><div class="cal-days">${cells}</div></div>`;
  }
  function renderYear() {
    const now = new Date();
    if (st.year == null) st.year = +ymdLis(now).slice(0, 4);
    const y = st.year;
    const evs = filtered([new Date(Date.UTC(y, 0, 1)), new Date(Date.UTC(y + 1, 0, 1))]);
    const has = allEvents().length ? [allEvents()[0].t.getUTCFullYear(), allEvents().at(-1).t.getUTCFullYear()] : [y, y];
    return `<div class="cal-mhead"><button type="button" class="sky-city" data-ynav="-1" aria-label="Ano anterior" ${y <= has[0] ? 'disabled' : ''}>←</button><h2 class="cal-mtitle" aria-live="polite">${y} <span class="muted">· ${evs.length} acontecimentos</span></h2><button type="button" class="sky-city" data-ynav="1" aria-label="Ano seguinte" ${y >= has[1] ? 'disabled' : ''}>→</button></div>
      <div class="cal-year">${MESES.map((mn, m) => { const list = evs.filter((e) => +ymdLis(e.t).slice(5, 7) === m + 1); return `<section class="cal-ymonth"><h3><button type="button" class="cal-goto" data-goto="${m}">${cap(mn)}</button> <span class="muted">${list.length}</span></h3><ul>${list.map((e) => `<li><span class="cal-dot" style="--c:${esc(e.cat.color)}" aria-hidden="true"></span><time>${+ymdLis(e.t).slice(8)}</time> <a href="#calendario/${e.cat.key}/${e.idx}">${esc(e.title)}</a></li>`).join('') || '<li class="muted">—</li>'}</ul></section>`; }).join('')}</div>`;
  }
  function renderList() {
    const evs = filtered(periodRange());
    if (!evs.length) return '<div class="home-empty">Nenhum acontecimento com estes filtros.</div>';
    let html = '', cur = '';
    evs.forEach((e) => {
      const mk = ymdLis(e.t).slice(0, 7);
      if (mk !== cur) { if (cur) html += '</ul>'; cur = mk; html += `<h3 class="cal-lmonth">${cap(MESES[+mk.slice(5) - 1])} de ${mk.slice(0, 4)}</h3><ul class="cal-list">`; }
      html += `<li><time datetime="${esc(e.date)}">${esc(e.t.toLocaleString('pt-PT', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ }))}</time><span class="cal-dot" style="--c:${esc(e.cat.color)}" aria-hidden="true"></span><span><a href="#calendario/${e.cat.key}/${e.idx}">${esc(e.title)}</a><span class="muted"> · ${esc(e.cat.name)}${e.short ? ' · ' + esc(e.short) : ''}</span></span></li>`;
    });
    return html + '</ul>';
  }

  // ---------- .ics com lembrete ----------
  function icsFor(evs) {
    const pad = (n) => String(n).padStart(2, '0');
    const f = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
    const tx = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const fold = (l) => l.length <= 74 ? l : l.match(/.{1,74}/g).join('\r\n ');
    const alarm = st.alarm === '0' ? [] : ['BEGIN:VALARM', `TRIGGER:-PT${st.alarm === '1440' ? '24H' : st.alarm === '15' ? '15M' : '1H'}`, 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete COSMOS', 'END:VALARM'];
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//COSMOS//Calendario celeste//PT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:COSMOS · Calendário celeste'];
    evs.forEach((e) => {
      const slug = `${e.date.slice(0, 10)}-${e.title}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80);
      lines.push('BEGIN:VEVENT', `UID:${slug}@cosmos`, `DTSTAMP:${f(e.t)}`, `DTSTART:${f(e.t)}`, `DTEND:${f(new Date(e.t.getTime() + 3600e3))}`, fold(`SUMMARY:${tx(e.title)}`), fold(`DESCRIPTION:${tx((e.short ? e.short + '. ' : '') + (e.description || ''))}`), `CATEGORIES:${tx(e.cat.name)}`, ...alarm, 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
  function exportIcs() {
    const evs = st.view === 'mes' ? filtered([new Date(Date.UTC(st.year, st.month, 1)), new Date(Date.UTC(st.year, st.month + 1, 1))])
      : st.view === 'ano' ? filtered([new Date(Date.UTC(st.year, 0, 1)), new Date(Date.UTC(st.year + 1, 0, 1))]) : filtered(periodRange());
    const fut = evs.filter((e) => e.t > new Date());
    if (!fut.length) { $('calExpMsg').textContent = 'Não há acontecimentos futuros com estes filtros.'; return; }
    const blob = new Blob([icsFor(fut)], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `cosmos-calendario-${fut.length}-eventos.ics`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    $('calExpMsg').textContent = `${fut.length} acontecimento${fut.length === 1 ? '' : 's'} exportado${fut.length === 1 ? '' : 's'}${st.alarm !== '0' ? ', com lembrete' : ''}. Abre o ficheiro para os juntar ao teu calendário.`;
  }

  // ---------- interface ----------
  function ui() {
    if ($('calViews') || !$('catBento') || !cats().length) return;
    const box = document.createElement('div'); box.className = 'container cal-tools'; box.id = 'calViews';
    box.innerHTML = `
      <div class="cal-tabs" role="tablist" aria-label="Vista do calendário">
        ${[['categorias', 'Categorias'], ['mes', 'Mês'], ['ano', 'Ano'], ['lista', 'Lista']].map(([k, n]) => `<button type="button" role="tab" id="calTab-${k}" aria-controls="calOut" aria-selected="${st.view === k}" data-view="${k}">${n}</button>`).join('')}
      </div>
      <details class="cal-filters" ${st.cats || st.pt ? 'open' : ''}><summary>Filtros e lembretes</summary>
        <fieldset><legend>Categorias</legend><div class="cal-catf">${cats().map((c) => `<label style="--c:${esc(c.color)}"><input type="checkbox" value="${esc(c.key)}" ${!st.cats || st.cats.includes(c.key) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}</div></fieldset>
        <div class="cal-frow">
          <label class="pn-date">Período (vista lista) <select id="calPeriod">${[['30d', 'Próximos 30 dias'], ['3m', 'Próximos 3 meses'], ['12m', 'Próximos 12 meses'], ['tudo', 'Tudo']].map(([k, n]) => `<option value="${k}" ${st.period === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="cal-check"><input type="checkbox" id="calPT" ${st.pt ? 'checked' : ''}> Só o que se vê de Portugal</label>
          <label class="pn-date">Lembrete <select id="calAlarm">${[['0', 'Sem lembrete'], ['15', '15 minutos antes'], ['60', '1 hora antes'], ['1440', '1 dia antes']].map(([k, n]) => `<option value="${k}" ${st.alarm === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <button type="button" class="sky-city" id="calExport">Exportar para o calendário (.ics)</button>
        </div>
        <p class="muted" id="calExpMsg" role="status"></p>
      </details>
      <div id="calOut" role="tabpanel" aria-labelledby="calTab-${st.view}"></div>`;
    $('catBento').parentNode.insertBefore(box, $('catBento'));
    box.addEventListener('click', (e) => {
      const t = e.target.closest('[data-view]'); if (t) { st.view = t.dataset.view; save(); draw(); return; }
      const mn = e.target.closest('[data-mnav]'); if (mn) { const d = +mn.dataset.mnav; if (d === 0) { st.month = null; } else { st.month += d; if (st.month < 0) { st.month = 11; st.year--; } if (st.month > 11) { st.month = 0; st.year++; } } draw(); return; }
      const yn = e.target.closest('[data-ynav]'); if (yn) { st.year += +yn.dataset.ynav; draw(); return; }
      const g = e.target.closest('[data-goto]'); if (g) { st.month = +g.dataset.goto; st.view = 'mes'; save(); draw(); }
    });
    box.querySelector('.cal-tabs').addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const tabs = [...box.querySelectorAll('[role=tab]')]; const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]; n.focus(); n.click();
    });
    box.querySelectorAll('.cal-catf input').forEach((i) => i.addEventListener('change', () => {
      const sel = [...box.querySelectorAll('.cal-catf input:checked')].map((x) => x.value);
      st.cats = sel.length === cats().length ? null : sel; save(); draw();
    }));
    $('calPeriod').addEventListener('change', (e) => { st.period = e.target.value; save(); draw(); });
    $('calPT').addEventListener('change', (e) => { st.pt = e.target.checked; save(); draw(); });
    $('calAlarm').addEventListener('change', (e) => { st.alarm = e.target.value; save(); });
    $('calExport').addEventListener('click', exportIcs);
    draw();
  }
  function draw() {
    const out = $('calOut'); if (!out) return;
    document.querySelectorAll('#calViews [role=tab]').forEach((b) => { const on = b.dataset.view === st.view; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    out.setAttribute('aria-labelledby', 'calTab-' + st.view);
    const bento = $('catBento');
    if (st.view === 'categorias') { out.innerHTML = ''; bento.hidden = false; return; }
    bento.hidden = true;
    out.innerHTML = st.view === 'mes' ? renderMonth() : st.view === 'ano' ? renderYear() : renderList();
  }
  window.addEventListener('cosmos:data', () => setTimeout(ui, 0));
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'calendario') setTimeout(ui, 0); });
  window.__COSMOS_CAL = { state: st, icsFor, filtered };
})();
