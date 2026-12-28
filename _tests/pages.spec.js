// Checks on every page, in both themes.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { pages } = require('./site');

const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

for (const colorScheme of ['light', 'dark']) {
  for (const { url } of pages) {
    test(`${colorScheme} ${url}`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL, colorScheme, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(url, { waitUntil: 'networkidle' });

      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('main')).toHaveCount(1);

      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        // Do not compare with window.innerWidth. On a phone, it grows with content that is too wide.
        const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(contentWidth, `sideways scroll at ${width} px`).toBeLessThanOrEqual(width);
      }

      await page.evaluate(axe);
      const violations = await page.evaluate(async () => {
        const result = await window.axe.run(document, {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'],
          // Some posts skip a heading level in their own text.
          rules: { 'heading-order': { enabled: false } },
        });
        return result.violations.flatMap((rule) =>
          rule.nodes.map((node) => `${rule.id}: ${node.html.slice(0, 160)}`));
      });
      expect(violations).toEqual([]);
      expect(errors).toEqual([]);
      await context.close();
    });
  }
}
