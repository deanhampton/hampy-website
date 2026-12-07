// Retailer Sign-Up page: sends the answers to the existing Hampy retailer Google Form.
(function () {
  'use strict';

  // ---------- Settings ----------
  var CONFIG = {
    form: 'https://docs.google.com/forms/d/e/1FAIpQLSdqw_VVOyK70AxcNrcnPpAnxkAQ66j4PoSgD00vbrAjtQr9JA/',
    entries: {
      company: '2005620554',
      permit: '2138985446',
      location: '363578961',
      contact: '1818039944',
      phone: '770176926',
      day: '1237790502',
      time: '10885459'
    },
    // The form must not require a Google sign-in: in the form's Settings > Responses,
    // "Collect email addresses" is "Responder input", and "Allow response editing" and
    // "Limit to 1 response" are off.
    phone: '425-642-3200'
  };
  // ------------------------------

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var form = $('#retail-form');
  var done = $('#retail-done');
  if (!form) return;

  function errorEl(field) {
    var id = field.id + '-error';
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('p');
      el.className = 'field-error';
      el.id = id;
      field.closest('.field').appendChild(el);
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
    var el = document.getElementById(field.id + '-error');
    if (el) el.hidden = true;
    field.removeAttribute('aria-invalid');
  }
  $$('input, textarea', form).forEach(function (f) {
    f.addEventListener('input', function () { clearError(f); });
    f.addEventListener('change', function () { var g = f.closest('[role="group"]'); if (g) clearError(g); });
  });

  // Washington reseller permit: letters/digits, and the last two digits are the year it expires.
  function permitNumber() { return $('#permit').value.toUpperCase().replace(/[\s.]/g, ''); }

  function checked(name) { return $$('input[name="' + name + '"]:checked', form).map(function (c) { return c.value; }); }

  function validate() {
    var first = null;
    var fail = function (field, msg) { setError(field, msg); first = first || field; };
    [['company', 'Please enter your company name.'], ['contact', 'Please enter a contact name.'],
     ['location', 'Please enter the delivery address.']].forEach(function (p) {
      var f = $('#' + p[0]);
      if (!f.value.trim()) fail(f, p[1]);
    });
    var permit = $('#permit');
    var pn = permitNumber();
    if (!pn) fail(permit, 'Please enter your Washington reseller permit number.');
    else if (!/^[A-Z0-9-]{6,24}$/.test(pn) || !/\d\d$/.test(pn)) fail(permit, 'That doesn’t look like a reseller permit number. Please copy it exactly as it appears on your permit.');
    else if (2000 + parseInt(pn.slice(-2), 10) < new Date().getFullYear()) fail(permit, 'That permit expired in 20' + pn.slice(-2) + '. Please enter the number from your current permit.');
    var email = $('#email');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) fail(email, 'Please enter a valid email address.');
    var phone = $('#phone');
    if (phone.value.replace(/\D/g, '').length < 10) fail(phone, 'Please enter a phone number we can reach you on.');
    if (!checked('day').length) fail($('#days'), 'Choose at least one day.');
    if (!checked('time').length) fail($('#times'), 'Choose a delivery time.');
    if (first) {
      first.scrollIntoView({ block: 'center' });
      (first.matches('input, textarea') ? first : $('input', first)).focus({ preventScroll: true });
    }
    return !first;
  }

  var msg = $('#retail-error');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.hidden = true;
    if (!validate()) return;

    var answers = {
      company: $('#company').value.trim(),
      permit: permitNumber(),
      location: $('#location').value.trim(),
      contact: $('#contact').value.trim(),
      phone: $('#phone').value.trim(),
      day: checked('day').join(', '),
      time: checked('time').join(', ')
    };
    var email = $('#email').value.trim();
    var params = new URLSearchParams();
    Object.keys(CONFIG.entries).forEach(function (k) { params.append('entry.' + CONFIG.entries[k], answers[k]); });

    params.append('emailAddress', email);
    var btn = $('button[type="submit"]', form);
    btn.disabled = true;
    btn.textContent = 'Sending…';
    fetch(CONFIG.form + 'formResponse', { method: 'POST', mode: 'no-cors', body: params })
      .then(function () {
        $$('[data-company]', done).forEach(function (el) { el.textContent = answers.company; });
        $$('[data-email]', done).forEach(function (el) { el.textContent = email; });
        form.hidden = true;
        done.hidden = false;
        done.focus({ preventScroll: true });
        done.scrollIntoView({ block: 'center' });
      })
      .catch(function () {
        msg.textContent = 'We couldn’t send your sign-up. Please check your connection and try again, or call or text ' + CONFIG.phone + '.';
        msg.hidden = false;
      })
      .then(function () { btn.disabled = false; btn.textContent = 'Sign Up'; });
  });
})();
