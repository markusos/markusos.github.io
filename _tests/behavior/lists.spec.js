// The lists of posts, the page numbers and the tags.
const { test, expect } = require('@playwright/test');
const { VIEWPORTS } = require('./shared');

for (const [size, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(size, () => {
    test.use({ viewport });

    test('lists show date, title, tags and excerpt in this order', async ({ page }) => {
      for (const url of ['/', '/projects/', '/tags/dev/']) {
        await page.goto(url);
        const wrong = await page.locator('.post-list > li').evaluateAll((items) => items.filter((item) => {
          const parts = [
            item.querySelector('.post-date'),
            item.querySelector('.post-link'),
            item.querySelector('.tags'),
            item.querySelector(':scope > p'),
          ];
          if (!parts[0] || !parts[1] || !parts[3]) return true;
          const boxes = parts.filter(Boolean).map((part) => part.getBoundingClientRect());
          return boxes.some((box, i) => i > 0 && box.top < boxes[i - 1].bottom - 3);
        }).map((item) => item.textContent.trim().slice(0, 60)));
        expect(wrong, url).toEqual([]);
        expect(await page.locator('.post-list > li').count()).toBeGreaterThan(0);
      }
    });

    test('the tag cloud is sorted, readable and has no overlap', async ({ page }) => {
      await page.goto('/tags/');
      const tags = await page.locator('.cloud a').evaluateAll((links) => links.map((link) => {
        const { left, right, top, bottom } = link.getBoundingClientRect();
        return { name: link.firstChild.textContent.trim(), left, right, top, bottom,
          size: parseFloat(getComputedStyle(link).fontSize) };
      }));
      expect(tags.length).toBeGreaterThan(1);
      const names = tags.map((tag) => tag.name);
      expect(names).toEqual([...names].sort());
      expect(Math.min(...tags.map((tag) => tag.size))).toBeGreaterThanOrEqual(16);
      const overlaps = tags.flatMap((a, i) => tags.slice(i + 1)
        .filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
        .map((b) => `${a.name} and ${b.name}`));
      expect(overlaps).toEqual([]);
    });
  });
}

test('each blog page shows the introduction, and later pages show their number', async ({ page }) => {
  await page.goto('/');
  const intro = await page.locator('.intro').textContent();
  await expect(page.locator('.page-indicator')).toHaveCount(0);
  await expect(page).toHaveTitle('Markus Östberg');
  await page.goto('/page/2/');
  await expect(page.locator('.intro')).toHaveText(intro);
  await expect(page.locator('.page-indicator')).toHaveText(/^Page 2 of \d+$/);
  await expect(page).toHaveTitle('Markus Östberg, page 2');
});

test('the page arrows have a label and a tooltip', async ({ page }) => {
  await page.goto('/page/2/');
  const pages = page.getByRole('navigation', { name: 'Pages' });
  for (const [name, arrow, url] of [['Newer posts', '«', '/'], ['Older posts', '»', '/page/3/']]) {
    const link = pages.getByRole('link', { name, exact: true });
    await expect(link).toHaveText(arrow);
    await expect(link).toHaveAttribute('title', name);
    await expect(link).toHaveAttribute('href', url);
  }
});

test('tag links are large enough for touch on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const heights = await page.locator('.tags a').evaluateAll((links) => links.map((link) => link.offsetHeight));
  expect(heights.length).toBeGreaterThan(0);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(32);
});
