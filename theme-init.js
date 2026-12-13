/* Bookshelf.io — applies the saved appearance before the first paint, so there is no white flash at night.
   Loaded as an external file from <head> (allowed by the site's script-src 'self' policy). */
(function () {
  'use strict';
  var KEY = 'bookshelf2d.theme.v1';
  var pref = 'auto';
  try {
    var v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'auto') pref = v;
    else if (v) { try { var p = JSON.parse(v); if (p === 'light' || p === 'dark') pref = p; } catch (e) {} }
  } catch (e) {}
  var root = document.documentElement;
  if (pref === 'dark' || pref === 'light') root.setAttribute('data-theme', pref);
  else root.removeAttribute('data-theme');
  root.setAttribute('data-theme-pref', pref);
  var sysDark = false;
  try { sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
  var dark = pref === 'dark' || (pref === 'auto' && sysDark);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#161513' : '#eeeae0');
  root.style.backgroundColor = dark ? '#161513' : '#eeeae0';
})();
