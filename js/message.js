// Contact page message form: sends the message to the "Website Orders" Apps Script,
// which adds it to the "Website Messages" tab and emails it to Hampy.
(function () {
  'use strict';

  // ---------- Settings ----------
  var CONFIG = {
    // Same web app as js/order.js (CONFIG.sheet).
    sheet: 'https://script.google.com/macros/s/AKfycbznHTJslw7r6TX8DKj6zCb--WD5AvMDJ2n9l38W98ZS3mCEzaG9c6IJZXwkb7J7kgtV/exec',
    phone: '425-642-3200'
  };
  // ------------------------------

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var form = $('#message-form');
  if (!form) return;
  var done = $('#message-done');
  var msg = $('.form-message', form);
  var field = function (k) { return $('[name="' + k + '"]', form); };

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
  $$('input, textarea', form).forEach(function (f) { f.addEventListener('input', function () { clearError(f); }); });

  function validate() {
    var first = null;
    var fail = function (f, text) { setError(f, text); first = first || f; };
    if (!field('name').value.trim()) fail(field('name'), 'Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field('email').value.trim())) fail(field('email'), 'Please enter a valid email address so we can reply.');
    if (!field('message').value.trim()) fail(field('message'), 'Please write your message.');
    if (first) first.focus();
    return !first;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    msg.hidden = true;
    if (!validate()) return;
    var body = new URLSearchParams();
    body.append('kind', 'message');
    ['name', 'email', 'phone', 'message', 'website'].forEach(function (k) { body.append(k, field(k).value.trim()); });
    var btn = $('button[type="submit"]', form);
    btn.disabled = true;
    btn.textContent = 'Sending…';
    fetch(CONFIG.sheet, { method: 'POST', mode: 'no-cors', body: body })
      .then(function () {
        $$('[data-name]', done).forEach(function (el) { el.textContent = field('name').value.trim().split(/\s+/)[0]; });
        form.hidden = true;
        done.hidden = false;
        done.focus({ preventScroll: true });
      })
      .catch(function () {
        msg.textContent = 'We couldn’t send your message. Please check your connection and try again, or call or text ' + CONFIG.phone + '.';
        msg.hidden = false;
      })
      .then(function () { btn.disabled = false; btn.textContent = 'Send Message'; });
  });
})();
