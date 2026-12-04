// Slide-in menu (phones and tablets) and footer year.
(function () {
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var close = nav.querySelector('.menu-close');
    var setOpen = function (open) {
      nav.classList.toggle('open', open);
      document.documentElement.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && close) close.focus();
      if (!open) toggle.focus();
    };
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); });
    if (close) close.addEventListener('click', function () { setOpen(false); });
    // A tap on the dimmed page beside the menu closes it.
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) setOpen(false);
    });
  }
  var y = document.querySelector('[data-year]');
  if (y) y.textContent = new Date().getFullYear();
})();
