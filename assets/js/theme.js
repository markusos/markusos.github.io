(function () {
  const STORAGE_KEY = 'theme';
  const root = document.documentElement;
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  let choice = readChoice();

  function readChoice() {
    let stored = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      // Storage is blocked. window.name keeps the choice in this tab.
      stored = window.name.replace(/^theme:/, '');
    }
    return stored === 'dark' || stored === 'light' ? stored : null;
  }

  function saveChoice(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      window.name = 'theme:' + theme;
    }
  }

  function getEffectiveTheme() {
    return choice || (darkQuery.matches ? 'dark' : 'light');
  }

  function applyTheme() {
    // Without a choice, the CSS media query follows the device setting.
    if (choice) {
      root.setAttribute('data-theme', choice);
    } else {
      root.removeAttribute('data-theme');
    }
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    btn.setAttribute('aria-label', getEffectiveTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }

  applyTheme();

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let fade = null;

  // Fade the page to the new theme. A browser without support changes it at once.
  // A scrolled page also changes at once, because Safari can show the fade at the wrong position.
  function fadeTheme() {
    if (!document.startViewTransition || reducedMotion.matches || window.scrollY >= 1) {
      applyTheme();
      return;
    }
    // With this class, the header fades with the page.
    root.classList.add('theme-fade');
    const current = document.startViewTransition(applyTheme);
    fade = current;
    // A quick second click skips the first fade, and the browser reports that here.
    current.ready.catch(function () {});
    current.finished.then(function () {
      if (fade === current) root.classList.remove('theme-fade');
    });
  }

  // Listen on the document, so the switch does not wait for other scripts.
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#theme-toggle')) return;
    choice = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
    saveChoice(choice);
    fadeTheme();
  });

  // Set the button label when the button exists.
  document.addEventListener('DOMContentLoaded', applyTheme);

  // Update the button label when the device setting changes.
  if (darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);

  function reloadChoice() {
    choice = readChoice();
    applyTheme();
  }

  // Sync across tabs
  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) reloadChoice();
  });

  // Back and Forward can restore an old copy of the page with the old theme.
  // pagereveal comes before the first frame. pageshow is for browsers without pagereveal.
  window.addEventListener('pagereveal', reloadChoice);
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) reloadChoice();
  });
})();
