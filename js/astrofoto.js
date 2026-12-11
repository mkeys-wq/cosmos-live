/* COSMOS · Calculadoras de astrofotografia (regra NPF, regra dos 500, campo de visão e escala de imagem). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const nf = (n, d = 0) => Number(n).toLocaleString('pt-PT', { maximumFractionDigits: d, minimumFractionDigits: d });
  const deg = (r) => r * 180 / Math.PI;
  function exp() {
    const f = +$('afF').value, N = +$('afN').value, [dim, crop] = $('afS').value.split('|'), w = +dim.split('x')[0], px = +$('afPx').value;
    if (!(f > 0 && N > 0 && px > 0)) { $('afOut').textContent = 'Preenche todos os campos com valores positivos.'; return; }
    const p = w / px * 1000, npf = (35 * N + 30 * p) / f, r500 = 500 / (f * +crop);
    $('afOut').innerHTML = `Píxel de <strong>${nf(p, 2)} µm</strong>. Exposição máxima pela regra NPF: <strong>${nf(npf, 1)} s</strong>. Pela regra dos 500: ${nf(r500, 1)} s ${r500 > npf * 1.3 ? '(otimista: já mostra traços quando ampliada)' : ''}. Com uma montagem de seguimento podes expor muito mais tempo.`;
  }
  function fov() {
    const f = +$('fvF').value, [w, h] = $('fvS').value.split('x').map(Number), p = +$('fvP').value;
    if (!(f > 0 && p > 0)) { $('fvOut').textContent = 'Preenche todos os campos com valores positivos.'; return; }
    const W = deg(2 * Math.atan(w / 2 / f)), H = deg(2 * Math.atan(h / 2 / f)), sc = 206.265 * p / f;
    const fits = [['Lua cheia', 0.52], ['Plêiades', 1.8], ['Nebulosa de Orion', 1.1], ['Galáxia de Andrómeda', 3.2], ['Cintura de Orion', 2.7], ['Nebulosa do Anel', 0.025]];
    const fmt = (a) => a >= 1 ? `${nf(a, 2)}°` : `${nf(a * 60, 1)}′`;
    $('fvOut').innerHTML = `Campo de <strong>${fmt(W)} × ${fmt(H)}</strong>; escala de <strong>${nf(sc, 2)}″ por píxel</strong>. ${fits.map(([n, s]) => `${n} (${fmt(s)}): ${s > Math.min(W, H) ? 'não cabe' : s > Math.min(W, H) / 4 ? 'enquadra bem' : 'fica pequena'}`).join(' · ')}.${sc < 0.7 ? ' Abaixo de cerca de 0,7″/píxel a turbulência do ar costuma limitar o detalhe.' : ''}`;
  }
  ['afF', 'afN', 'afS', 'afPx'].forEach((id) => $(id)?.addEventListener('input', exp));
  ['fvF', 'fvS', 'fvP'].forEach((id) => $(id)?.addEventListener('input', fov));
  if ($('afOut')) exp(); if ($('fvOut')) fov();
})();
