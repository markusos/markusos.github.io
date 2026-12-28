(function () {
  var STORAGE_KEY = 'theme';
  var root = document.documentElement;
  var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  var choice = readChoice();

  function readChoice() {
    var stored = null;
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
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    btn.setAttribute('aria-label', getEffectiveTheme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }

  applyTheme();

  // Listen on the document, so the switch does not wait for other scripts.
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#theme-toggle')) return;
    choice = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
    saveChoice(choice);
    applyTheme();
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
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) reloadChoice();
  });
})();
