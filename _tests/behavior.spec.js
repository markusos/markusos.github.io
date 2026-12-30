// Checks on what visitors can do, in each browser.
const { test, expect } = require('@playwright/test');
const { pages, posts } = require('./site');

const LIGHT = 'rgb(253, 253, 253)';
const DARK = 'rgb(30, 30, 30)';
const mathPost = posts.find((post) => post.html.includes('/dist/katex.min.js'));
const codePost = posts.find((post) => post.html.includes('<pre'));
// The newest year can have few photos, so use the page with the most photos.
const countPhotos = ({ html }) => html.split('<a href="/assets/').length - 1;
const [photoPage] = pages.filter(({ url }) => url.startsWith('/photos/')).sort((a, b) => countPhotos(b) - countPhotos(a));

for (const [size, viewport] of Object.entries({
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 900 },
})) {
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

for (const { name, width, scale, copy } of [
  { name: 'phone', width: 390, scale: 3, copy: 1080 },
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

test('the photo grid loads small copies on a phone, and the viewer loads a large one', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const page = await context.newPage();
  await page.goto(photoPage.url);
  const width = (image) => image.evaluate((element) => Number(element.currentSrc.match(/-(\d+)\.webp$/)?.[1]));
  for (const image of await page.locator('.photo-grid img[srcset]').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element) => element.complete && element.currentSrc !== '')).toBe(true);
    const { width: shown } = await image.boundingBox();
    const copy = await width(image);
    expect(copy).toBeLessThanOrEqual(720);
    expect(copy, 'The copy is not sharp').toBeGreaterThanOrEqual(shown * 1.9);
  }
  await page.locator('.photo-grid a:has(img[srcset])').first().click();
  const large = page.locator('#photo-viewer img[srcset]').first();
  await expect.poll(() => width(large)).toBeGreaterThanOrEqual(1080);
  await context.close();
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

test.describe('photo viewer', () => {
  const position = (page) => page.locator('.photo-slides').evaluate((slides) => slides.scrollLeft / slides.clientWidth);

  test('opens the selected photo, moves with the keys, and closes', async ({ page }) => {
    await page.goto(photoPage.url);
    const second = page.locator('.photo-grid a').nth(1);
    await second.click();
    const viewer = page.getByRole('dialog', { name: 'Photo viewer' });
    await expect(viewer).toBeVisible();
    await expect.poll(() => position(page)).toBe(1);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => position(page)).toBe(2);
    await viewer.getByRole('button', { name: 'Previous photo' }).click();
    await expect.poll(() => position(page)).toBe(1);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => position(page)).toBe(0);
    await expect(viewer.locator('.photo-previous')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(second).toBeFocused();
  });

  test('moves one photo for each key press, also after a button becomes disabled', async ({ page }) => {
    await page.goto(photoPage.url);
    await page.locator('.photo-grid a').nth(1).click();
    await page.locator('.photo-previous').click();
    await expect(page.locator('.photo-previous')).toBeDisabled();
    await expect.poll(() => position(page)).toBe(0);
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');
    await expect.poll(() => position(page)).toBe(4);
  });

  test('moves on from the photo that a swipe shows', async ({ page }) => {
    await page.goto(photoPage.url);
    await page.locator('.photo-grid a').first().click();
    // Scroll without the buttons and the keys, like a swipe. The viewer needs 10 frames to find the end of the scroll.
    await page.locator('.photo-slides').evaluate(async (slides) => {
      const scrolled = new Promise((resolve) => { slides.addEventListener('scroll', resolve, { once: true }); });
      slides.scrollTo({ left: 2 * slides.clientWidth, behavior: 'instant' });
      await scrolled;
      for (let i = 0; i < 20; i += 1) await new Promise(requestAnimationFrame);
    });
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => position(page)).toBe(3);
  });

  test('opens each image of a post, with and without a link in the text', async ({ page }) => {
    await page.goto('/projects/2025/05/24/five-days-with-jules.html');
    const images = page.locator('.post-content a > img');
    await expect(images).toHaveCount(3);
    const viewer = page.getByRole('dialog', { name: 'Image viewer' });
    const fullSize = viewer.getByRole('link', { name: 'Open full size' });

    // The robot has no link in the text, so the script adds it. Open it with the keyboard.
    await images.first().locator('..').focus();
    await page.keyboard.press('Enter');
    await expect(viewer).toBeVisible();
    // There is no focus ring around the whole screen.
    await expect(viewer).toBeFocused();
    await expect(viewer).toHaveCSS('outline-style', 'none');
    await expect(viewer.locator('.photo-slides')).toHaveCSS('outline-style', 'none');
    await expect(fullSize).toHaveAttribute('href', /\/assets\/robot-jules\.png$/);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => position(page)).toBe(1);
    await expect(fullSize).toHaveAttribute('href', /\/assets\/jules_timeout\.png$/);

    // A click beside the image closes the viewer, and a click on it does not.
    await viewer.locator('img').nth(1).click();
    await expect(viewer).toBeVisible();
    await page.mouse.click(5, 300);
    await expect(viewer).toBeHidden();
    await expect(images.first().locator('..')).toBeFocused();
  });

  test('stays open after a click on the description or a selection of its text', async ({ page }) => {
    await page.goto('/projects/2025/05/24/five-days-with-jules.html');
    await page.locator('.post-content a > img').first().click();
    const viewer = page.locator('#photo-viewer');
    const caption = viewer.locator('figcaption').first();
    await caption.click();
    await expect(viewer).toBeVisible();

    // Select text and release the mouse button beside the description.
    const { x, y, width } = await caption.boundingBox();
    await page.mouse.move(x + width / 2, y + 14);
    await page.mouse.down();
    await page.mouse.move(5, y + 14, { steps: 5 });
    await page.mouse.up();
    expect(await page.evaluate(() => window.getSelection().toString())).not.toBe('');
    await expect(viewer).toBeVisible();

    // The next click beside the image removes the selection and closes the viewer.
    await page.mouse.click(5, 300);
    await expect(viewer).toBeHidden();
  });

  test('loads the largest file that the screen can use', async ({ browser, baseURL }) => {
    const post = '/projects/2025/05/24/five-days-with-jules.html';
    for (const [url, name, width, height, deviceScaleFactor, file] of [
      [post, 'jules', 1280, 844, 2, 'jules.png'],
      [post, 'jules', 390, 844, 3, 'jules-1400.webp'],
      [post, 'jules', 390, 844, 1, 'jules-480.webp'],
      // The height of the screen limits the width of the image.
      [post, 'jules', 1280, 400, 2, 'jules-1400.webp'],
      // The original has the same width as the largest copy.
      [post, 'robot-jules', 2560, 1440, 2, 'robot-jules-1400.webp'],
      ['/photos/2025/', 'cabin', 2560, 1440, 2, 'cabin-1200.webp'],
    ]) {
      const context = await browser.newContext({ baseURL, viewport: { width, height }, deviceScaleFactor });
      const page = await context.newPage();
      await page.goto(url);
      const link = page.locator(`:is(.photo-grid, .post-content) a[href*="/assets/${name}."]`);
      await link.scrollIntoViewIfNeeded();
      await expect.poll(() => link.locator('img').evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
      await link.evaluate((element) => element.click());
      const image = page.locator(`.photo-viewer img[src*="/${name}."]`);
      await expect.poll(() => image.evaluate((element) => element.currentSrc.split('/').pop())).toBe(file);
      await context.close();
    }
  });

  test('shows the description below each image, and the title above it on the photos page', async ({ page }) => {
    for (const { url } of [photoPage, ...posts.filter(({ html }) => html.includes('id="photo-viewer"'))]) {
      await page.goto(url);
      await page.locator('.photo-grid a, .post-content a:has(> img)').first().click();
      const slides = await page.locator('.photo-viewer figure').evaluateAll((figures) => figures.map((figure) => ({
        alt: figure.firstChild.alt || figure.firstChild.getAttribute('aria-label'),
        text: figure.querySelector('figcaption span').textContent,
        title: figure.querySelector('figcaption strong')?.textContent,
      })));
      for (const { alt, text, title } of slides) {
        expect(alt, url).toBeTruthy();
        expect(text).toBe(alt);
        expect(Boolean(title)).toBe(url === photoPage.url);
      }
    }
  });

  test('keeps a long description away from the link to the file', async ({ page }) => {
    for (const viewport of [{ width: 320, height: 640 }, { width: 1280, height: 720 }]) {
      await page.setViewportSize(viewport);
      await page.goto(posts.find(({ html }) => html.includes('/assets/AWS_setup.png')).url);
      await page.locator('.post-content a:has(> .diagram)').evaluate((link) => link.click());
      const box = (selector) => page.locator(selector).last().boundingBox();
      await expect.poll(async () => (await box('.photo-viewer .diagram')).height).toBeGreaterThan(200);
      const caption = await box('.photo-viewer figcaption');
      const link = await box('.photo-full-size');
      expect(caption.y + caption.height).toBeLessThanOrEqual(link.y);
    }
  });

  test('shows a usable image on a very low screen, and the slide scrolls to the end of the description', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    for (const url of [photoPage.url, posts.find(({ html }) => html.includes('/assets/AWS_setup.png')).url]) {
      await page.goto(url);
      await page.locator('.photo-grid a, .post-content a:has(> .diagram)').first().evaluate((link) => link.click());
      const slide = page.locator('.photo-viewer figure').nth(url === photoPage.url ? 0 : 1);
      await expect.poll(async () => (await slide.locator('img').boundingBox()).height).toBeGreaterThanOrEqual(136);
      expect((await slide.locator('img').boundingBox()).y).toBeGreaterThanOrEqual(0);
      const link = page.locator('.photo-full-size');
      const end = await link.count() ? (await link.boundingBox()).y : 256;
      const captionEnd = async () => {
        const { y, height } = await slide.locator('figcaption').boundingBox();
        return y + height;
      };
      // The keyboard scrolls the slide to its end and back to its start.
      expect(await captionEnd()).toBeGreaterThan(end);
      for (let i = 0; i < 20; i += 1) await page.keyboard.press('ArrowDown');
      await expect.poll(captionEnd).toBeLessThanOrEqual(end);
      for (let i = 0; i < 20; i += 1) await page.keyboard.press('ArrowUp');
      await expect.poll(() => slide.evaluate((figure) => figure.scrollTop)).toBe(0);
    }
  });

  test('shows a diagram at its real size, with space around it', async ({ page }) => {
    for (const [width, shown] of [[1280, 565], [390, 366]]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(posts.find(({ html }) => html.includes('/assets/AWS_setup.png')).url);
      await page.locator('.post-content .diagram').evaluate((image) => image.parentElement.click());
      const diagram = page.locator('.photo-viewer .diagram');
      await expect(diagram).toHaveCSS('padding', '12px');
      await expect.poll(async () => Math.round((await diagram.boundingBox()).width) - 24).toBe(shown);
    }
  });

  test('shows a small image at two times its size', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(posts.find((post) => post.html.includes('class="app-grid"')).url);
    await page.locator('.app-grid a').first().click();
    const image = page.locator('.photo-viewer img[src$="stock.gif"]');
    await expect.poll(async () => (await image.boundingBox()).width).toBe(480);
  });

  test('shows an SVG larger than in the post', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(posts.find(({ html }) => html.includes('/assets/mcp.svg')).url);
    await page.locator('.post-content a[href$="mcp.svg"]').evaluate((link) => link.click());
    const image = page.locator('.photo-viewer img[src$="mcp.svg"]');
    await expect.poll(async () => Math.round((await image.boundingBox()).width)).toBe(1280);
  });

  test('closes after a click just beside a high SVG in a low window', async ({ page }) => {
    for (const viewport of [{ width: 1280, height: 500 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await page.goto(posts.find(({ html }) => html.includes('/assets/sitemap.svg')).url);
      const link = page.locator('.post-content a[href$="sitemap.svg"]');
      const ratio = await link.locator('img').evaluate((image) => image.getAttribute('width') / image.getAttribute('height'));
      await link.evaluate((element) => element.click());
      const viewer = page.locator('#photo-viewer');
      const image = viewer.locator('img[src$="sitemap.svg"]');
      // The box around the picture has no empty space at its sides.
      await expect.poll(async () => {
        const { width, height } = await image.boundingBox();
        return Math.abs(width - height * ratio);
      }).toBeLessThan(1);

      const { x, y, width, height } = await image.boundingBox();
      await page.mouse.click(x + 3, y + height / 2);
      await expect(viewer).toBeVisible();
      await page.mouse.click(x + width + 3, y + height / 2);
      await expect(viewer).toBeHidden();
    }
  });

  test('shows a video of a post, but only if it plays by itself', async ({ page }) => {
    const url = '/projects/2025/06/14/decoding-the-citys-pulse.html';
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url);
    await page.locator('.post-content a > img').first().click();
    await expect(page.locator('.photo-viewer figure')).toHaveCount(1);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // This browser may not have the video format, so do not let the page change the video.
    await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
    await page.goto(url);
    await page.locator('.post-content a > video').first().click();
    await expect(page.locator('.photo-viewer figure')).toHaveCount(3);
    await expect(page.locator('.photo-viewer video').first()).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(page.locator('.photo-viewer video')).toHaveCount(0);
  });

  test('blurs the page behind it, in the color of the theme', async ({ page }) => {
    for (const [colorScheme, color] of [['light', 'rgba(253, 253, 253, 0.5)'], ['dark', 'rgba(30, 30, 30, 0.5)']]) {
      await page.emulateMedia({ colorScheme });
      await page.goto(photoPage.url);
      await page.locator('.photo-grid a').first().click();
      await expect(page.locator('#photo-viewer')).toHaveCSS('background-color', color);
      await expect(page.locator('.wrapper')).toHaveCSS('filter', 'blur(12px)');
      await page.keyboard.press('Escape');
      await expect(page.locator('.wrapper')).toHaveCSS('filter', 'none');
    }
  });

  test('fades in and out, but not with reduced motion', async ({ page }) => {
    // Record the duration of each fade of the viewer.
    await page.addInitScript(() => {
      window.fades = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        if (this.id === 'photo-viewer') window.fades.push([frames.opacity.join(' to '), options.duration]);
        return animate.call(this, frames, options);
      };
    });
    for (const [reducedMotion, duration] of [['no-preference', 150], ['reduce', 0]]) {
      await page.emulateMedia({ reducedMotion });
      await page.goto(photoPage.url);
      const viewer = page.locator('#photo-viewer');
      // The viewer must open again after it closes.
      for (let i = 0; i < 2; i += 1) {
        await page.locator('.photo-grid a').first().click();
        await expect(viewer).toHaveCSS('opacity', '1');
        await page.keyboard.press('Escape');
        await expect(viewer).toBeHidden();
      }
      const fades = [['0 to 1', duration], ['1 to 0', duration]];
      expect(await page.evaluate(() => window.fades)).toEqual([...fades, ...fades]);
      // The blur of the page has the same duration.
      await expect(page.locator('.wrapper')).toHaveCSS('transition-duration', `${duration / 1000}s`);
    }
  });

  test('fades out from its current opacity', async ({ page }) => {
    await page.goto(photoPage.url);
    await page.locator('.photo-grid a').first().click();
    const [before, start] = await page.locator('#photo-viewer').evaluate((viewer) => {
      // Stop in the middle of the fade-in, and close the viewer there.
      const [fadeIn] = viewer.getAnimations();
      fadeIn.pause();
      fadeIn.currentTime = 50;
      const { opacity } = getComputedStyle(viewer);
      viewer.querySelector('.photo-close').click();
      return [opacity, viewer.getAnimations().at(-1).effect.getKeyframes()[0].opacity].map(Number);
    });
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(1);
    expect(start).toBeCloseTo(before, 3);
    await expect(page.locator('#photo-viewer')).toBeHidden();
  });

  test('stays open if the reader opens it again during the fade-out', async ({ page }) => {
    await page.goto(photoPage.url);
    await page.locator('.photo-grid a').first().click();
    const viewer = page.locator('#photo-viewer');
    await expect(viewer).toHaveCSS('opacity', '1');
    const open = await viewer.evaluate(async (dialog) => {
      const closed = new Promise((resolve) => { dialog.addEventListener('close', resolve, { once: true }); });
      dialog.querySelector('.photo-close').click();
      // In Chromium, a second Escape closes the dialog like this.
      dialog.close();
      await closed;
      document.querySelector('.photo-grid a').click();
      // Wait until the first fade-out would end.
      await new Promise((resolve) => { setTimeout(resolve, 300); });
      return dialog.open;
    });
    expect(open).toBe(true);
    await expect(viewer).toHaveCSS('opacity', '1');
    await expect(page.locator('.wrapper')).toHaveCSS('filter', 'blur(12px)');
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
  });

  test('shows a diagram in dark colors in the dark theme', async ({ page }) => {
    for (const [colorScheme, filter] of [['light', 'none'], ['dark', 'invert(1) hue-rotate(180deg)']]) {
      await page.emulateMedia({ colorScheme });
      await page.goto(posts.find(({ html }) => html.includes('/assets/AWS_setup.png')).url);
      const diagram = page.locator('.post-content .diagram');
      await expect(diagram).toHaveCSS('filter', filter);
      await diagram.evaluate((image) => image.parentElement.click());
      await expect(page.locator('.photo-viewer .diagram')).toHaveCSS('filter', filter);
    }
  });

  test('is not in a post without images', async () => {
    for (const { html } of posts) {
      expect(html.includes('id="photo-viewer"')).toBe(/<article[^]*<(img|video) [^]*<\/article>/.test(html));
    }
  });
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

test('without JavaScript, the menu button leads to the footer links', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await page.locator('#menu-toggle').click();
  await expect(page).toHaveURL(/#site-links$/);
  await context.close();
});

test('search shows suggestions, results and an empty state', async ({ page }) => {
  await page.goto('/search/', { waitUntil: 'networkidle' });
  const input = page.locator('#search-input');
  const suggestions = page.locator('#search-suggestions');
  const results = page.locator('#search-results');
  await expect(suggestions).toBeVisible();

  await input.fill('snowflake');
  await expect(results.locator('li').first()).toBeVisible();
  await expect(suggestions).toBeHidden();

  await input.fill('zzzzzz');
  await expect(results).toContainText('No results found');

  await input.fill('');
  await expect(suggestions).toBeVisible();
  await expect(results).toBeEmpty();
});

test.describe('search', () => {
  // The titles of the results for a query.
  const search = async (page, query) => {
    await page.goto('/search/', { waitUntil: 'networkidle' });
    await page.locator('#search-input').fill(query);
    const titles = page.locator('#search-results .post-link');
    await expect(titles.first(), query).toBeVisible();
    return titles.allTextContents();
  };

  for (const [name, query, simple] of [
    ['a word that no post has', 'snowflake zzzzzz', 'snowflake'],
    ['spaces around a word', ' snowflake  ', 'snowflake'],
    ['the characters that split words in the index', 'tf-idf', 'tf idf'],
    ['a single letter next to a longer word', "kublet's", 'kublet'],
    ['stop words next to another word', 'it’s a snowflake', 'snowflake'],
    ['characters that are not in the list of split characters', '<snowflake>', 'snowflake'],
  ]) {
    test(`ignores ${name}`, async ({ page }) => {
      expect(await search(page, query)).toEqual(await search(page, simple));
    });
  }

  test('shows posts for a stop word that is the start of another word', async ({ page }) => {
    // The visitor can type "do" on the way to "docker".
    expect(await search(page, 'do')).not.toHaveLength(0);
  });

  test('shows posts for a term that each post has', async ({ page }) => {
    // Each post has a word that starts with "e".
    expect(await search(page, 'e')).toHaveLength(10);
    await expect(page.getByRole('status')).toHaveText(`Showing 10 of ${posts.length} posts`);
  });

  // These tests use their own small index, so that new posts do not change the results.
  const searchIn = async (page, index, query) => {
    const json = index.map((post) => ({ date: 'Jan 1, 2026', tags: [], url: '/', excerpt: '', ...post }));
    await page.route('**/search_index.json?v=*', (route) => route.fulfill({ json }));
    return search(page, query);
  };

  test('shows posts that match more terms first', async ({ page }) => {
    const index = [
      { title: 'One term', keywords: { search: 90 } },
      { title: 'Both terms', keywords: { vector: 1, search: 1 } },
      { title: 'No term', keywords: { travel: 1 } },
    ];
    expect(await searchIn(page, index, 'vector search')).toEqual(['Both terms', 'One term']);
  });

  test('gives more weight to the title and the tags', async ({ page }) => {
    const index = [
      { title: 'Text', keywords: { python: 5 } },
      { title: 'Tag', tags: ['Python'], keywords: { python: 1 } },
      { title: 'Python title', keywords: { python: 2 } },
      { title: 'Other', keywords: { travel: 1 } },
    ];
    expect(await searchIn(page, index, 'python')).toEqual(['Python title', 'Tag', 'Text']);
  });

  test('finds a tag that is a stop word', async ({ page }) => {
    const index = [
      { title: 'Tagged', tags: ['Work'], keywords: { php: 1 } },
      { title: 'Other', keywords: { travel: 1 } },
    ];
    expect(await searchIn(page, index, 'work')).toEqual(['Tagged']);
    await expect(page.getByRole('status')).toHaveText('1 post');
  });

  test('counts a repeated term one time', async ({ page }) => {
    const index = [
      { title: 'Docker', keywords: { docker: 3 } },
      { title: 'PHP', keywords: { php: 2 } },
      { title: 'Other', keywords: { travel: 1 } },
    ];
    expect(await searchIn(page, index, 'php php docker')).toEqual(['Docker', 'PHP']);
  });

  for (const query of ['cafe', 'café', 'café']) {
    test(`finds a word with an accent for ${JSON.stringify(query)} with ${query.length} characters`, async ({ page }) => {
      const index = [{ title: 'Match', keywords: { 'café': 1 } }, { title: 'Other', keywords: { travel: 1 } }];
      expect(await searchIn(page, index, query)).toEqual(['Match']);
    });
  }

  test('finds other forms of a word in the text and in the title', async ({ page }) => {
    const index = [
      { title: 'A web scraper', keywords: { scrape: 1 } },
      { title: 'Catskill', keywords: { travel: 1 } },
    ];
    expect(await searchIn(page, index, 'scraping')).toEqual(['A web scraper']);
    expect(await searchIn(page, index, 'catskills')).toEqual(['Catskill']);
  });

  test('stems words like the official Snowball stemmer', async ({ page }) => {
    // Almost every rule and exception in stemmer.js needs one of these words.
    // The stems come from the word list in snowballstem/snowball-data.
    const stems = {
      usefulness: 'use', actively: 'activ', notification: 'notif', pasted: 'paste', illnesses: 'ill',
      excellency: 'excel', animalized: 'anim', generative: 'generat', yes: 'yes', tied: 'tie', animated: 'anim',
      playfully: 'play', delivered: 'deliv', incredibly: 'incred', specifically: 'specif', elegancy: 'eleg',
      amorously: 'amor', temporizer: 'tempor', amicability: 'amic', opinionative: 'opinion', sky: 'sky', bed: 'bed',
      news: 'news', feed: 'feed', early: 'earli', atlas: 'atlas', boxes: 'box', lying: 'lie', added: 'add',
      newly: 'newli', fitted: 'fit', ability: 'abil', edition: 'edit', evening: 'evening', digging: 'dig',
      running: 'run', dropped: 'drop', document: 'document', existent: 'exist', organize: 'organiz',
      internal: 'internal', embedded: 'embed', stemming: 'stem', occurred: 'occur', endlessly: 'endless',
      assistant: 'assist', mechanism: 'mechan', community: 'communiti', emergency: 'emergenc', skis: 'ski',
      idly: 'idl', ugly: 'ugli', only: 'onli', howe: 'howe', bias: 'bias', dyed: 'dy', skies: 'sky', andes: 'andes',
      gently: 'gentl', singly: 'singl', cosmos: 'cosmos', orator: 'orat', exceed: 'exceed', inning: 'inning',
      outing: 'outing', bobbed: 'bob', daffed: 'daf', analogy: 'analog', arsenal: 'arsenal', lateral: 'lateral',
      proceed: 'proceed', succeed: 'succeed', canning: 'canning', herring: 'herring', earring: 'earring',
      fluently: 'fluentli', pedagogy: 'pedagogi', geologist: 'geolog', universal: 'universal', liberalism: 'liber',
      comicality: 'comic', inactivity: 'inact', elasticity: 'elast', educational: 'educ', civilization: 'civil',
      disagreement: 'disagr', gas: 'gas', gaps: 'gap', status: 'status', be: 'be',
    };
    await page.goto('/search/');
    expect(await page.evaluate((words) => words.map((word) => [word, window.stem(word)]), Object.keys(stems)))
      .toEqual(Object.entries(stems));
  });

  test('announces the number of posts and not the cards', async ({ page }) => {
    await search(page, 'snowflake');
    await expect(page.getByRole('status')).toHaveText(/^(Showing 10 of )?\d+ posts?$/);
    await expect(page.locator('[aria-live] .post-link, [role="status"] .post-link')).toHaveCount(0);
  });
});

test('search tells the visitor when the index does not load', async ({ page }) => {
  await page.route('**/search_index.json?v=*', (route) => route.fulfill({ status: 404, body: 'Not found' }));
  await page.goto('/search/');
  await expect(page.locator('#search-results')).toHaveText('Search is not available.');
});

test('a post links to its neighbors and to related posts', async ({ page }) => {
  await page.goto('/');
  const urls = await page.locator('.post-link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  await page.goto(urls[1]);
  await expect(page.locator('.post-nav-newer')).toHaveAttribute('href', urls[0]);
  await expect(page.locator('.post-nav-older')).toHaveAttribute('href', urls[2]);

  await page.goto(mathPost.url);
  await expect(page.locator('#related-posts li').first()).toBeVisible();
});

test('related posts work with a word that is also a property of each object', async ({ page }) => {
  await page.route('**/search_index.json?v=*', async (route) => {
    const response = await route.fetch();
    const index = await response.json();
    index.find((post) => post.url === mathPost.url).keywords.constructor = 1;
    await route.fulfill({ response, json: index });
  });
  await page.goto(mathPost.url);
  await expect(page.locator('#related-posts li').first()).toBeVisible();
});

test('related posts can have other forms of the same words', async ({ page }) => {
  const post = (title, url, keywords) => ({ title, url, keywords, date: 'Jan 1, 2026', tags: [], excerpt: '' });
  await page.route('**/search_index.json?v=*', (route) => route.fulfill({ json: [
    post('Current', mathPost.url, { migrations: 2, databases: 1 }),
    post('Same words', '/same', { migrating: 1, database: 2 }),
    post('Other words', '/other', { travel: 1 }),
  ] }));
  await page.goto(mathPost.url);
  await expect(page.locator('#related-posts .post-link')).toHaveText(['Same words']);
});

test.describe('stem cache', () => {
  // Count the words that a page stems until it shows posts.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      let stem;
      window.stemmedWords = 0;
      Object.defineProperty(window, 'stem', {
        get: () => (word) => { window.stemmedWords += 1; return stem(word); },
        set: (value) => { stem = value; },
      });
    });
  });
  const openPost = async (page) => {
    await page.goto(mathPost.url);
    await expect(page.locator('#related-posts li').first()).toBeVisible();
    return page.evaluate(() => window.stemmedWords);
  };
  const openSearch = async (page) => {
    await page.goto('/search/');
    await page.locator('#search-input').fill('hotels');
    await expect(page.locator('#search-results li').first()).toBeVisible();
    return page.evaluate(() => window.stemmedWords);
  };
  const changeCache = (page, change) => page.evaluate((values) => {
    localStorage.setItem('stems', JSON.stringify({ ...JSON.parse(localStorage.getItem('stems')), ...values }));
  }, change);

  test('a post and the search page share the stems', async ({ page }) => {
    expect(await openPost(page)).toBeGreaterThan(1000);
    expect(await openPost(page)).toBe(0);
    // The index does not have all words of the titles, so the search stems a few of them.
    expect(await openSearch(page)).toBeLessThan(500);
  });

  test('the stems expire after 4 hours', async ({ page }) => {
    await openPost(page);
    const hours = await page.evaluate(() => (JSON.parse(localStorage.getItem('stems')).expires - Date.now()) / 3600000);
    expect(hours).toBeGreaterThan(3.9);
    expect(hours).toBeLessThanOrEqual(4);
    await changeCache(page, { expires: Date.now() - 1 });
    expect(await openPost(page)).toBeGreaterThan(1000);
  });

  test('a new build of the site does not use old stems', async ({ page }) => {
    await openPost(page);
    await changeCache(page, { version: '?v=1' });
    expect(await openPost(page)).toBeGreaterThan(1000);
  });

  test('the pages work when the browser blocks storage', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('denied', 'SecurityError'); },
    }));
    expect(await openPost(page)).toBeGreaterThan(1000);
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
