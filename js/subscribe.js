// Subscribe forms (the Subscribe page and the Contact page): sends the answers to the
// existing Hampy "Subscribe" Google Form, whose answers land on the "Contact Info" tab.
(function () {
  'use strict';

  // ---------- Settings ----------
  var CONFIG = {
    form: 'https://docs.google.com/forms/d/e/1FAIpQLSeQpl3q2XifVHRk_S3jU7yMQw4vPBwzh5v7uMq_FGIJZ-3Oug/',
    entries: { name: '2005620554', zip: '363578961', flavor: '1327326288' },
    // The form must not require a Google sign-in: "Collect email addresses" stays "Responder input".
    phone: '425-642-3200'
  };
  // ------------------------------

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  $$('form.subscribe-form').forEach(function (form) {
    var done = form.nextElementSibling;
    var msg = $('.form-message', form);
    var field = function (k) { return $('[name="' + k + '"]', form); };

    // Links from the order page (/subscribe?zip=98101) fill in the zip code.
    var zip = new URLSearchParams(window.location.search).get('zip');
    if (zip && /^\d{5}$/.test(zip)) field('zip').value = zip;
    // Links from a coming-soon flavor page (/subscribe?flavor=ruby) choose that flavor.
    var names = { white: 'White Diamond', ruby: 'Red Ruby', emerald: 'Green Emerald', onyx: 'Black Onyx' };
    var flavor = names[new URLSearchParams(window.location.search).get('flavor')];
    if (flavor) field('flavor').value = flavor;

    function setError(f, text) {
      var el = $('#' + f.id + '-error');
      if (!el) {
        el = document.createElement('p');
        el.className = 'field-error';
        el.id = f.id + '-error';
        f.closest('.field').appendChild(el);
      }
      el.textContent = text;
      el.hidden = false;
      f.setAttribute('aria-invalid', 'true');
      f.setAttribute('aria-describedby', el.id);
    }
    function clearError(f) {
      var el = $('#' + f.id + '-error');
      if (el) el.hidden = true;
      f.removeAttribute('aria-invalid');
    }
    $$('input, select', form).forEach(function (f) { f.addEventListener('input', function () { clearError(f); }); });

    function validate() {
      var first = null;
      var fail = function (f, text) { setError(f, text); first = first || f; };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field('email').value.trim())) fail(field('email'), 'Please enter a valid email address.');
      if (!field('name').value.trim()) fail(field('name'), 'Please enter your first name.');
      if (!/^\d{5}$/.test(field('zip').value.trim())) fail(field('zip'), 'Please enter a 5-digit zip code.');
      if (first) first.focus();
      return !first;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      msg.hidden = true;
      if (!validate()) return;
      if (field('website').value) return; // only spam bots fill this in
      var params = new URLSearchParams();
      params.append('emailAddress', field('email').value.trim());
      params.append('entry.' + CONFIG.entries.name, field('name').value.trim());
      params.append('entry.' + CONFIG.entries.zip, field('zip').value.trim());
      if (field('flavor').value) params.append('entry.' + CONFIG.entries.flavor, field('flavor').value);
      var btn = $('button[type="submit"]', form);
      btn.disabled = true;
      btn.textContent = 'Sending…';
      fetch(CONFIG.form + 'formResponse', { method: 'POST', mode: 'no-cors', body: params })
        .then(function () {
          $$('[data-name]', done).forEach(function (el) { el.textContent = field('name').value.trim(); });
          form.hidden = true;
          done.hidden = false;
          done.focus({ preventScroll: true });
          document.dispatchEvent(new CustomEvent('hampy:subscribed')); // for js/stats.js
        })
        .catch(function () {
          msg.textContent = 'We couldn’t sign you up. Please check your connection and try again, or call or text ' + CONFIG.phone + '.';
          msg.hidden = false;
        })
        .then(function () { btn.disabled = false; btn.textContent = 'Subscribe'; });
    });
  });
})();
