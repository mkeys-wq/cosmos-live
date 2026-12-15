/* COSMOS · Imagem real de um objeto do céu profundo, procurada na NASA Image and Video Library (images.nasa.gov,
   API pública sem chave). Só se aceita uma imagem cujo título ou descrição nomeie o objeto; mostra-se sempre o
   título original, o centro da NASA e a ligação para a página da imagem (onde estão os créditos completos).
   Se nada corresponder, diz-se que não há imagem — nunca se mostra uma imagem genérica. */
(function () {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cache = new Map();
  const norm = (s) => String(s || '').toLowerCase();

  function matcher(id, names) {
    const tests = [];
    const m = /^M\s?(\d+)$/i.exec(id || '');
    if (m) tests.push(new RegExp(`\\b(m|messier)\\s?-?${m[1]}\\b`, 'i'));
    const n = /^(NGC|IC)\s?(\d+)$/i.exec(id || '');
    if (n) tests.push(new RegExp(`\\b${n[1]}\\s?${n[2]}\\b`, 'i'));
    for (const x of names) if (x && x.length >= 4 && !/^messier/i.test(x)) tests.push(new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'i'));
    return (text) => tests.some((re) => re.test(text));
  }

  async function find(queries, id) {
    const key = id + '|' + queries.join('|');
    if (cache.has(key)) return cache.get(key);
    const ok = matcher(id, queries);
    const p = (async () => {
      for (const q of queries) {
        const url = 'https://images-api.nasa.gov/search?' + new URLSearchParams({ q, media_type: 'image' });
        const r = await (window.cosmosFetch ? window.cosmosFetch(url, {}, 8000) : fetch(url));
        if (!r.ok) continue;
        const items = (await r.json())?.collection?.items || [];
        const hit = items.find((it) => { const d = it.data?.[0] || {}; return it.links?.[0]?.href && !/history of/i.test(d.title) && ok(`${d.title} ${(d.description || '').slice(0, 600)}`); });
        if (hit) { const d = hit.data[0]; return { src: hit.links[0].href, title: d.title, center: d.center, date: (d.date_created || '').slice(0, 10), id: d.nasa_id, credit: d.secondary_creator || d.photographer || '' }; }
      }
      return null;
    })().catch(() => null);
    cache.set(key, p);
    return p;
  }

  // el: contentor; names: nomes a procurar (inglês de preferência); id: "M42", "NGC 253"...
  window.CosmosNasaImage = async function (el, names, id) {
    if (!el) return;
    const queries = [...new Set(names.filter(Boolean))];
    const img = await find(queries, id);
    if (!el.isConnected) return;
    if (!img) { el.innerHTML = '<p class="muted op-noimg">Sem imagem correspondente na biblioteca de imagens da NASA.</p>'; return; }
    el.innerHTML = `<a href="https://images.nasa.gov/details/${encodeURIComponent(img.id)}" target="_blank" rel="noopener" class="op-imglink">
        <img src="${esc(img.src)}" alt="${esc(img.title)}" loading="lazy" decoding="async" onerror="this.closest('.op-img').innerHTML='<p class=&quot;muted op-noimg&quot;>Imagem indisponível de momento.</p>'"></a>
      <p class="op-cap">${esc(img.title)} · NASA${img.center ? ' ' + esc(img.center) : ''}${img.credit ? ' · ' + esc(img.credit) : ''}${img.date ? ' · ' + esc(img.date) : ''}. <a href="https://images.nasa.gov/details/${encodeURIComponent(img.id)}" target="_blank" rel="noopener">Créditos e original →</a></p>`;
  };
})();
