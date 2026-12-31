// The fades between pages, between themes and between the sections of a post.
const { test, expect } = require('@playwright/test');
const { posts } = require('../site');
const { DARK } = require('./shared');

test.describe('page transitions', () => {
  // Stop the transition halfway, so that a test can look at it.
  const stopHalfway = () => addEventListener('pagereveal', ({ viewTransition }) => {
    window.hasTransition = Boolean(viewTransition);
    if (!viewTransition) return;
    viewTransition.ready.then(() => {
      window.steps = document.getAnimations().filter(({ effect }) => effect.pseudoElement?.startsWith('::view-transition'));
      window.steps.forEach((step) => {
        step.pause();
        step.currentTime = 60;
      });
    });
  });

  // How much color a part of the page has, compared with the light background.
  // The edges of the letters can differ a little, but the sum drops if the part is pale or missing.
  const ink = async (page, clip) => {
    const image = (await page.screenshot({ clip })).toString('base64');
    return page.evaluate(async (source) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      // The background can differ by one step, so small differences do not count.
      return data.reduce((sum, value, i) => {
        const color = Math.abs(253 - value);
        return i % 4 === 3 || color < 5 ? sum : sum + color;
      }, 0);
    }, image);
  };

  test('the content fades in and the header stays still', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'This Firefox version has no transitions between pages.');
    await page.addInitScript(stopHalfway);
    await page.goto('/');
    await page.locator('.post-link').first().click();
    await page.waitForFunction(() => window.steps);
    const names = await page.evaluate(() => window.steps.map(({ effect, animationName }) => `${effect.pseudoElement} ${animationName}`));
    expect(names).toContain('::view-transition-new(root) page-in');

    const { width } = page.viewportSize();
    const topLine = { x: 0, y: 0, width, height: 5 };
    const header = { x: 0, y: 8, width, height: 50 };
    const halfway = [await ink(page, topLine), await ink(page, header)];
    await page.evaluate(() => window.steps.forEach((step) => step.finish()));
    await page.waitForFunction(() => !document.getAnimations().some(({ effect }) => effect.pseudoElement?.startsWith('::view-transition')));
    const after = [await ink(page, topLine), await ink(page, header)];

    for (const i of [0, 1]) {
      expect(after[i]).toBeGreaterThan(0);
      expect(halfway[i] / after[i]).toBeGreaterThan(0.9);
      expect(halfway[i] / after[i]).toBeLessThan(1.1);
    }
  });

  test('the theme switch fades the whole page', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    test.skip(!(await page.evaluate(() => 'startViewTransition' in document)), 'This browser has no view transitions.');
    await page.evaluate(() => {
      const start = document.startViewTransition.bind(document);
      window.fades = [];
      document.startViewTransition = (change) => {
        const transition = start(change);
        transition.ready.then(() => {
          window.fades.push(document.getAnimations().map(({ effect }) => effect.pseudoElement).filter(Boolean));
        }, () => {});
        return transition;
      };
    });
    const toggle = page.locator('#theme-toggle');
    await toggle.click();
    await expect(page.locator('body')).toHaveCSS('background-color', DARK);
    await expect(page.locator('html')).not.toHaveClass(/theme-fade/);
    const [parts] = await page.evaluate(() => window.fades);
    expect(parts).toContain('::view-transition-new(root)');
    expect(parts.filter((part) => /header|line/.test(part))).toEqual([]);

    // Two quick clicks end in the same theme.
    await toggle.evaluate((button) => {
      button.click();
      button.click();
    });
    await expect(page.locator('html')).not.toHaveClass(/theme-fade/);
    await expect(page.locator('body')).toHaveCSS('background-color', DARK);
    await expect(toggle).toHaveAttribute('aria-label', 'Switch to light mode');
    expect(errors).toEqual([]);
  });

  test('Back to a scrolled page shows it at once', async ({ page }) => {
    await page.addInitScript(() => addEventListener('pagereveal', ({ viewTransition }) => {
      window.result = 'no transition';
      viewTransition?.ready.then(() => { window.result = 'fade'; }, () => { window.result = 'skipped'; });
    }));
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(800);
    await page.locator('.post-link').nth(3).evaluate((link) => link.click());
    await page.waitForURL(/\.html$/);
    await page.waitForLoadState();
    await page.goBack();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(800);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.result)).not.toBe('fade');
  });

  test('a jump to a section fades and works like a usual link', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(posts.find(({ html }) => html.includes('class="post-contents"')).url);
    const link = page.locator('.post-contents a').nth(1);
    const href = await link.getAttribute('href');
    const text = page.locator('.post-content');
    const click = () => link.evaluate((element) => {
      element.click();
      return document.querySelector('.post-content').getAnimations().length;
    });

    expect(await click()).toBe(1);
    await expect.poll(async () => Math.abs((await page.locator(href).boundingBox()).y)).toBeLessThan(5);
    expect(new URL(page.url()).hash).toBe(href);
    await expect.poll(() => text.evaluate((element) => element.getAnimations().length)).toBe(0);
    await expect(text).toHaveCSS('opacity', '1');

    // Load the page again, because WebKit can apply the setting late on an open page.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    expect(await click()).toBe(0);
  });

  test('on a wide screen, a jump to a section scrolls there', async ({ page }) => {
    await page.setViewportSize({ width: 1240, height: 844 });
    await page.goto(posts.find(({ html }) => html.includes('class="post-contents"')).url);
    const link = page.locator('.post-contents a').nth(3);
    const href = await link.getAttribute('href');
    // This returns the number of different positions on the way to the section.
    const jump =() => link.evaluate(async (element) => {
      const heading = document.getElementById(element.hash.slice(1));
      window.scrollTo(0, 0);
      const positions = new Set();
      element.click();
      for (const start = performance.now(); performance.now() - start < 3000;) {
        await new Promise(requestAnimationFrame);
        positions.add(Math.round(window.scrollY));
        if (Math.abs(heading.getBoundingClientRect().top) < 2) break;
      }
      return positions.size;
    });

    expect(await jump()).toBeGreaterThan(3);
    expect(new URL(page.url()).hash).toBe(href);
    await expect(page.locator('.post-contents [aria-current]')).toHaveAttribute('href', href);
    // Other scrolls stay as usual.
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');

    // The timer of a first click does not stop the smooth scroll of a second one.
    const behavior = await link.evaluate(async (element) => {
      const wait = (time) => new Promise((resolve) => { setTimeout(resolve, time); });
      element.click();
      await wait(60);
      element.click();
      await wait(60);
      return document.documentElement.style.scrollBehavior;
    });
    expect(behavior).toBe('smooth');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    expect(await jump()).toBeLessThan(3);
  });

  test('there is no transition with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(stopHalfway);
    await page.goto('/');
    await page.locator('.post-link').first().click();
    await expect(page.locator('.post-title, h1').first()).toBeVisible();
    await page.waitForURL(/\.html$/);
    expect(await page.evaluate(() => window.hasTransition ?? false)).toBe(false);

    // The theme changes in the click itself.
    const theme = await page.locator('#theme-toggle').evaluate((button) => {
      button.click();
      return document.documentElement.dataset.theme;
    });
    expect(theme).toBe('dark');
  });
});
