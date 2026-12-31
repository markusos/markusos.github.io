// The header buttons, the side menu, and the focus in the dialogs.
const { test, expect } = require('@playwright/test');
const { VIEWPORTS } = require('./shared');

for (const [size, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(size, () => {
    test.use({ viewport });

    test('the side menu opens, closes and returns the focus', async ({ page }) => {
      await page.goto('/about/');
      const toggle = page.locator('#menu-toggle');
      const menu = page.locator('#side-menu');
      await expect(menu).toBeHidden();

      await toggle.click();
      await expect(menu).toBeVisible();
      await expect.poll(async () => (await menu.boundingBox()).x).toBe(0);
      await expect(menu.locator('[aria-current="page"]')).toHaveText('About');

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(toggle).toBeFocused();

      await page.keyboard.press('Space');
      await expect(menu).toBeVisible();
      // There is no focus ring when the menu opens, but the Tab key shows it on the close button.
      await expect(menu).toBeFocused();
      await expect(menu).toHaveCSS('outline-style', 'none');
      const close = menu.getByRole('button', { name: 'Close menu' });
      await expect(close).toHaveCSS('outline-style', 'none');
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await expect(close).not.toHaveCSS('outline-style', 'none');
      await page.mouse.click(viewport.width - 10, 400);
      await expect(menu).toBeHidden();

      await toggle.click();
      await menu.getByRole('link', { name: 'Projects' }).click();
      await expect(page.locator('h1')).toHaveText('Projects');
    });
  });
}

test('header buttons are large enough for touch', async ({ page }) => {
  await page.goto('/');
  const sizes = await page.locator('.site-header .menu-button').evaluateAll(
    (buttons) => buttons.map((button) => Math.min(button.offsetWidth, button.offsetHeight)));
  expect(sizes.length).toBe(3);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
});

test('the menu and the photo viewer get the focus at once when they open', async ({ page, browserName }) => {
  await page.goto('/projects/2025/05/24/five-days-with-jules.html');
  for (const [name, opener] of [['side-menu', '#menu-toggle'], ['photo-viewer', '.post-content a:has(> img)']]) {
    const dialog = page.locator(`#${name}`);
    // The HTML standard does not allow "tabindex" on a dialog.
    await expect(dialog).not.toHaveAttribute('tabindex');
    await page.locator(opener).first().focus();
    await dialog.evaluate((element) => {
      window.focused = [];
      element.addEventListener('focusin', (event) => window.focused.push(event.target.id));
    });
    await page.keyboard.press('Enter');
    await expect(dialog).toBeFocused();
    // This Chromium version ignores "autofocus" on a dialog, so the script moves the focus a second time.
    if (browserName !== 'chromium') expect(await page.evaluate(() => window.focused)).toEqual([name]);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});

test('a browser without dialogs does not show the closed menu and the closed photo viewer', async ({ page }) => {
  await page.goto('/projects/2025/05/24/five-days-with-jules.html');
  // A dialog in another namespace is an unknown element, so the browser does not hide it by itself.
  const displays = await page.locator('dialog').evaluateAll((dialogs) => dialogs.map((dialog) => {
    const unknown = document.createElementNS('urn:unknown', 'dialog');
    unknown.append(...dialog.childNodes);
    dialog.replaceWith(unknown);
    return getComputedStyle(unknown).display;
  }));
  expect(displays).toEqual(['none', 'none']);
});

test('without JavaScript, the menu button leads to the footer links', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await page.locator('#menu-toggle').click();
  await expect(page).toHaveURL(/#site-links$/);
  await context.close();
});
