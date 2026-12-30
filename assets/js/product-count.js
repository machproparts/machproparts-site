/* MachPro Parts — live product total for catalogue counters */
(function () {
  'use strict';

  function render(total) {
    var n = Number(total);
    if (!isFinite(n) || n <= 0) return;
    var els = document.querySelectorAll('[data-product-count]');
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = String(Math.round(n));
    }
  }

  if (Array.isArray(window.MACHPRO_PRODUCTS)) {
    render(window.MACHPRO_PRODUCTS.length);
    return;
  }

  if (typeof window.fetch !== 'function') return;

  window.fetch('data/products.json', { cache: 'no-cache' })
    .then(function (response) { return response.ok ? response.json() : null; })
    .then(function (data) { if (Array.isArray(data)) render(data.length); })
    .catch(function () {});
})();
