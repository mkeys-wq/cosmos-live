/* COSMOS · Comunidade — registos de observação (Fase 4).
   Os registos vão para a API do COSMOS (cosmos-api: /api/observations). Publicação com consentimento explícito,
   sem email, sem ligações, com local aproximado; qualquer pessoa pode denunciar um registo (duas denúncias escondem-no
   até ser revisto) e o autor pode apagá-lo com o código guardado neste browser.
   Cada cartão tem uma imagem de referência quando o objeto é do catálogo Messier ou um planeta: é uma imagem da NASA,
   identificada como tal — não é a fotografia de quem observou (o envio de fotografias precisa de armazenamento, ainda por decidir). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EQ = { olho_nu: 'Olho nu', binoculos: 'Binóculos', telescopio: 'Telescópio', camara: 'Câmara' };
  const OWN = 'cosmos-obs-own'; // { id: código } — só neste browser
  const own = { get() { try { return JSON.parse(localStorage.getItem(OWN) || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem(OWN, JSON.stringify(v)); } catch { /* sem armazenamento */ } } };
  const ERR = {
    consent_required: 'É preciso aceitar a publicação.', object_required: 'Indica o que observaste.', place_required: 'Indica o local aproximado (cidade ou região).',
    description_too_short: 'Escreve pelo menos uma frase (10 caracteres).', invalid_equipment: 'Escolhe o equipamento.', invalid_date: 'A data não pode ser no futuro.',
    no_links_or_emails: 'Sem ligações nem endereços de email no texto, por favor.', too_many_observations: 'Já publicaste vários registos: tenta de novo daqui a 10 minutos.', rejected: 'Não foi possível publicar.',
  };
  const base = () => (typeof API_BASE !== 'undefined' ? API_BASE : 'https://cosmos-api-s0te.onrender.com');
  let LIST = [], FILTER = '';
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' });

  function card(o) {
    const mine = own.get()[o.id];
    const m = /\b(M|Messier)\s?(\d{1,3})\b/i.exec(o.object);
    const planet = /\b(lua|mercúrio|vénus|marte|júpiter|saturno|úrano|neptuno)\b/i.exec(o.object);
    const ref = m ? `M${m[2]}` : planet ? planet[1] : '';
    return `<li class="obs-card" data-id="${o.id}">
      ${ref ? `<div class="op-img obs-img" data-ref="${esc(ref)}"><span class="muted">imagem de referência…</span></div>` : `<div class="obs-noimg" aria-hidden="true">${esc(o.object.slice(0, 1).toUpperCase())}</div>`}
      <div class="obs-body"><span class="obs-eq">${esc(EQ[o.equipment] || '')}</span>
        <h3>${esc(o.object)}</h3>
        <p class="obs-meta">${new Date(String(o.observed_on).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })} · ${esc(o.place)}${o.name ? ` · ${esc(o.name)}` : ''}</p>
        <p>${esc(o.description)}</p>
        <div class="obs-act">${mine ? `<button type="button" class="linkish" data-del="${o.id}">Apagar o meu registo</button>` : `<button type="button" class="linkish obs-flag" data-flag="${o.id}">Denunciar</button>`}</div></div></li>`;
  }
  function render() {
    const box = $('obsList'); if (!box) return;
    const list = LIST.filter((o) => !FILTER || o.equipment === FILTER);
    $('obsCount').textContent = LIST.length ? `${list.length} de ${LIST.length} registos` : '';
    box.innerHTML = list.length ? list.map(card).join('') : `<li class="home-empty">${LIST.length ? 'Nenhum registo com este equipamento.' : 'Ainda não há registos de observação. Sê o primeiro a partilhar o que viste.'}</li>`;
    box.querySelectorAll('.obs-img').forEach((el) => {
      const r = el.dataset.ref, mm = /^M(\d+)$/.exec(r);
      const names = mm ? [`Messier ${mm[1]}`] : [{ lua: 'Moon', mercúrio: 'Mercury', vénus: 'Venus', marte: 'Mars', júpiter: 'Jupiter', saturno: 'Saturn', úrano: 'Uranus', neptuno: 'Neptune' }[r.toLowerCase()]];
      if (window.CosmosNasaImage) window.CosmosNasaImage(el, names, mm ? r : names[0]).then(() => { const c = el.querySelector('.op-cap'); if (c) c.insertAdjacentHTML('afterbegin', '<strong>Imagem de referência (NASA), não é a fotografia de quem observou.</strong> '); else el.outerHTML = `<div class="obs-noimg" aria-hidden="true">${esc(r.slice(0, 1).toUpperCase())}</div>`; });
      else el.remove();
    });
  }
  async function load() {
    const box = $('obsList'); if (!box) return;
    box.innerHTML = '<li class="home-empty">A carregar os registos…</li>';
    const slow = setTimeout(() => { if (!LIST.length && box.querySelector('.home-empty')) box.innerHTML = '<li class="home-empty">O servidor da comunidade está a arrancar (no plano gratuito pode demorar até um minuto)…</li>'; }, 6000);
    try {
      const r = await (window.cosmosFetch ? window.cosmosFetch(`${base()}/api/observations`, {}, 60000) : fetch(`${base()}/api/observations`));
      clearTimeout(slow);
      if (r.status === 404) { box.innerHTML = '<li class="home-empty">Os registos de observação ainda não estão ativos no servidor.</li>'; $('obsForm')?.setAttribute('data-off', '1'); return; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      LIST = (await r.json()).observations || []; render();
    } catch {
      clearTimeout(slow);
      box.innerHTML = '<li class="home-empty">Não foi possível carregar os registos (o servidor pode estar a arrancar). <button type="button" class="sky-city" id="obsRetry">Tentar de novo</button></li>';
      $('obsRetry')?.addEventListener('click', load);
    }
  }
  async function submit(e) {
    e.preventDefault();
    const f = e.target, msg = $('obsMsg'), btn = f.querySelector('button[type=submit]');
    if (f.dataset.off) { msg.textContent = 'Os registos ainda não estão ativos no servidor.'; return; }
    const body = { object: f.obsObject.value, observed_on: f.obsDate.value, place: f.obsPlace.value, equipment: f.obsEquip.value, description: f.obsText.value, name: f.obsName.value, consent: f.obsConsent.checked, website: f.website.value };
    btn.disabled = true; msg.textContent = 'A publicar… (o servidor pode demorar até um minuto a acordar)';
    try {
      const r = await (window.cosmosFetch || fetch)(`${base()}/api/observations`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 60000);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { msg.textContent = ERR[j.error] || 'Não foi possível publicar. Tenta de novo.'; return; }
      const o = own.get(); o[j.observation.id] = j.edit_code; own.set(o);
      LIST.unshift(j.observation); render(); f.reset(); f.obsDate.value = today();
      msg.textContent = 'Publicado. Podes apagá-lo a partir deste browser.';
    } catch { msg.textContent = 'Sem resposta do servidor. Tenta de novo daqui a pouco.'; } finally { btn.disabled = false; }
  }
  async function act(e) {
    const del = e.target.closest('[data-del]'), fl = e.target.closest('[data-flag]');
    if (del) {
      const id = del.dataset.del, code = own.get()[id]; if (!code) return;
      del.disabled = true;
      const r = await (window.cosmosFetch || fetch)(`${base()}/api/observations/${id}/own`, { method: 'DELETE', headers: { 'X-Edit-Code': code } }, 60000).catch(() => null);
      if (r && (r.ok || r.status === 404)) { const o = own.get(); delete o[id]; own.set(o); LIST = LIST.filter((x) => String(x.id) !== id); render(); } else del.disabled = false;
    }
    if (fl) {
      const li = fl.closest('.obs-act');
      li.innerHTML = `<label class="obs-reason">Motivo <select>${[['dados_pessoais', 'Dados pessoais'], ['ofensivo', 'Ofensivo'], ['spam', 'Publicidade'], ['falso', 'Informação falsa'], ['outro', 'Outro']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label> <button type="button" class="sky-city" data-send="${fl.dataset.flag}">Enviar denúncia</button>`;
    }
    const send = e.target.closest('[data-send]');
    if (send) {
      const li = send.closest('.obs-act'), reason = li.querySelector('select').value;
      send.disabled = true;
      const r = await (window.cosmosFetch || fetch)(`${base()}/api/observations/${send.dataset.send}/flag`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) }, 60000).catch(() => null);
      li.innerHTML = r && r.ok ? '<span class="muted">Obrigado: a denúncia foi registada e vai ser revista.</span>' : '<span class="muted">Não foi possível enviar. Tenta mais tarde.</span>';
    }
  }
  function init() {
    const f = $('obsForm'); if (!f || f.dataset.on) return; f.dataset.on = '1';
    f.obsDate.max = today(); f.obsDate.value = today();
    f.addEventListener('submit', submit);
    $('obsList').addEventListener('click', act);
    $('obsFilter').addEventListener('change', (e) => { FILTER = e.target.value; render(); });
    load();
  }
  window.addEventListener('cosmos:route', (e) => { if (e.detail === 'comunidade') init(); });
  const start = () => { if (location.hash.slice(1).split('/')[0] === 'comunidade') init(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
