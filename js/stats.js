// Visit counting with GoatCounter (goatcounter.com): no cookies and no personal data.
// Counts every page view, plus these events:
//   scan-white, scan-emerald, scan-ruby, scan-onyx
//       a flavor page opened directly (no link clicked to get there), which is almost
//       always someone scanning the QR code on a can. A link ending ?from=can (for
//       future can printings) also counts as a scan.
//   order-click-white (and so on)   an Order button clicked on that flavor page
//   order-placed                    an order sent from the Order page
//   subscribed                      a Subscribe form sent
(function () {
  'use strict';

  // ---------- Settings ----------
  // GoatCounter site code: 'hampy' for hampy.goatcounter.com. Leave empty to turn counting off.
  var CODE = 'hampytea';
  // Count only on the real site, so visits to the test copies (GitHub preview, the
  // workers.dev address, this Mac) stay out of the numbers.
  var HOSTS = ['www.hampytea.com', 'hampytea.com'];
  // ------------------------------

  if (!CODE || HOSTS.indexOf(location.hostname) === -1) return;

  // The same page counts as one path everywhere: no trailing slash, and without the
  // /hampy-website prefix of the GitHub preview address.
  function cleanPath() {
    var p = location.pathname.replace(/^\/hampy-website(?=\/|$)/, '').replace(/\/index\.html$/, '').replace(/\/+$/, '');
    return p || '/';
  }
  window.goatcounter = { path: function () { return cleanPath(); } };

  // Events wait until GoatCounter has loaded.
  var queue = [];
  function count(path, title) {
    var e = { path: path, title: title, event: true };
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(e);
    else queue.push(e);
  }
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://' + CODE + '.goatcounter.com/count');
  s.onload = function () { queue.splice(0).forEach(function (e) { window.goatcounter.count(e); }); };
  document.head.appendChild(s);

  var FLAVORS = {
    '/white-tea-sparkle': ['white', 'White Diamond'],
    '/emerald-tea-refresh': ['emerald', 'Green Emerald'],
    '/ruby-tea-flavor': ['ruby', 'Red Ruby'],
    '/onyx-tea-blend': ['onyx', 'Black Onyx']
  };
  var flavor = FLAVORS[cleanPath()];
  if (flavor) {
    var fromCan = new URLSearchParams(location.search).get('from') === 'can';
    var direct = !document.referrer;
    if (fromCan || direct) count('scan-' + flavor[0], 'Can scan: ' + flavor[1]);
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="/order"]');
      if (a) count('order-click-' + flavor[0], 'Order clicked on the ' + flavor[1] + ' page');
    });
  }

  // Sent by js/order.js and js/subscribe.js once a form has gone through.
  document.addEventListener('hampy:order', function (e) {
    var d = e.detail || {};
    count('order-placed', 'Order placed' + (d.cases ? ' (' + d.cases + (d.cases === 1 ? ' case)' : ' cases)') : ''));
  });
  document.addEventListener('hampy:subscribed', function () { count('subscribed', 'Subscribed'); });
})();
