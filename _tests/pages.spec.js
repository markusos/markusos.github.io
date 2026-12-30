// Checks on every page, in both themes.
const { test, expect } = require('@playwright/test');
const { scan } = require('./accessibility');
const { pages } = require('./site');

// The phone also asks for less motion, so the scans see the videos with buttons there, and in a link on the desktop.
const devices = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' },
  desktop: { viewport: { width: 1280, height: 844 } },
};

// Open a dialog, scan it and close it.
async function scanDialog(page, button, dialog) {
  await page.locator(button).first().click();
  await expect(page.locator(dialog)).toBeVisible();
  // In the middle of an animation, a scan can see a wrong color.
  await page.locator(dialog).evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished)));
  const problems = await scan(page, dialog);
  await page.keyboard.press('Escape');
  await expect(page.locator(dialog)).toBeHidden();
  return problems;
}

for (const [device, options] of Object.entries(devices)) {
  for (const colorScheme of ['light', 'dark']) {
    for (const { url, html } of pages) {
      test(`${device} ${colorScheme} ${url}`, async ({ browser, baseURL }) => {
        const context = await browser.newContext({ baseURL, colorScheme, ...options });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(url, { waitUntil: 'networkidle' });

        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('main')).toHaveCount(1);

        if (device === 'phone') {
          for (const width of [390, 320]) {
            await page.setViewportSize({ width, height: 844 });
            // Do not compare with window.innerWidth. On a phone, it grows with content that is too wide.
            const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
            expect(contentWidth, `sideways scroll at ${width} px`).toBeLessThanOrEqual(width);
          }
        }

        expect(await scan(page), 'page').toEqual([]);
        expect(await scanDialog(page, '#menu-toggle', '#side-menu'), 'menu').toEqual([]);
        if (html.includes('class="post-contents"')) {
          // On the desktop, the list is already open.
          if (device === 'phone') await page.locator('.post-contents summary').click();
          await expect(page.locator('.post-contents a').first()).toBeVisible();
          expect(await scan(page, '.post-contents'), 'list of sections').toEqual([]);
        }
        if (html.includes('id="photo-viewer"')) {
          expect(await scanDialog(page, '.photo-grid a, .post-content a:has(> img)', '#photo-viewer'), 'photo viewer').toEqual([]);
        }
        if (url === '/search/') {
          for (const [query, text] of [['snowflake', /\d+ posts?/], ['zzzzzz', 'No results found']]) {
            await page.locator('#search-input').fill(query);
            await expect(page.locator('#search-results')).toContainText(text);
            expect(await scan(page), `search for "${query}"`).toEqual([]);
          }
        }

        expect(errors).toEqual([]);
        await context.close();
      });
    }
  }
}
