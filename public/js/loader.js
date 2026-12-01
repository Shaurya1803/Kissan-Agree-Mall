// Full sapling loader once per browser session; later page loads skip straight to the nav.
// Add ?loader=1 to any URL to force it. Use showLoader()/hideLoader() around slow actions.
(function () {
  var loader = document.getElementById('loader'), MIN = 2600, t0 = performance.now();
  var seen = false;
  try { seen = sessionStorage.getItem('krishi_loaded') && !/[?&]loader=1/.test(location.search); } catch (e) {}

  function emerge() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('[data-emerge]').forEach(function (el) {
      el.classList.remove('pre');
      if (reduce || !el.animate) return;
      var r = el.getBoundingClientRect(), half = (r.width - r.height) / 2;
      var dot = 'inset(0px ' + half + 'px 0px ' + half + 'px round 999px)';
      var full = 'inset(-40px -40px -40px -40px round 999px)';
      el.animate([{ clipPath: dot, offset: 0 }, { clipPath: dot, offset: .25 }, { clipPath: full, offset: 1 }],
        { duration: 1200, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'backwards' });
      Array.prototype.forEach.call(el.children, function (c) {
        c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 700, fill: 'backwards' });
      });
    });
  }
  function hide() { loader.classList.add('done'); setTimeout(emerge, 250); }

  if (seen) {
    loader.style.display = 'none';
    document.querySelectorAll('[data-emerge]').forEach(function (el) { el.classList.remove('pre'); });
  } else {
    window.addEventListener('load', function () {
      try { sessionStorage.setItem('krishi_loaded', '1'); } catch (e) {}
      setTimeout(hide, Math.max(0, MIN - (performance.now() - t0)));
    });
  }
  window.showLoader = function () { document.documentElement.classList.remove('seen'); loader.style.display = ''; loader.classList.remove('done'); };
  window.hideLoader = hide;
})();
