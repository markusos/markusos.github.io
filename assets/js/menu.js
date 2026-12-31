(function () {
  const toggle = document.getElementById('menu-toggle');
  const menu = document.getElementById('side-menu');

  // Without dialog support, the toggle stays a plain link to the footer links.
  if (!toggle || !menu || typeof menu.showModal !== 'function') return;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  toggle.setAttribute('role', 'button');
  toggle.setAttribute('aria-haspopup', 'dialog');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Open menu');

  function openMenu() {
    if (menu.open) return;
    menu.classList.remove('closing');
    menu.showModal();
    // The menu has "autofocus", so the browser does not show a focus ring on the close button.
    // Chromium ignores "autofocus" on a dialog and selects the button, so move the focus here too.
    menu.focus();
    root.classList.add('dialog-open');
    toggle.setAttribute('aria-expanded', 'true');
  }

  function closeMenu() {
    if (!menu.open || menu.classList.contains('closing')) return;
    if (reducedMotion.matches) {
      menu.close();
      return;
    }
    menu.classList.add('closing');
    // Close the menu even if the browser does not report the animation end.
    setTimeout(finishClose, 300);
  }

  function finishClose() {
    if (menu.open && menu.classList.contains('closing')) menu.close();
  }

  toggle.addEventListener('click', function (e) {
    e.preventDefault();
    openMenu();
  });

  // A link does not react to Space, but a button must.
  toggle.addEventListener('keydown', function (e) {
    if (e.key === ' ') {
      e.preventDefault();
      openMenu();
    }
  });

  menu.querySelector('.side-menu-close').addEventListener('click', closeMenu);

  // The panel fills the dialog, so a click on the dialog itself is on the backdrop.
  menu.addEventListener('click', function (e) {
    if (e.target === menu) closeMenu();
  });

  // Escape
  menu.addEventListener('cancel', function (e) {
    e.preventDefault();
    closeMenu();
  });

  menu.addEventListener('animationend', function (e) {
    if (e.target === menu) finishClose();
  });

  menu.addEventListener('close', function () {
    menu.classList.remove('closing');
    root.classList.remove('dialog-open');
    toggle.setAttribute('aria-expanded', 'false');
  });

  // The browser can restore a page with the menu open after Back.
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && menu.open) menu.close();
  });
})();
