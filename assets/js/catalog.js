/* MachPro Parts — catalogue search, filtering, sorting and pagination */
(function () {
  'use strict';

  var RAW = window.MACHPRO_PRODUCTS || [];
  var resultsEl = document.getElementById('results');
  if (!resultsEl) return;

  var PER_PAGE = 12;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function norm(value) { return String(value == null ? '' : value).toLowerCase().replace(/[^a-z0-9]/g, ''); }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  var ICON_ARROW = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var ICON_SEARCH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>';
  var ICON_EMPTY = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/><path d="M8.5 11h5"/></svg>';

  var DATA = RAW.map(function (p, index) {
    return {
      raw: p,
      index: index,
      oemNorm: norm(p.oem),
      haystack: norm([p.name, p.application, p.category, p.series.join(' '), p.oem].join(' '))
    };
  });

  var state = { q: '', apps: [], series: [], equips: [], cats: [], sort: 'relevance', page: 1 };

  var el = {
    search: document.getElementById('catalogSearch'),
    sort: document.getElementById('sortSelect'),
    count: document.getElementById('catalogCount'),
    pagination: document.getElementById('pagination'),
    active: document.getElementById('activeFilters'),
    groups: document.getElementById('filterGroups'),
    clear: document.getElementById('filterClear'),
    filters: document.getElementById('filters'),
    filtersToggle: document.getElementById('filtersToggle'),
    filtersCount: document.getElementById('filtersCount'),
    form: document.getElementById('catalogSearchForm'),
    pageTitle: document.getElementById('pageTitle'),
    pageLead: document.getElementById('pageLead')
  };

  var CATALOG_LEAD = el.pageLead ? el.pageLead.textContent : '';

  function updateHeroTitle() {
    if (!el.pageTitle || !el.pageLead) return;
    var cat = state.cats.length === 1 ? state.cats[0] : null;
    if (cat === 'Wiring Harness') {
      el.pageTitle.textContent = 'Wiring & Harnesses';
      el.pageLead.textContent = 'Engine and equipment wiring harnesses matched by the OEM number stamped on your part — Komatsu models, one page per part number.';
    } else {
      el.pageTitle.textContent = 'Product catalogue';
      el.pageLead.textContent = CATALOG_LEAD;
    }
  }

  /* ---------- URL state ---------- */

  function readURL() {
    var params = new URLSearchParams(window.location.search);
    state.q = params.get('q') || '';
    state.apps = params.getAll('application').filter(Boolean);
    state.series = params.getAll('series').filter(Boolean);
    state.equips = params.getAll('equipment').filter(Boolean);
    state.cats = params.getAll('category').filter(Boolean);
    var sort = params.get('sort') || 'relevance';
    state.sort = ['relevance', 'application-az', 'model-az'].indexOf(sort) !== -1 ? sort : 'relevance';
    state.page = 1;
  }

  function syncURL() {
    var params = new URLSearchParams();
    if (state.q.trim()) params.set('q', state.q.trim());
    state.apps.forEach(function (v) { params.append('application', v); });
    state.series.forEach(function (v) { params.append('series', v); });
    state.equips.forEach(function (v) { params.append('equipment', v); });
    state.cats.forEach(function (v) { params.append('category', v); });
    if (state.sort !== 'relevance') params.set('sort', state.sort);
    var query = params.toString();
    try {
      window.history.replaceState(null, '', window.location.pathname + (query ? '?' + query : ''));
    } catch (err) { /* file:// origins may block history updates — ignore */ }
  }

  /* ---------- Filter sidebar ---------- */

  function countBy(list, keyFn) {
    var map = {};
    list.forEach(function (item) {
      var keys = keyFn(item);
      keys.forEach(function (key) { map[key] = (map[key] || 0) + 1; });
    });
    return map;
  }

  function renderFilters() {
    var appCounts = countBy(DATA, function (d) { return [d.raw.application]; });
    var seriesCounts = countBy(DATA, function (d) { return d.raw.series; });
    var equipCounts = countBy(DATA, function (d) { return [d.raw.equipment || 'Other']; });
    var catCounts = countBy(DATA, function (d) { return [d.raw.category || 'Fuel Injector']; });
    var apps = Object.keys(appCounts).sort(function (a, b) { return appCounts[b] - appCounts[a] || a.localeCompare(b); });
    var seriesList = Object.keys(seriesCounts).sort(function (a, b) { return seriesCounts[b] - seriesCounts[a] || a.localeCompare(b); });
    var cats = Object.keys(catCounts).sort(function (a, b) { return catCounts[b] - catCounts[a] || a.localeCompare(b); });
    var equipOrder = ['Construction', 'Agriculture', 'Commercial vehicle'];
    var equipList = Object.keys(equipCounts).sort(function (a, b) {
      var ia = equipOrder.indexOf(a), ib = equipOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return equipCounts[b] - equipCounts[a] || a.localeCompare(b);
    });

    function options(entries, type, selected) {
      return entries.map(function (entry) {
        var value = entry[0];
        var count = entry[1];
        return '<label class="filter-opt">' +
          '<input type="checkbox" data-filter="' + type + '" value="' + esc(value) + '"' + (selected.indexOf(value) !== -1 ? ' checked' : '') + '>' +
          '<span>' + esc(value) + (type === 'series' ? ' series' : '') + '</span>' +
          '<span class="count">' + count + '</span>' +
        '</label>';
      }).join('');
    }

    el.groups.innerHTML = '' +
      '<div class="filter-group">' +
        '<h3>Equipment type</h3>' +
        '<div class="filter-list" data-group="equips">' + options(equipList.map(function (e) { return [e, equipCounts[e]]; }), 'equipment', state.equips) + '</div>' +
      '</div>' +
      '<div class="filter-group">' +
        '<h3>Application</h3>' +
        '<div class="filter-list" data-group="apps">' + options(apps.map(function (a) { return [a, appCounts[a]]; }), 'application', state.apps) + '</div>' +
      '</div>' +
      '<div class="filter-group">' +
        '<h3>Product type</h3>' +
        '<div class="filter-list" data-group="cats">' + options(cats.map(function (c) { return [c, catCounts[c]]; }), 'category', state.cats) + '</div>' +
      '</div>' +
      '<div class="filter-group">' +
        '<h3>OEM series</h3>' +
        '<div class="filter-list" data-group="series">' + options(seriesList.map(function (s) { return [s, seriesCounts[s]]; }), 'series', state.series) + '</div>' +
      '</div>';

    if (el.filtersCount) {
      var fc = state.apps.length + state.series.length + state.equips.length + state.cats.length;
      el.filtersCount.textContent = fc ? ' (' + fc + ')' : '';
    }
  }

  function syncCheckboxes() {
    el.groups.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
      var ftype = cb.getAttribute('data-filter');
      var list = ftype === 'application' ? state.apps : (ftype === 'equipment' ? state.equips : (ftype === 'category' ? state.cats : state.series));
      cb.checked = list.indexOf(cb.value) !== -1;
    });
  }

  /* ---------- Searching / sorting ---------- */

  function tokensOf(q) {
    return norm(q) ? String(q).trim().toLowerCase().split(/\s+/).map(norm).filter(Boolean) : [];
  }

  function scoreOf(d, qNorm) {
    if (!qNorm) return 0;
    if (d.oemNorm === qNorm) return 3;
    if (d.oemNorm.indexOf(qNorm) === 0) return 2;
    if (d.oemNorm.indexOf(qNorm) !== -1) return 1;
    return 0;
  }

  function getMatches() {
    var qNorm = norm(state.q);
    var tokens = tokensOf(state.q);
    var matched = DATA.filter(function (d) {
      if (state.equips.length && state.equips.indexOf(d.raw.equipment || 'Other') === -1) return false;
      if (state.apps.length && state.apps.indexOf(d.raw.application) === -1) return false;
      if (state.series.length && !d.raw.series.some(function (s) { return state.series.indexOf(s) !== -1; })) return false;
      if (state.cats.length && state.cats.indexOf(d.raw.category || 'Fuel Injector') === -1) return false;
      if (!tokens.length) return true;
      return tokens.every(function (token) { return d.haystack.indexOf(token) !== -1; });
    }).map(function (d) {
      return { d: d, score: scoreOf(d, qNorm) };
    });

    matched.sort(function (a, b) {
      switch (state.sort) {
        case 'application-az':
          return a.d.raw.application.localeCompare(b.d.raw.application) || a.d.raw.oem.localeCompare(b.d.raw.oem) || a.d.index - b.d.index;
        case 'model-az':
          return a.d.raw.oem.localeCompare(b.d.raw.oem) || a.d.index - b.d.index;
        default:
          return b.score - a.score || a.d.index - b.d.index;
      }
    });
    return matched;
  }

  /* ---------- Rendering ---------- */

  function highlightClass(oem, tokens) {
    var oemNorm = norm(oem);
    for (var i = 0; i < tokens.length; i++) {
      if (oemNorm.indexOf(tokens[i]) !== -1) return ' hit';
    }
    return '';
  }

  function badgeLabel(p) {
    var a = p.application;
    if (a && a !== 'Other' && a !== 'Denso') return 'Fits ' + a;
    return p.category || 'Fuel injector';
  }

  function cardHTML(match, tokens) {
    var d = match.d;
    var p = d.raw;
    var exact = match.score === 3;
    var badge = exact ? '<span class="card-oem-count exact">Exact OEM match</span>' : '';
    var mediaClass = p.photo ? ' media-photo' : '';
    var seriesText = p.series && p.series.length ? esc(p.series[0]) + ' series' : (p.category === 'Wiring Harness' ? 'Wiring harness' : (p.category === 'Sensor' ? 'Sensor' : 'Fuel injector'));
    return '' +
      '<a class="product-card" href="products/' + esc(p.id) + '.html">' +
        '<div class="card-media' + mediaClass + '">' +
          '<span class="card-badge">' + esc(badgeLabel(p)) + '</span>' +
          badge +
          '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + ' — OEM ' + esc(p.oem) + '" loading="lazy" width="' + (p.image_width || 260) + '" height="' + (p.image_height || 195) + '">' +
        '</div>' +
        '<div class="card-body">' +
          '<span class="card-cat">' + esc(p.category) + '</span>' +
          '<h3 class="card-title"><span class="card-model' + highlightClass(p.oem, tokens) + '">' + esc(p.oem) + '</span><span class="card-name">' + esc(p.name) + '</span></h3>' +
          '<div class="card-foot"><span>' + seriesText + '</span><span class="go">View details ' + ICON_ARROW + '</span></div>' +
        '</div>' +
      '</a>';
  }

  function emptyHTML() {
    var clearBtn = (state.q || state.apps.length || state.series.length || state.equips.length)
      ? '<button class="btn btn-dark" type="button" data-clear="all">Clear search &amp; filters</button>'
      : '';
    var contactHref = 'contact.html' + (state.q.trim() ? '?oem=' + encodeURIComponent(state.q.trim()) : '');
    return '' +
      '<div class="empty-state">' +
        '<span class="empty-icon">' + ICON_EMPTY + '</span>' +
        '<h3>No matching models</h3>' +
        '<p>We could not find a match for <strong>' + esc(state.q.trim() || 'the selected filters') + '</strong> in the ' + DATA.length + '-model catalogue. Try a shorter model number, or send this number to our team — if it is a similar or superseded part number, we will search the full range and match it for you.</p>' +
        '<div class="empty-actions">' +
          clearBtn +
          '<a class="btn btn-ghost" href="' + contactHref + '">Send this part number to our team</a>' +
        '</div>' +
      '</div>';
  }

  function renderActiveFilters() {
    var pills = [];
    state.equips.forEach(function (eq) {
      pills.push('<span class="filter-pill">Equipment: <b>' + esc(eq) + '</b><button type="button" data-remove-equip="' + esc(eq) + '" aria-label="Remove ' + esc(eq) + ' equipment filter">&times;</button></span>');
    });
    state.apps.forEach(function (app) {
      pills.push('<span class="filter-pill">Application: <b>' + esc(app) + '</b><button type="button" data-remove-app="' + esc(app) + '" aria-label="Remove ' + esc(app) + ' filter">&times;</button></span>');
    });
    state.series.forEach(function (series) {
      pills.push('<span class="filter-pill">OEM series: <b>' + esc(series) + '</b><button type="button" data-remove-series="' + esc(series) + '" aria-label="Remove ' + esc(series) + ' series filter">&times;</button></span>');
    });
    state.cats.forEach(function (cat) {
      pills.push('<span class="filter-pill">Product type: <b>' + esc(cat) + '</b><button type="button" data-remove-cat="' + esc(cat) + '" aria-label="Remove ' + esc(cat) + ' product type filter">&times;</button></span>');
    });
    el.active.innerHTML = pills.join('');
  }

  function renderPagination(totalPages) {
    if (totalPages <= 1) { el.pagination.innerHTML = ''; return; }
    var html = '<button class="page-btn" type="button" data-page="' + (state.page - 1) + '"' + (state.page === 1 ? ' disabled' : '') + ' aria-label="Previous page">Prev</button>';
    for (var i = 1; i <= totalPages; i++) {
      html += '<button class="page-btn' + (i === state.page ? ' active' : '') + '" type="button" data-page="' + i + '"' + (i === state.page ? ' aria-current="page"' : '') + '>' + i + '</button>';
    }
    html += '<button class="page-btn" type="button" data-page="' + (state.page + 1) + '"' + (state.page === totalPages ? ' disabled' : '') + ' aria-label="Next page">Next</button>';
    el.pagination.innerHTML = html;
  }

  function render() {
    updateHeroTitle();
    var matched = getMatches();
    var total = matched.length;
    var totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    var start = (state.page - 1) * PER_PAGE;
    var pageItems = matched.slice(start, start + PER_PAGE);
    var tokens = tokensOf(state.q);

    if (total === 0) {
      resultsEl.innerHTML = emptyHTML();
    } else {
      resultsEl.innerHTML = '<div class="product-grid">' + pageItems.map(function (m) { return cardHTML(m, tokens); }).join('') + '</div>';
    }

    if (total === 0) {
      el.count.innerHTML = 'No models found';
    } else {
      el.count.innerHTML = 'Showing <strong>' + (start + 1) + '&ndash;' + (start + pageItems.length) + '</strong> of <strong>' + total + '</strong> model' + (total > 1 ? 's' : '') +
        (state.q.trim() ? ' for <strong>&ldquo;' + esc(state.q.trim()) + '&rdquo;</strong>' : '');
    }

    renderActiveFilters();
    renderPagination(totalPages);

    var activeCount = state.apps.length + state.series.length + state.equips.length + state.cats.length;
    if (el.filtersCount) el.filtersCount.textContent = activeCount ? ' (' + activeCount + ')' : '';
    if (el.clear) el.clear.hidden = !(state.q.trim() || activeCount || state.sort !== 'relevance');
  }

  function update(extra) {
    if (extra && extra.page) state.page = extra.page;
    render();
    syncURL();
  }

  function scrollToResults() {
    var top = resultsEl.getBoundingClientRect().top + window.pageYOffset - 92;
    window.scrollTo({ top: top, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  /* ---------- Events ---------- */

  var searchTimer = null;

  if (el.search) {
    el.search.addEventListener('input', function () {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        state.q = el.search.value;
        update({ page: 1 });
      }, 140);
    });
  }

  if (el.form) {
    el.form.addEventListener('submit', function (event) {
      event.preventDefault();
      window.clearTimeout(searchTimer);
      state.q = el.search ? el.search.value : state.q;
      update({ page: 1 });
    });
  }

  if (el.sort) {
    el.sort.addEventListener('change', function () {
      state.sort = el.sort.value;
      update({ page: 1 });
    });
  }

  if (el.groups) {
    el.groups.addEventListener('change', function (event) {
      var cb = event.target.closest('input[type="checkbox"]');
      if (!cb) return;
      var ftype = cb.getAttribute('data-filter');
      var key = ftype === 'application' ? 'apps' : (ftype === 'equipment' ? 'equips' : (ftype === 'category' ? 'cats' : 'series'));
      var list = state[key];
      var idx = list.indexOf(cb.value);
      if (cb.checked && idx === -1) list.push(cb.value);
      if (!cb.checked && idx !== -1) list.splice(idx, 1);
      update({ page: 1 });
    });
  }

  if (el.active) {
    el.active.addEventListener('click', function (event) {
      var btn = event.target.closest('button');
      if (!btn) return;
      var eq = btn.getAttribute('data-remove-equip');
      var app = btn.getAttribute('data-remove-app');
      var series = btn.getAttribute('data-remove-series');
      var cat = btn.getAttribute('data-remove-cat');
      if (eq !== null) state.equips = state.equips.filter(function (v) { return v !== eq; });
      if (app !== null) state.apps = state.apps.filter(function (v) { return v !== app; });
      if (series !== null) state.series = state.series.filter(function (v) { return v !== series; });
      if (cat !== null) state.cats = state.cats.filter(function (v) { return v !== cat; });
      syncCheckboxes();
      update({ page: 1 });
    });
  }

  resultsEl.addEventListener('click', function (event) {
    var clearBtn = event.target.closest('[data-clear]');
    if (!clearBtn) return;
    state.q = '';
    state.apps = [];
    state.series = [];
    state.equips = [];
    state.cats = [];
    state.sort = 'relevance';
    state.page = 1;
    if (el.search) el.search.value = '';
    if (el.sort) el.sort.value = 'relevance';
    syncCheckboxes();
    update({ page: 1 });
  });

  if (el.clear) {
    el.clear.addEventListener('click', function () {
      state.q = '';
      state.apps = [];
      state.series = [];
      state.equips = [];
    state.cats = [];
      state.sort = 'relevance';
      state.page = 1;
      if (el.search) el.search.value = '';
      if (el.sort) el.sort.value = 'relevance';
      syncCheckboxes();
      update({ page: 1 });
    });
  }

  if (el.pagination) {
    el.pagination.addEventListener('click', function (event) {
      var btn = event.target.closest('button[data-page]');
      if (!btn || btn.disabled) return;
      var page = parseInt(btn.getAttribute('data-page'), 10);
      if (!page) return;
      state.page = page;
      render();
      syncURL();
      scrollToResults();
    });
  }

  if (el.filtersToggle && el.filters) {
    var updateToggleLabel = function () {
      el.filtersToggle.setAttribute('aria-expanded', el.filters.classList.contains('open') ? 'true' : 'false');
    };
    el.filtersToggle.addEventListener('click', function () {
      el.filters.classList.toggle('open');
      updateToggleLabel();
    });
    updateToggleLabel();
  }

  /* ---------- Init ---------- */

  readURL();
  renderFilters();
  if (el.search) el.search.value = state.q;
  if (el.sort) el.sort.value = state.sort;
  render();

  window.MachProCatalog = {
    reset: function () {
      state.q = '';
      state.apps = [];
      state.series = [];
      state.equips = [];
    state.cats = [];
      state.sort = 'relevance';
      state.page = 1;
      if (el.search) el.search.value = '';
      if (el.sort) el.sort.value = 'relevance';
      syncCheckboxes();
      update({ page: 1 });
    }
  };
})();
