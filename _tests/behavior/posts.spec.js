// The parts of a post: images, sections, animations, code and formulas.
const { test, expect } = require('@playwright/test');
const { posts } = require('../site');
const { mathPost } = require('./shared');

const codePost = posts.find((post) => post.html.includes('<pre'));

for (const { name, width, scale, copy } of [
  { name: 'phone', width: 390, scale: 3, copy: 1080 },
  // The text is 740 px wide here, so the copy of 720 px is too small.
  { name: 'small tablet', width: 770, scale: 1, copy: 1080 },
  { name: 'desktop', width: 1280, scale: 2, copy: 1400 },
]) {
  test(`post images load a copy that fits a ${name}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL, viewport: { width, height: 844 }, deviceScaleFactor: scale,
    });
    const page = await context.newPage();
    await page.goto('/travel/2026/12/24/new-paltz-way.html');
    const image = page.locator('.post-content img').first();
    await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
    expect(await image.evaluate((element) => element.currentSrc)).toContain(`/new-paltz-room-${copy}.webp`);
    await context.close();
  });
}

test('a large post image is as wide as the text on each screen', async ({ page }) => {
  await page.goto('/travel/2026/12/24/new-paltz-way.html');
  const image = page.locator('.post-content img').first();
  // The first two are a phone before and after a turn. The margins of the page change at 800 px.
  for (const width of [375, 667, 741, 770, 800, 801, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const text = await page.locator('.post-content').boundingBox();
    await expect.poll(async () => (await image.boundingBox()).width, `at ${width} px`).toBe(text.width);
  }
});

test('the list of sections in a long post opens and moves to a section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(posts.find(({ html }) => html.includes('class="post-contents"')).url);
  const list = page.getByRole('navigation', { name: 'On this page' });
  const link = list.getByRole('link').nth(1);
  await expect(link).toBeHidden();
  await list.locator('summary').click();
  await expect(link).toBeVisible();
  expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(32);
  const section = page.locator(await link.getAttribute('href'));
  await link.click();
  await expect.poll(async () => Math.abs((await section.boundingBox()).y)).toBeLessThan(5);
});

test('on a wide screen, the list of sections is open in the margin and stays there', async ({ page }) => {
  await page.setViewportSize({ width: 1240, height: 844 });
  await page.goto(posts.find(({ html }) => html.includes('class="post-contents"')).url);
  const link = page.getByRole('navigation', { name: 'On this page' }).getByRole('link').first();
  await expect(link).toBeVisible();
  const text = await page.locator('.post-content').boundingBox();
  const { x, width } = await link.boundingBox();
  expect(x).toBeGreaterThan(text.x + text.width);
  expect(x + width).toBeLessThan(1240);

  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect(link).toBeInViewport();

  // The list closes when the window becomes narrow, for example after a rotation.
  await page.setViewportSize({ width: 1000, height: 844 });
  await expect(link).toBeHidden();
});

test('on a wide screen, the list marks the section at the top of the screen', async ({ page }) => {
  // On this low screen, the longest list has its own scroll area.
  await page.setViewportSize({ width: 1240, height: 300 });
  const countLinks = ({ html }) => html.split('<nav class="post-contents"')[1]?.split('</nav>')[0].split('<li>').length ?? 0;
  const [post] = [...posts].sort((a, b) => countLinks(b) - countLinks(a));
  await page.goto(post.url);
  const list = page.getByRole('navigation', { name: 'On this page' });
  const marked = list.locator('[aria-current="location"]');
  const links = list.getByRole('link');
  await expect(marked).toHaveCount(0);

  for (let i = 0; i < await links.count(); i += 1) {
    const href = await links.nth(i).getAttribute('href');
    await page.evaluate((id) => document.getElementById(id).scrollIntoView(), href.slice(1));
    await expect(marked).toHaveAttribute('href', href);
    // Firefox can cut off a part of a pixel.
    await expect(marked).toBeInViewport({ ratio: 0.95 });
  }

  // The marked link is also in view after the list was closed.
  await list.locator('summary').evaluate((summary) => summary.click());
  await expect(marked).toBeHidden();
  await list.locator('summary').evaluate((summary) => summary.click());
  await expect(marked).toBeInViewport({ ratio: 0.95 });

  // At the top of the page, the list goes back to its start.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(marked).toHaveCount(0);
  await expect.poll(() => list.locator('details').evaluate((details) => details.scrollTop)).toBe(0);

  // At the end of the page, the mark is on the last section, also if it is not at the top.
  await page.setViewportSize({ width: 1240, height: 2400 });
  const last = await links.last().getAttribute('href');
  const toEnd = () => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await toEnd();
  await expect(marked).toHaveAttribute('href', last);

  // A click there marks the clicked section, until the reader scrolls away.
  const beforeLast = links.nth(-2);
  await beforeLast.click();
  await expect(marked).toHaveAttribute('href', await beforeLast.getAttribute('href'));
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(marked).toHaveCount(0);
  await toEnd();
  await expect(marked).toHaveAttribute('href', last);
  await page.setViewportSize({ width: 1240, height: 300 });

  // The closed list above the text has no mark.
  await page.evaluate(() => window.scrollTo(0, 3000));
  await expect(marked).toHaveCount(1);
  await page.setViewportSize({ width: 1000, height: 300 });
  await expect(marked).toHaveCount(0);
});

test.describe('animations', () => {
  const url = '/projects/2025/06/14/decoding-the-citys-pulse.html';
  const failPlay = (name) => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('', name));
  };

  test('open the video, not the GIF, from a link', async ({ request }) => {
    const html = await (await request.get(url)).text();
    expect(html.match(/<a href="[^"]+\.mp4"><video /g)).toHaveLength(2);
    expect(html).not.toMatch(/href="[^"]+\.gif"/);
  });

  test('stay still and get buttons if the reader wants less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    const video = page.locator('.post-content video').first();
    await expect(video).toHaveJSProperty('controls', true);
    await expect(video).toHaveJSProperty('paused', true);
    await expect(page.locator('.post-content a video')).toHaveCount(0);
  });

  test('get buttons if the browser blocks autoplay', async ({ page }) => {
    await page.addInitScript(failPlay, 'NotAllowedError');
    await page.goto(url);
    await expect(page.locator('.post-content video').first()).toHaveJSProperty('controls', true);
  });

  test('are GIFs if the browser cannot play the video', async ({ page }) => {
    await page.addInitScript(failPlay, 'NotSupportedError');
    await page.goto(url);
    await expect(page.locator('.post-content video')).toHaveCount(0);
    await expect(page.locator('.post-content a[href$="heatmap_by_hour.gif"] img[src$="heatmap_by_hour.gif"]')).toBeVisible();
  });
});

test('the copy button works when the browser blocks the clipboard', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new DOMException('', 'NotAllowedError')) },
    });
    document.execCommand = () => {
      window.copied = document.activeElement.value;
      return true;
    };
  });
  await page.goto(codePost.url);
  const button = page.locator('.copy-code-btn').first();
  await button.click();
  await expect(button).toHaveClass(/copied/);
  await expect(button).toBeFocused();
  expect((await page.evaluate(() => window.copied)).trim()).toBe((await page.locator('pre').first().innerText()).trim());
});

test('formulas render', async ({ page }) => {
  await page.goto(mathPost.url);
  await expect(page.locator('.katex').first()).toBeVisible();
  await expect(page.locator('.katex-error')).toHaveCount(0);
});
