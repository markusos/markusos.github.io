// The light and the dark theme.
const { test, expect } = require('@playwright/test');
const { DARK, LIGHT, mathPost } = require('./shared');

test.describe('theme', () => {
  test.use({ colorScheme: 'dark' });

  test('the choice stays when the page changes', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toHaveCSS('background-color', DARK);
    await page.locator('#theme-toggle').click();
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT);
    await page.goto('/about/');
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT);
    await expect(page.locator('#theme-toggle')).toHaveAttribute('aria-label', 'Switch to dark mode');
  });

  test('the light theme opts out of Safari Adaptive Dark Mode', async ({ page }) => {
    await page.goto('/');
    const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
    expect(await scheme()).toBe('dark');
    await page.locator('#theme-toggle').click();
    // Browsers report "only light" or "light only".
    await expect.poll(async () => (await scheme()).split(' ').sort()).toEqual(['light', 'only']);
  });

  test('the page follows the device until the visitor chooses', async ({ page }) => {
    await page.goto('/');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT);
    await page.locator('#theme-toggle').click();
    await expect(page.locator('body')).toHaveCSS('background-color', DARK);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('body')).toHaveCSS('background-color', DARK);
  });

  test('an old copy of the page gets the new theme before its first frame', async ({ page }) => {
    await page.goto('/');
    // The test browsers do not keep old copies, so send the events that Back sends to one.
    for (const [type, theme] of [['pagereveal', 'light'], ['pageshow', 'dark']]) {
      const applied = await page.evaluate(([type, theme]) => {
        localStorage.setItem('theme', theme);
        window.dispatchEvent(type === 'pageshow' ? new PageTransitionEvent(type, { persisted: true }) : new Event(type));
        return document.documentElement.dataset.theme;
      }, [type, theme]);
      expect(applied, type).toBe(theme);
    }
  });

  test('the choice stays when the browser blocks storage', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('denied', 'SecurityError'); },
    }));
    await page.goto('/');
    await page.locator('#theme-toggle').click();
    await page.goto('/about/');
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT);
  });

  test('the switch and the menu do not wait for KaTeX', async ({ page }) => {
    // Never answer, like a CDN that hangs.
    await page.route('**/cdn.jsdelivr.net/**', () => {});
    await page.goto(mathPost.url, { waitUntil: 'commit' });
    await page.locator('#theme-toggle').click();
    await expect(page.locator('body')).toHaveCSS('background-color', LIGHT);
    await expect(page.locator('#menu-toggle')).toHaveAttribute('role', 'button');
    await page.locator('#menu-toggle').click();
    await expect(page.locator('#side-menu')).toBeVisible();
  });
});
