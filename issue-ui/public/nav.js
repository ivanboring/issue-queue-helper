'use strict';

(function () {
  const btn = document.getElementById('hamburger');
  const nav = document.getElementById('topnav');
  if (!btn || !nav) return;

  btn.addEventListener('click', function () {
    const expanded = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('open');
  });

  // Close menu when clicking outside.
  document.addEventListener('click', function (e) {
    if (!nav.classList.contains('open')) return;
    if (nav.contains(e.target) || btn.contains(e.target)) return;
    btn.setAttribute('aria-expanded', 'false');
    nav.classList.remove('open');
  });
})();
