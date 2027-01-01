// The photo grid, and the viewer for photos and for the images of a post.
const { test, expect } = require('@playwright/test');
const { pages, posts } = require('../site');

// The newest year can have few photos, so use the page with the most photos.
const countPhotos = ({ html }) => html.split('<a href="/assets/').length - 1;
const [photoPage] = pages.filter(({ url }) => url.startsWith('/photos/')).sort((a, b) => countPhotos(b) - countPhotos(a));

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
      // This photo has no "width" on the page, but its largest copy has the maximum width, so the original can be wider.
      ['/photos/2025/', 'photos/new-york-boat-tour-1', 2560, 1440, 2, 'new-york-boat-tour-1.jpg'],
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
      await page.goto(posts.find(({ html }) => html.includes('/assets/aws-setup.svg')).url);
      await page.locator('.post-content a[href$="aws-setup.svg"]').evaluate((link) => link.click());
      const box = (selector) => page.locator(selector).last().boundingBox();
      await expect.poll(async () => (await box('.photo-viewer img[src$="aws-setup.svg"]')).height).toBeGreaterThan(200);
      const caption = await box('.photo-viewer figcaption');
      const link = await box('.photo-full-size');
      expect(caption.y + caption.height).toBeLessThanOrEqual(link.y);
    }
  });

  test('shows a usable image on a very low screen, and the slide scrolls to the end of the description', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    for (const url of [photoPage.url, posts.find(({ html }) => html.includes('/assets/aws-setup.svg')).url]) {
      await page.goto(url);
      await page.locator('.photo-grid a, .post-content a[href$="aws-setup.svg"]').first().evaluate((link) => link.click());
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

  test('does not show a photo larger than its real size', async ({ page }) => {
    for (const [width, shown] of [[1280, 500], [390, 390]]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(posts.find(({ html }) => html.includes('/assets/phpworld.jpg')).url);
      await page.locator('.post-content a[href$="phpworld.jpg"]').evaluate((link) => link.click());
      const image = page.locator('.photo-viewer img[alt]').first();
      await expect.poll(async () => Math.round((await image.boundingBox()).width)).toBe(shown);
    }
  });

  test('does not show a photo of the photos page larger than its real size', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1200 });
    await page.goto(pages.find(({ url, html }) => url.startsWith('/photos/') && html.includes('/bear-mountain-2.jpg')).url);
    await page.locator('.photo-grid a[href$="bear-mountain-2.jpg"]').evaluate((link) => link.click());
    const image = page.locator('.photo-viewer img[src$="bear-mountain-2.jpg"]');
    await expect.poll(async () => Math.round((await image.boundingBox()).width)).toBe(880);
  });

  test('shows a small image at two times its size', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(posts.find((post) => post.html.includes('class="app-grid"')).url);
    await page.locator('.app-grid a').first().click();
    const image = page.locator('.photo-viewer img[src$="stock.gif"]');
    await expect.poll(async () => (await image.boundingBox()).width).toBe(480);
  });

  test('shows a small video at two times its size, like the images beside it', async ({ page }) => {
    // This browser may not have the video format, so do not let the page change the video.
    await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
    await page.goto(posts.find((post) => post.html.includes('class="app-grid"')).url);
    const video = page.locator('.photo-viewer video[src$="badgers.mp4"]');
    for (const [width, shown] of [[1280, 480], [390, 390]]) {
      await page.setViewportSize({ width, height: 900 });
      await page.locator('.app-grid a[href$="badgers.mp4"]').click();
      await expect.poll(async () => {
        const box = await video.boundingBox();
        return [box.width, box.height].map(Math.round);
      }).toEqual([shown, shown]);
      await page.keyboard.press('Escape');
      await expect(page.locator('#photo-viewer')).toBeHidden();
    }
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
    const images = await page.locator('.post-content a > img').count();
    await page.locator('.post-content a > img').first().click();
    await expect(page.locator('.photo-viewer figure')).toHaveCount(images);
    await expect(page.locator('.photo-viewer video')).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // This browser may not have the video format, so do not let the page change the video.
    await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
    await page.goto(url);
    await page.locator('.post-content a > video').first().click();
    await expect(page.locator('.photo-viewer figure')).toHaveCount(images + 2);
    await expect(page.locator('.photo-viewer video')).toHaveCount(2);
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

  test('is not in a post without images', async () => {
    for (const { html } of posts) {
      expect(html.includes('id="photo-viewer"')).toBe(/<article[^]*<(img|video) [^]*<\/article>/.test(html));
    }
  });
});
