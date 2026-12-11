/* COSMOS · compatibilidade com browsers mais antigos (Safari < 16, Chrome < 103, Firefox < 100).
   Carregado antes de todos os outros scripts. Só acrescenta o que falta; não altera o que já existe. */
(function () {
  'use strict';
  function at(n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return n < 0 || n >= this.length ? undefined : this[n]; }
  [Array, String].forEach(function (C) { if (!C.prototype.at) Object.defineProperty(C.prototype, 'at', { value: at, writable: true, configurable: true }); });
  if (typeof AbortSignal !== 'undefined' && !AbortSignal.timeout) {
    AbortSignal.timeout = function (ms) { var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return c.signal; };
  }
  if (typeof HTMLFormElement !== 'undefined' && !HTMLFormElement.prototype.requestSubmit) {
    HTMLFormElement.prototype.requestSubmit = function () { var e = new Event('submit', { cancelable: true, bubbles: true }); if (this.dispatchEvent(e)) this.submit(); };
  }
  // fetch com limite de tempo, para nenhum pedido ficar pendurado para sempre
  window.cosmosFetch = function (url, opts, ms) {
    opts = opts || {}; var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 15000);
    return fetch(url, Object.assign({}, opts, { signal: c.signal })).finally(function () { clearTimeout(t); });
  };
})();
