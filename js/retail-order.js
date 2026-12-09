// Retail ordering page (/retail-order): sends the order to the Hampy "Retail Orders"
// Google Form, which feeds the Retail Orders tab and the order confirmation email.
(function () {
  'use strict';

  // ---------- Settings ----------
  var CONFIG = {
    form: 'https://docs.google.com/forms/d/e/1FAIpQLSfwY4nC2eT5jWHq-29DDo_E9Q-PozHZ7tUd6Vb75F6kab9Buw/',
    entries: {
      account: '1763164885',
      business: '2005620554',
      name: '932769404',
      phone: '1202127462',
      address: '363578961',
      white: '1327326288',
      emerald: '1940478704',
      notes: '11236519'
    },
    // The form must not require a Google sign-in: in the form's Settings > Responses,
    // "Collect email addresses" is "Responder input", and "Send responders a copy",
    // "Allow response editing" and "Limit to 1 response" are off.
    price: 50,      // dollars per case of 24 cans
    maxCases: 10,   // per flavor, same limit as the form
    phone: '425-642-3200',
    // Website Orders web app: says whether an account number may order (its reseller permit
    // must be verified first). See google-apps-script/website-orders.gs, doGet.
    accountCheck: 'https://script.google.com/macros/s/AKfycbznHTJslw7r6TX8DKj6zCb--WD5AvMDJ2n9l38W98ZS3mCEzaG9c6IJZXwkb7J7kgtV/exec',
    storageKey: 'hampy-retail-details'
  };
  // ------------------------------

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var form = $('#retail-order');
  var done = $('#order-done');
  if (!form) return;

  var SAVED = ['account', 'business', 'name', 'phone', 'email', 'address'];
  var money = function (n) { return '$' + n; };
  var cases = function (n) { return n + (n === 1 ? ' case' : ' cases'); };
  function setText(sel, text, root) { $$(sel, root).forEach(function (el) { el.textContent = text; }); }

  // ---------- Prefill: saved details, then ?account= / ?business= from the email link ----------
  try {
    var saved = JSON.parse(localStorage.getItem(CONFIG.storageKey) || 'null');
    if (saved) SAVED.forEach(function (k) { if (saved[k]) $('#' + k).value = saved[k]; });
  } catch (e) { /* storage blocked: nothing to prefill */ }
  var params = new URLSearchParams(location.search);
  if (/^\d{4}$/.test(params.get('account') || '')) $('#account').value = params.get('account');
  if (params.get('business')) $('#business').value = params.get('business').slice(0, 120);

  // ---------- Quantities ----------
  var rows = $$('.product[data-sku]', form);
  rows.forEach(function (row) { setText('[data-price]', money(CONFIG.price) + ' per case', row); });
  function qtyOf(row) { return parseInt($('input', row).value, 10) || 0; }
  function update() {
    var count = 0;
    rows.forEach(function (row) {
      var q = qtyOf(row);
      row.classList.toggle('has-qty', q > 0);
      count += q;
    });
    setText('[data-count]', count ? cases(count) : 'Nothing yet', form);
    setText('[data-total]', money(count * CONFIG.price), form);
    if (count) clearError($('.product-list', form));
  }
  rows.forEach(function (row) {
    var input = $('input', row);
    $$('button', row).forEach(function (b) {
      b.addEventListener('click', function () {
        var q = qtyOf(row) + (b.hasAttribute('data-plus') ? 1 : -1);
        input.value = Math.max(0, Math.min(CONFIG.maxCases, q));
        update();
      });
    });
    input.addEventListener('input', function () {
      var v = input.value.replace(/\D/g, '').slice(0, 2);
      input.value = v === '' ? '' : Math.min(CONFIG.maxCases, parseInt(v, 10));
      update();
    });
    input.addEventListener('blur', function () { if (input.value === '') input.value = 0; });
  });
  update();

  // ---------- Errors ----------
  function errorEl(field) {
    var id = (field.id || 'cases') + '-error';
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
  }
  function clearError(field) {
    var el = document.getElementById((field.id || 'cases') + '-error');
    if (el) el.hidden = true;
    field.removeAttribute('aria-invalid');
  }
  $$('input, textarea', form).forEach(function (f) { f.addEventListener('input', function () { if (f.id) clearError(f); }); });
  $('#account').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); });

  // ---------- Account check: only approved accounts (verified reseller permit) can order ----------
  var accountStatus = {}; // account number -> 'ok' | 'pending' | 'unknown'
  var ACCOUNT_MSG = {
    pending: 'We’re still confirming your Washington reseller permit. We’ll email you as soon as you can order, usually within one business day.',
    unknown: 'We can’t find that account number. Please check your welcome email, or sign up as a retailer first.',
    error: 'We couldn’t check your account number just now. Please try again, or call or text ' + CONFIG.phone + '.'
  };
  function checkAccount(account) {
    if (accountStatus[account]) return Promise.resolve(accountStatus[account]);
    return fetch(CONFIG.accountCheck + '?check=account&account=' + encodeURIComponent(account))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var st = d && /^(ok|pending|unknown)$/.test(d.status) ? d.status : 'error';
        if (st !== 'error') accountStatus[account] = st;
        return st;
      })
      .catch(function () { return 'error'; });
  }
  var okNote = document.createElement('p');
  okNote.className = 'field-ok';
  okNote.hidden = true;
  okNote.textContent = 'Account approved for ordering.';
  $('#account').closest('.field').appendChild(okNote);
  function showAccount(account) {
    var field = $('#account');
    okNote.hidden = true;
    if (!/^\d{4}$/.test(account)) return Promise.resolve('unknown');
    return checkAccount(account).then(function (st) {
      if (field.value !== account) return st; // they kept typing
      if (st === 'ok') { clearError(field); okNote.hidden = false; }
      else setError(field, ACCOUNT_MSG[st]);
      return st;
    });
  }
  $('#account').addEventListener('input', function () { if (this.value.length === 4) showAccount(this.value); else okNote.hidden = true; });
  if (/^\d{4}$/.test($('#account').value)) showAccount($('#account').value);

  function validate() {
    var first = null;
    var fail = function (field, msg) { setError(field, msg); first = first || field; };
    var account = $('#account');
    var n = parseInt(account.value, 10);
    if (!/^\d{4}$/.test(account.value) || n < 1000) fail(account, 'Please enter your 4-digit account number.');
    [['business', 'Please enter your business name.'], ['name', 'Please enter your name.'],
     ['address', 'Please enter the delivery address.']].forEach(function (p) {
      var f = $('#' + p[0]);
      if (!f.value.trim()) fail(f, p[1]);
    });
    var phone = $('#phone');
    if (phone.value.replace(/\D/g, '').length < 10) fail(phone, 'Please enter a phone number we can reach you on.');
    var email = $('#email');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) fail(email, 'Please enter a valid email address.');
    var count = rows.reduce(function (t, row) { return t + qtyOf(row); }, 0);
    if (!count) fail($('.product-list', form), 'Add at least one case.');
    if (first) {
      first.scrollIntoView({ block: 'center' });
      var focusable = first.matches('input, textarea') ? first : $('input', first);
      if (focusable) focusable.focus({ preventScroll: true });
    }
    return !first;
  }

  // ---------- Send ----------
  var msg = $('#order-error');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.hidden = true;
    if (!validate()) return;
    var btn = $('button[type="submit"]', form);
    btn.disabled = true;
    btn.textContent = 'Checking your account…';
    showAccount($('#account').value).then(function (st) {
      btn.disabled = false;
      btn.textContent = 'Place Order';
      if (st === 'ok') send();
      else {
        var account = $('#account');
        account.scrollIntoView({ block: 'center' });
        account.focus({ preventScroll: true });
      }
    });
  });

  function send() {
    var data = {};
    ['account', 'business', 'name', 'phone', 'email', 'address', 'notes'].forEach(function (k) { data[k] = $('#' + k).value.trim(); });
    var qty = {}, lines = [], count = 0;
    rows.forEach(function (row) {
      var q = qtyOf(row);
      qty[row.getAttribute('data-sku')] = q;
      count += q;
      if (q) lines.push(row.getAttribute('data-name') + ': ' + cases(q));
    });

    // A flavor with no cases is sent blank, not "0": the form's Green Emerald question
    // rejects 0, and Google then throws the whole order away without the page knowing.
    // White Diamond is a required question, so it always gets a number (0 is allowed there).
    var body = new URLSearchParams();
    Object.keys(CONFIG.entries).forEach(function (k) {
      var v = k in qty ? (qty[k] || k === 'white' ? String(qty[k]) : '') : data[k];
      body.append('entry.' + CONFIG.entries[k], v);
    });
    body.append('emailAddress', data.email);
    body.append('pageHistory', '0');

    try {
      if ($('#remember').checked) {
        var keep = {};
        SAVED.forEach(function (k) { keep[k] = data[k]; });
        localStorage.setItem(CONFIG.storageKey, JSON.stringify(keep));
      } else {
        localStorage.removeItem(CONFIG.storageKey);
      }
    } catch (err) { /* storage blocked: skip remembering */ }

    var btn = $('button[type="submit"]', form);
    btn.disabled = true;
    btn.textContent = 'Sending…';
    fetch(CONFIG.form + 'formResponse', { method: 'POST', mode: 'no-cors', body: body })
      .then(function () { finish(data, lines, count); })
      .catch(function () {
        msg.textContent = 'We couldn’t send your order. Please check your connection and try again, or call or text ' + CONFIG.phone + '.';
        msg.hidden = false;
      })
      .then(function () { btn.disabled = false; btn.textContent = 'Place Order'; });
  }

  function finish(data, lines, count) {
    setText('[data-name]', data.name.split(' ')[0], done);
    setText('[data-business]', data.business, done);
    setText('[data-email]', data.email, done);
    setText('[data-total]', money(count * CONFIG.price), done);
    var list = $('[data-lines]', done);
    list.innerHTML = '';
    lines.forEach(function (l) { var li = document.createElement('li'); li.textContent = l; list.appendChild(li); });
    form.hidden = true;
    done.hidden = false;
    done.focus({ preventScroll: true });
    done.scrollIntoView({ block: 'center' });
  }

  $('[data-again]', done).addEventListener('click', function () {
    rows.forEach(function (row) { $('input', row).value = 0; });
    $('#notes').value = '';
    update();
    done.hidden = true;
    form.hidden = false;
    form.scrollIntoView({ block: 'start' });
  });
})();
