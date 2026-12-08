// Order Now page: zip code check, order form, and payment with Venmo.
(function () {
  'use strict';

  // ---------- Settings: edit these ----------
  var CONFIG = {
    // Only these zip codes can order.
    zips: { '98110': 'Bainbridge Island', '98370': 'Poulsbo' },
    // What one unit of quantity is, singular and plural, and what is in it.
    unit: ['case', 'cases'],
    unitSize: '24 cans',
    // Price per unit in dollars, for example 4.5. Leave null to hide prices and the total.
    prices: { white: 72, ruby: 72, emerald: 72, onyx: 72 },
    // Venmo username (without the @). Leave empty to hide the Venmo button.
    venmo: 'hampytea',
    // Web app address of the Google Apps Script that adds orders to the "Website Orders" tab
    // (see google-apps-script/website-orders.gs). Leave empty to ask people to call or text instead.
    sheet: 'https://script.google.com/macros/s/AKfycbznHTJslw7r6TX8DKj6zCb--WD5AvMDJ2n9l38W98ZS3mCEzaG9c6IJZXwkb7J7kgtV/exec',
    phone: '425-642-3200'
  };
  // ------------------------------------------

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var orderForm = $('#order-form');
  var zipInput = $('#delivery-zip');
  var done = $('#order-done');
  if (!orderForm || !zipInput) return;

  var hasPrices = Object.keys(CONFIG.prices).every(function (k) { return typeof CONFIG.prices[k] === 'number'; });
  var money = function (n) { return '$' + (n % 1 ? n.toFixed(2) : String(n)); };
  var unitWord = function (n) { return n === 1 ? CONFIG.unit[0] : CONFIG.unit[1]; };

  // Prices next to each flavor.
  $$('.product[data-sku]', orderForm).forEach(function (row) {
    var price = CONFIG.prices[row.getAttribute('data-sku')];
    var el = $('[data-price]', row);
    if (el) el.textContent = hasPrices ? money(price) + ' per ' + CONFIG.unit[0] + (CONFIG.unitSize ? ' of ' + CONFIG.unitSize : '') : '';
  });
  if (!hasPrices) $$('[data-total-row]').forEach(function (el) { el.hidden = true; });
  $$('[data-pay-note]').forEach(function (el) {
    el.textContent = CONFIG.venmo
      ? 'You’ll pay with Venmo on the next step. We’ll be in touch to arrange delivery.'
      : 'We’ll be in touch to confirm your order and arrange payment and delivery.';
  });

  function show(el) {
    [orderForm, done].forEach(function (x) { x.hidden = x !== el; });
    el.focus({ preventScroll: true });
    var top = el.closest('.form-card').getBoundingClientRect().top + window.scrollY - 100;
    if (window.scrollY > top) window.scrollTo({ top: top });
  }
  function setText(sel, text, root) { $$(sel, root).forEach(function (el) { el.textContent = text; }); }

  // ---------- Delivery zip code ----------
  // The form is open to everyone; the zip code in the delivery address decides whether we
  // can deliver. The town fills in from the zip code.
  function zipValue() { return zipInput.value.replace(/\D/g, ''); }
  function zipProblem(zip) {
    if (zip.length !== 5) return 'Please enter your 5-digit zip code.';
    if (!CONFIG.zips[zip]) return 'Sorry, we deliver only on Bainbridge Island (98110) and in Poulsbo (98370) for now.';
    return '';
  }
  function showZipError(zip) {
    setError(zipInput, zipProblem(zip));
    if (zip.length === 5 && !CONFIG.zips[zip]) {
      var el = errorEl(zipInput);
      var a = document.createElement('a');
      a.href = '/subscribe?zip=' + zip;
      a.textContent = 'Subscribe';
      el.appendChild(document.createTextNode(' '));
      el.appendChild(a);
      el.appendChild(document.createTextNode(' and we’ll let you know when we reach you.'));
    }
  }
  zipInput.addEventListener('input', function () {
    zipInput.value = zipValue().slice(0, 5);
    var zip = zipValue();
    $('#town').value = CONFIG.zips[zip] || '';
    if (zip.length === 5 && !CONFIG.zips[zip]) showZipError(zip);
    else clearError(zipInput);
  });

  // ---------- Step 2: quantities ----------
  function qtyOf(row) { return parseInt($('input', row).value, 10) || 0; }
  function update() {
    var count = 0, total = 0;
    $$('.product[data-sku]', orderForm).forEach(function (row) {
      var q = qtyOf(row);
      row.classList.toggle('has-qty', q > 0);
      count += q;
      if (hasPrices) total += q * CONFIG.prices[row.getAttribute('data-sku')];
    });
    setText('[data-count]', count ? count + ' ' + unitWord(count) : 'Nothing yet', orderForm);
    if (hasPrices) setText('[data-total]', money(total), orderForm);
    if (count) clearError($('.product-list'));
    sticky.count = count;
    showSticky();
  }

  // On phones, a bar fixed to the bottom of the screen shows the total and a Place Order
  // button while the real total and button are off screen (CSS shows it on phones only).
  var sticky = { el: $('.order-sticky', orderForm), count: 0, inView: false };
  function showSticky() { if (sticky.el) sticky.el.hidden = !sticky.count || sticky.inView; }
  if (sticky.el && 'IntersectionObserver' in window) {
    var seen = new Map();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
      sticky.inView = Array.from(seen.values()).some(Boolean);
      showSticky();
    });
    [$('.order-summary', orderForm), $('button[type="submit"]', orderForm)].forEach(function (el) { io.observe(el); });
  }
  $$('.product[data-sku]', orderForm).forEach(function (row) {
    var input = $('input', row);
    $$('button', row).forEach(function (b) {
      b.addEventListener('click', function () {
        var q = qtyOf(row) + (b.hasAttribute('data-plus') ? 1 : -1);
        input.value = Math.max(0, Math.min(99, q));
        update();
      });
    });
    input.addEventListener('input', function () {
      input.value = input.value.replace(/\D/g, '').slice(0, 2);
      update();
    });
    input.addEventListener('blur', function () { if (input.value === '') input.value = 0; });
  });
  // Links from a flavor page (/order?flavor=white) start with one case of that flavor.
  var preset = new URLSearchParams(window.location.search).get('flavor');
  var presetRow = preset && $('.product[data-sku="' + preset.replace(/[^a-z]/g, '') + '"]', orderForm);
  if (presetRow && !qtyOf(presetRow)) $('input', presetRow).value = 1;
  update();

  // ---------- Errors ----------
  function errorEl(field) {
    var id = (field.id || 'products') + '-error';
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('p');
      el.className = 'field-error';
      el.id = id;
      (field.closest('.field') || field.parentNode).appendChild(el);
    }
    return el;
  }
  function setError(field, msg) {
    var el = errorEl(field);
    el.textContent = msg;
    el.hidden = false;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', el.id);
    return false;
  }
  function clearError(field) {
    var el = document.getElementById((field.id || 'products') + '-error');
    if (el) el.hidden = true;
    field.removeAttribute('aria-invalid');
  }
  $$('input, textarea', orderForm).forEach(function (f) { if (f !== zipInput) f.addEventListener('input', function () { clearError(f); }); });

  function validate() {
    var first = null;
    var fail = function (field, msg) { setError(field, msg); first = first || field; };
    var count = $$('.product[data-sku]', orderForm).reduce(function (n, row) { return n + qtyOf(row); }, 0);
    if (!count) fail($('.product-list'), 'Choose at least one Sparkle Tea.');
    var name = $('#name'), email = $('#email'), phone = $('#phone'), address = $('#address');
    if (!name.value.trim()) fail(name, 'Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) fail(email, 'Please enter a valid email address.');
    if (phone.value.replace(/\D/g, '').length < 10) fail(phone, 'Please enter a phone number we can reach you on.');
    if (!address.value.trim()) fail(address, 'Please enter your street address.');
    if (zipProblem(zipValue())) { showZipError(zipValue()); first = first || zipInput; }
    if (first) {
      var target = first.matches('input, textarea') ? first : ($('[data-plus]', first) || $('input', first));
      first.scrollIntoView({ block: 'center' });
      if (target) target.focus({ preventScroll: true });
    }
    return !first;
  }

  // ---------- Step 2: send ----------
  var formMsg = $('#order-error');
  function message(text) { formMsg.textContent = text; formMsg.hidden = !text; }

  orderForm.addEventListener('submit', function (e) {
    e.preventDefault();
    message('');
    if (!validate()) return;

    var lines = [], total = 0, qty = {};
    $$('.product[data-sku]', orderForm).forEach(function (row) {
      var q = qtyOf(row);
      if (!q) return;
      var name = row.getAttribute('data-name');
      if (hasPrices) total += q * CONFIG.prices[row.getAttribute('data-sku')];
      lines.push(name + ': ' + q + ' ' + unitWord(q));
      qty[row.getAttribute('data-sku')] = q;
    });
    var days = $$('input[name="day"]:checked', orderForm).map(function (c) { return c.value; }).join(', ');
    var d = new Date();
    var ref = 'H' + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + Math.floor(1000 + Math.random() * 9000);
    var data = {
      ref: ref,
      name: $('#name').value.trim(),
      email: $('#email').value.trim(),
      phone: $('#phone').value.trim(),
      address: $('#address').value.trim() + ', ' + $('#town').value,
      zip: zipValue(),
      order: lines.join('\n'),
      total: hasPrices ? money(total) : '',
      day: days || 'Any day',
      notes: $('#notes').value.trim()
    };

    if (!CONFIG.sheet) {
      message('Online ordering opens soon. Until then, please call or text ' + CONFIG.phone + ' to place your order.');
      return;
    }
    var body = new URLSearchParams();
    ['ref', 'name', 'email', 'phone', 'address', 'zip', 'day', 'notes'].forEach(function (k) { body.append(k, data[k]); });
    Object.keys(CONFIG.prices).forEach(function (k) { body.append(k, qty[k] || 0); });
    body.append('website', $('#website').value);
    var btn = $('button[type="submit"]', orderForm);
    btn.disabled = true;
    btn.textContent = 'Sending your order…';
    fetch(CONFIG.sheet, { method: 'POST', mode: 'no-cors', body: body })
      .then(function () {
        finish(data, lines, total);
        // For visit counting (js/stats.js).
        var cases = Object.keys(qty).reduce(function (n, k) { return n + qty[k]; }, 0);
        document.dispatchEvent(new CustomEvent('hampy:order', { detail: { cases: cases } }));
      })
      .catch(function () {
        message('We couldn’t send your order. Please check your connection and try again, or call or text ' + CONFIG.phone + '.');
      })
      .then(function () { btn.disabled = false; btn.textContent = 'Place Order'; });
  });

  // ---------- Step 3: thank you and Venmo ----------
  function finish(data, lines, total) {
    setText('[data-name]', data.name.split(' ')[0], done);
    setText('[data-ref]', data.ref, done);
    var list = $('[data-lines]', done);
    list.innerHTML = '';
    lines.forEach(function (l) { var li = document.createElement('li'); li.textContent = l; list.appendChild(li); });
    if (hasPrices) setText('[data-total]', money(total), done);
    var venmo = $('[data-venmo]', done);
    if (CONFIG.venmo) {
      var url = 'https://venmo.com/' + encodeURIComponent(CONFIG.venmo) + '?txn=pay' +
        (hasPrices ? '&amount=' + total.toFixed(2) : '') +
        '&note=' + encodeURIComponent('Hampy order ' + data.ref);
      venmo.href = url;
      venmo.textContent = hasPrices ? 'Pay ' + money(total) + ' with Venmo' : 'Pay with Venmo';
      venmo.hidden = false;
      setText('[data-done-note]', 'Venmo opens with your order number in the note. We’ll text or email you to arrange delivery.', done);
    } else {
      venmo.hidden = true;
      setText('[data-done-note]', 'We’ll text or email you to confirm your order and arrange payment and delivery.', done);
    }
    show(done);
  }
})();
