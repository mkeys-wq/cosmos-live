/* COSMOS · vigia de carregamento: rede de segurança contra blocos que ficam em "A carregar…" para sempre.
   Se, passado o tempo-limite, um bloco visível ainda só diz "A carregar/A preparar/A calcular", troca o texto por
   uma mensagem de erro honesta com um botão para tentar de novo. Não inventa dados. */
(function () {
  'use strict';
  var RX = /^(A carregar|A preparar|A calcular|A obter)/i, LIMIT = 25000;
  var seen = new WeakMap();
  function check() {
    var now = Date.now();
    document.querySelectorAll('main *, #main *, .page *').forEach(function (el) {
      if (el.children.length || !el.offsetParent) return;
      var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!RX.test(t) || t.length > 80) { seen.delete(el); return; }
      var first = seen.get(el);
      if (!first) { seen.set(el, now); return; }
      if (now - first < LIMIT) return;
      el.innerHTML = 'Não foi possível carregar este conteúdo (a ligação ou o serviço de origem não respondeu). <button type="button" class="vigia-retry">Tentar de novo</button>';
      el.classList.add('vigia-falha');
      try { console.warn('[COSMOS vigia] bloco sem resposta:', (el.closest('[id]') || {}).id || el.className); } catch (e) { /* ignora */ }
    });
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.vigia-retry')) location.reload(); });
  setInterval(check, 5000);
  window.addEventListener('cosmos:route', function () { seen = new WeakMap(); });
})();
