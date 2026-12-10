/* COSMOS · Alertas no browser (opcionais, com consentimento explícito).
   Funcionam enquanto o COSMOS estiver aberto num separador: não há servidor de notificações nem recolha de dados.
   Para lembretes com o site fechado, o calendário exporta .ics com alarme. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'cosmos.alertas';
  const DEF = { on: false, iss: true, issMin: 10, launches: true, launchMin: 30, kp: true, kpMin: 6, events: true, eventMin: 60, cats: ['eclipses', 'meteoros', 'planetas'] };
  const get = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return { ...DEF }; } };
  const put = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignora */ } };
  const sent = () => { try { return JSON.parse(localStorage.getItem(KEY + '.enviados') || '{}'); } catch { return {}; } };
  const mark = (id) => { const s = sent(); s[id] = Date.now(); for (const k in s) if (Date.now() - s[k] > 7 * 864e5) delete s[k]; try { localStorage.setItem(KEY + '.enviados', JSON.stringify(s)); } catch { /* ignora */ } };
  const supported = 'Notification' in window;
  const timers = [];
  const loc = () => { let l = null; try { l = JSON.parse(localStorage.getItem('cosmos-planetas-local') || 'null'); } catch { /* ignora */ } return l && Number.isFinite(l.lat) ? l : { name: 'Lisboa', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' }; };
  const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  const dir = (az) => DIRS[Math.round(((az % 360) + 360) % 360 / 22.5) % 16];
  const hm = (d, tz) => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'Europe/Lisbon' });

  function notify(id, title, body, url) {
    if (sent()[id] || !supported || Notification.permission !== 'granted') return;
    mark(id);
    try { const n = new Notification(title, { body, icon: '/favicon.svg', tag: id }); n.onclick = () => { window.focus(); if (url) location.href = url; n.close(); }; } catch { /* ignora */ }
    const log = $('alertLog'); if (log) log.insertAdjacentHTML('afterbegin', `<li><strong>${esc(title)}</strong> · ${esc(body)}</li>`);
  }
  function at(when, fn) { const ms = when - Date.now(); if (ms > 0 && ms < 24 * 3600e3) timers.push(setTimeout(fn, ms)); else if (ms <= 0 && ms > -5 * 60e3) fn(); }

  function schedule() {
    timers.splice(0).forEach(clearTimeout);
    const c = get(); if (!c.on || !supported || Notification.permission !== 'granted') return;
    const D = window.__COSMOS || {}, L = loc();
    if (c.iss && window.__COSMOS_PASSES) for (const p of window.__COSMOS_PASSES(L, 1)) at(p.start.getTime() - c.issMin * 60e3, () => notify(`iss-${p.start.getTime()}`, 'A ISS vai passar', `Às ${hm(p.start, L.tz)}, a partir de ${dir(p.azStart)}, até ${Math.round(p.max)}° de altura (${L.name}).`, '/#satelites'));
    if (c.launches) for (const l of (D.launches?.launches || []).slice(0, 10)) { const t = new Date(l.net).getTime(); if (l.status === 'Go') at(t - c.launchMin * 60e3, () => notify(`launch-${l.id || l.name}-${t}`, 'Lançamento em breve', `${l.name} daqui a ${c.launchMin} min.`, '/#controlo')); }
    if (c.events && typeof CATEGORIES !== 'undefined') for (const cat of CATEGORIES) if (c.cats.includes(cat.key)) cat.events.forEach((e, i) => at(new Date(e.date).getTime() - c.eventMin * 60e3, () => notify(`ev-${cat.key}-${e.date}`, e.title, `Daqui a ${c.eventMin >= 60 ? c.eventMin / 60 + ' h' : c.eventMin + ' min'}. ${e.short || ''}`, `/#calendario/${cat.key}/${i}`)));
    if (c.kp) { const kp = D.spaceWeather?.kp?.at(-1); if (kp && kp.kp >= c.kpMin && Date.now() - new Date(kp.time).getTime() < 6 * 3600e3) notify(`kp-${kp.time}`, `Tempestade geomagnética (Kp ${kp.kp})`, 'Pode haver auroras a latitudes mais baixas do que o habitual.', '/#controlo'); }
    const n = $('alertNext'); if (n) n.textContent = timers.length ? `${timers.length} alerta${timers.length > 1 ? 's' : ''} agendado${timers.length > 1 ? 's' : ''} para as próximas 24 horas.` : 'Nenhum alerta nas próximas 24 horas.';
  }

  function ui() {
    const box = $('alertas'); if (!box || box.dataset.ready) return; box.dataset.ready = '1';
    const c = get();
    if (!supported) { box.querySelector('.alert-body').innerHTML = '<p class="muted">Este browser não suporta notificações. Usa a exportação .ics do calendário para receber lembretes.</p>'; return; }
    const set = (k, v) => { const x = get(); x[k] = v; put(x); schedule(); };
    box.querySelectorAll('[data-a]').forEach((el) => {
      const k = el.dataset.a;
      if (el.type === 'checkbox') { el.checked = !!c[k]; el.addEventListener('change', () => set(k, el.checked)); }
      else { el.value = c[k]; el.addEventListener('change', () => set(k, +el.value)); }
    });
    box.querySelectorAll('[data-acat]').forEach((el) => { el.checked = c.cats.includes(el.value); el.addEventListener('change', () => set('cats', [...box.querySelectorAll('[data-acat]:checked')].map((x) => x.value))); });
    const btn = $('alertToggle'), st = $('alertState');
    const refresh = () => {
      const on = get().on && Notification.permission === 'granted';
      btn.textContent = on ? 'Desativar alertas' : 'Ativar alertas'; btn.setAttribute('aria-pressed', String(on));
      st.textContent = Notification.permission === 'denied' ? 'As notificações estão bloqueadas nas definições do browser para este site.' : on ? 'Alertas ativos neste browser.' : 'Alertas desativados.';
    };
    btn.addEventListener('click', async () => {
      const x = get();
      if (x.on) { x.on = false; put(x); schedule(); refresh(); return; }
      const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      x.on = p === 'granted'; put(x); refresh(); schedule();
      if (x.on) notify('teste-' + Date.now(), 'Alertas do COSMOS ativos', 'Vais receber avisos enquanto o COSMOS estiver aberto.');
    });
    refresh(); schedule();
  }
  window.addEventListener('cosmos:data', () => { ui(); schedule(); });
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'controlo') ui(); });
  window.addEventListener('cosmos:local', schedule);
  setInterval(schedule, 30 * 60e3);
})();
