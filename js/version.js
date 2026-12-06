// The site's version number and the date it was last updated.
// Do not edit by hand. Run `python tools/bump-version.py` before each publish: it raises the number,
// sets today's date, and updates the ?v= cache numbers on index.html and admin.html to match.
window.ET_VERSION = { n: 69, date: '2026-12-05' };

// Shows e.g. "Version 63 · Updated Dec 2, 2026" in the footer (and at the bottom of the admin page).
(function () {
  var v = window.ET_VERSION;
  var el = document.getElementById('site-version');
  if (!v || !el) return;
  var p = v.date.split('-');
  var d = new Date(+p[0], +p[1] - 1, +p[2]);
  var nice = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  el.textContent = 'Version ' + v.n + ' · Updated ' + nice;
})();
