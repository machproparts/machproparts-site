/* MachPro Parts — shared site behaviour (navigation, home rendering, contact form) */
(function () {
  'use strict';

  var DATA = window.MACHPRO_PRODUCTS || [];
  var SITE = window.MACHPRO_SITE || {};
  var EMAIL = SITE.email || 'sales@machproparts.com';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ICON_ARROW = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var ICON_COPY = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* ---------- Toast + clipboard ---------- */

  var toastEl = null;
  var toastTimer = null;

  function toast(message) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function manualCopyDialog(text) {
    var existing = document.querySelector('.copy-fallback');
    if (existing) existing.remove();
    var wrap = document.createElement('div');
    wrap.className = 'copy-fallback';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Copy manually');
    wrap.innerHTML = '' +
      '<div class="copy-fallback-box">' +
        '<h2>Copy this reference</h2>' +
        '<p>Your browser blocked automatic copying. The text below is selected — press <kbd>Ctrl</kbd> + <kbd>C</kbd> (or <kbd>⌘</kbd> + <kbd>C</kbd> on Mac) to copy it.</p>' +
        '<textarea class="copy-fallback-text" readonly rows="4" aria-label="Text to copy"></textarea>' +
        '<div class="copy-fallback-actions"><button class="btn btn-primary btn-sm" type="button" data-close-dialog>Close</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    var area = wrap.querySelector('textarea');
    area.value = text;
    var close = function () {
      wrap.remove();
      document.removeEventListener('keydown', onKey);
    };
    var onKey = function (event) {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', function (event) {
      if (event.target === wrap || event.target.closest('[data-close-dialog]')) close();
    });
    area.focus();
    area.select();
    area.scrollTop = 0;
  }

  function copyText(text, okMessage) {
    var done = function (ok) {
      if (ok) {
        toast(okMessage || 'Copied to clipboard');
      } else {
        manualCopyDialog(text);
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  window.MachPro = { toast: toast, copyText: copyText };

  /* ---------- Mobile navigation ---------- */

  function initNav() {
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('primaryNav');
    if (!toggle || !nav) return;
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /* ---------- Shared product card markup (home) ---------- */

  function badgeLabel(p) {
    var a = p.application;
    if (a && a !== 'Other') return 'Fits ' + a;
    return p.category || 'Fuel injector';
  }

  function productCard(product) {
    var mediaClass = product.photo ? ' media-photo' : '';
    var seriesText = product.series && product.series.length ? esc(product.series[0]) + ' series' : 'Fuel injector';
    return '' +
      '<a class="product-card" href="products/' + esc(product.id) + '.html">' +
        '<div class="card-media' + mediaClass + '">' +
          '<span class="card-badge">' + esc(badgeLabel(product)) + '</span>' +
          '<img src="' + esc(product.image) + '" alt="' + esc(product.name) + ' — OEM ' + esc(product.oem) + '" loading="lazy" width="' + (product.image_width || 260) + '" height="' + (product.image_height || 195) + '">' +
        '</div>' +
        '<div class="card-body">' +
          '<span class="card-cat">' + esc(product.category) + '</span>' +
          '<h3 class="card-title"><span class="card-model">' + esc(product.oem) + '</span><span class="card-name">' + esc(product.name) + '</span></h3>' +
          '<div class="card-foot"><span>' + seriesText + '</span><span class="go">View details ' + ICON_ARROW + '</span></div>' +
        '</div>' +
      '</a>';
  }

  function initHome() {
    var brandGrid = document.getElementById('brandGrid');
    if (brandGrid && DATA.length) {
      var counts = {};
      DATA.forEach(function (p) { counts[p.application] = (counts[p.application] || 0) + 1; });
      var brands = Object.keys(counts).sort(function (a, b) {
        return counts[b] - counts[a] || a.localeCompare(b);
      });
      brandGrid.innerHTML = brands.map(function (brand) {
        var n = counts[brand];
        return '' +
          '<a class="brand-tile" href="products.html?application=' + encodeURIComponent(brand) + '">' +
            '<span class="brand-tile-text"><strong>' + esc(brand) + '</strong><small>' + n + (n > 1 ? ' models' : ' model') + '</small></span>' +
            '<span class="arrow" aria-hidden="true">' + ICON_ARROW + '</span>' +
          '</a>';
      }).join('');
    }

    var featuredGrid = document.getElementById('featuredGrid');
    if (featuredGrid && DATA.length) {
      var featuredIds = [
        'denso-injector-john-deere-095000-5230',
        'denso-injector-komatsu-095000-6070',
        'denso-injector-volvo-295050-1240',
        'denso-injector-isuzu-095000-6980',
        'denso-injector-toyota-095000-9780',
        'denso-injector-mitsubishi-095000-5600',
        'denso-injector-cat-295050-0421',
        'denso-injector-holden-12640381'
      ];
      var featured = featuredIds.map(function (id) {
        return DATA.filter(function (p) { return p.id === id; })[0];
      }).filter(Boolean);
      featuredGrid.innerHTML = featured.map(productCard).join('');
    }

    document.querySelectorAll('.quick-searches [data-q]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        window.location.href = 'products.html?q=' + encodeURIComponent(btn.getAttribute('data-q'));
      });
    });

    var heroForm = document.querySelector('.hero .search-bar');
    if (heroForm) {
      heroForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = heroForm.querySelector('input[name="q"]');
        var query = input ? input.value.trim() : '';
        window.location.href = 'products.html' + (query ? '?q=' + encodeURIComponent(query) : '');
      });
    }
  }

  /* ---------- Copy buttons (product pages, elsewhere) ---------- */

  function initCopyButtons() {
    document.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-copy]');
      if (!btn) return;
      var text = btn.getAttribute('data-copy');
      copyText(text, 'Copied ' + text);
    });
  }

  /* ---------- Footer year ---------- */

  function initYear() {
    var year = String(new Date().getFullYear());
    document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = year; });
  }

  /* ---------- Contact / inquiry form ---------- */

  function initContactForm() {
    var form = document.getElementById('inquiryForm');
    if (!form) return;

    var params = new URLSearchParams(window.location.search);
    var product = params.get('product') || '';
    var oem = params.get('oem') || '';
    var nameField = form.elements.name;
    var emailField = form.elements.email;
    var companyField = form.elements.company;
    var countryField = form.elements.country;
    var oemField = form.elements.oem;
    var qtyField = form.elements.quantity;
    var messageField = form.elements.message;
    var statusEl = document.getElementById('formStatus');
    var copyBtn = document.getElementById('copyInquiry');

    if (oem && oemField && !oemField.value) oemField.value = oem;
    if (product && messageField && !messageField.value) {
      messageField.value = 'Hello,\n\nI would like a quotation for the following part:\n' +
        product + (oem ? ' (OEM ' + oem + ')' : '') + '\n\nQuantity: \nDestination: \n\nPlease confirm price, availability and lead time.';
    } else if (oem && !product && messageField && !messageField.value) {
      messageField.value = 'Hello,\n\nI am looking for OEM ' + oem + '. Please confirm price, availability and lead time.\n\nQuantity: \nDestination: ';
    }

    function buildInquiry() {
      var subject = 'Quotation request' + (oemField.value.trim() ? ' — OEM ' + oemField.value.trim() : '') + ' — MachPro Parts';
      var lines = [
        'Name: ' + nameField.value.trim(),
        'Email: ' + emailField.value.trim(),
        'Company: ' + companyField.value.trim(),
        'Country: ' + countryField.value.trim(),
        'OEM / Part No.: ' + oemField.value.trim(),
        'Quantity: ' + qtyField.value.trim(),
        '',
        'Message:',
        messageField.value.trim()
      ];
      return { subject: subject, body: lines.join('\n') };
    }

    function showStatus(kind, text) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.className = 'form-status show' + (kind === 'error' ? ' error' : '');
    }

    var submitBtn = form.querySelector('button[type="submit"]');
    var FORM_ENDPOINT = form.getAttribute('data-endpoint') ||
      'https://formsubmit.co/ajax/' + encodeURIComponent(EMAIL);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;
      var inquiry = buildInquiry();
      if (!inquiry.body.replace(/^[^:]+:\s*$/gm, '').trim()) {
        showStatus('error', 'Please fill in your name, email and message before sending.');
        return;
      }

      var payload = {
        name: nameField.value.trim(),
        email: emailField.value.trim(),
        company: companyField.value.trim(),
        country: countryField.value.trim(),
        oem: oemField.value.trim(),
        quantity: qtyField.value.trim(),
        message: messageField.value.trim(),
        _subject: inquiry.subject,
        _replyto: emailField.value.trim()
      };

      if (submitBtn) submitBtn.disabled = true;
      showStatus('ok', 'Sending your inquiry…');

      function handoff() {
        showStatus('error', 'Online delivery is unavailable right now. Please use "Copy inquiry text" or email ' + EMAIL + ' directly.');
        var mailto = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(inquiry.subject) + '&body=' + encodeURIComponent(inquiry.body);
        window.location.href = mailto;
      }

      if (!window.fetch || !FORM_ENDPOINT) {
        handoff();
        if (submitBtn) submitBtn.disabled = false;
        return;
      }

      var controller = (typeof AbortController === 'function') ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
      window.fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      }).then(function (res) {
        if (!res.ok) throw new Error('Delivery failed');
        return res.json().catch(function () { return {}; });
      }).then(function () {
        form.reset();
        showStatus('ok', 'Thank you — your inquiry has been sent. Our parts team will reply by email with price, availability and lead time.');
      }).catch(handoff).finally(function () {
        if (timer) clearTimeout(timer);
        if (submitBtn) submitBtn.disabled = false;
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;
        var inquiry = buildInquiry();
        copyText('To: ' + EMAIL + '\nSubject: ' + inquiry.subject + '\n\n' + inquiry.body, 'Inquiry copied — paste it into an email to ' + EMAIL);
      });
    }
  }

  function initV2Toggle() {
    var b = document.querySelector('.v2-toggle');
    var n = document.getElementById('primaryNav');
    if (!b || !n) return;
    b.addEventListener('click', function () {
      var o = n.classList.toggle('open');
      b.setAttribute('aria-expanded', o ? 'true' : 'false');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initNav();
    initV2Toggle();
    initHome();
    initCopyButtons();
    initYear();
    initContactForm();
  });
})();
