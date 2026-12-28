// Checks on the built files. They need no browser.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { ORIGIN, exists, pages, posts, redirects, size } = require('./site');

test('the build has the expected kinds of pages', () => {
  expect(posts.length).toBeGreaterThan(0);
  expect(redirects.length).toBeGreaterThan(0);
  for (const url of ['/', '/about/', '/projects/', '/work/', '/travel/', '/tags/', '/search/', '/404.html']) {
    expect(pages.map((page) => page.url)).toContain(url);
  }
});

test('internal links and files exist', () => {
  const broken = [];
  for (const page of pages) {
    const body = page.html.replace(/<(script|pre)\b[\s\S]*?<\/\1>/g, '');
    for (const [, url] of body.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const internal = url.startsWith('/') && !url.startsWith('//');
      if ((internal || url.startsWith(ORIGIN)) && !exists(url)) broken.push(`${page.url} -> ${url}`);
    }
  }
  expect(broken).toEqual([]);
});

test('the feed has full addresses only', () => {
  const feed = fs.readFileSync('/build/feed.xml', 'utf8');
  expect(feed).toContain('<item>');
  expect(feed.match(/(?:src|href)=&quot;\/[^&]*/g)).toBeNull();
});

test('old URLs redirect to a page that exists', () => {
  for (const { url, html } of redirects) {
    const target = html.match(/rel="canonical" href="([^"]+)"/)[1];
    expect(exists(target), `${url} -> ${target}`).toBe(true);
  }
});

test('posts with math load KaTeX, and other pages do not', () => {
  const wrong = pages.filter(({ html }) => {
    const text = html.replace(/<(script|pre|code)\b[\s\S]*?<\/\1>/g, '');
    const hasMath = /\$\$[\s\S]+?\$\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]/.test(text);
    return hasMath !== html.includes('/dist/katex.min.js');
  });
  expect(wrong.map((page) => page.url), 'Check "math: true" in the front matter').toEqual([]);
});

test('post images have a size and a description', () => {
  const wrong = posts.flatMap(({ url, html }) =>
    [...html.matchAll(/<img\b[^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => !(/\swidth="\d+"/.test(tag) && /\sheight="\d+"/.test(tag) && /\salt="[^"]+"/.test(tag)))
      .map((tag) => `${url}: ${tag}`));
  expect(wrong).toEqual([]);
});

test('large post images have smaller copies', () => {
  // _images/images.js uses the same limit.
  const large = posts.flatMap(({ url, html }) =>
    [...html.matchAll(/<img\b[^>]*\ssrc="([^"]+\.(?:png|jpe?g))"[^>]*>/g)]
      .filter(([, src]) => size(src) > 80 * 1024)
      .map(([tag, src]) => ({ url, src, srcset: (tag.match(/\ssrcset="([^"]+)"/) || [])[1] })));
  expect(large.length).toBeGreaterThan(0);
  for (const { url, src, srcset } of large) {
    expect(srcset, `Run _images/run for ${src} in ${url}`).toBeTruthy();
    for (const copy of srcset.split(', ')) {
      const [file] = copy.split(' ');
      expect(exists(file), `${url} -> ${file}`).toBe(true);
      expect(size(file), `${file} is not smaller than ${src}`).toBeLessThan(size(src));
    }
  }
});

test('each post has its own preview image', () => {
  const images = posts.map(({ url, html }) => {
    const image = html.match(/property="og:image" content="([^"]+)"/)[1];
    expect(image, `Run _previews/run and set "image" in the front matter of ${url}`).toContain('/assets/previews/');
    expect(exists(image), `${url} -> ${image}`).toBe(true);
    expect(html, url).toContain('name="twitter:card" content="summary_large_image"');
    return image;
  });
  expect(new Set(images).size).toBe(posts.length);
});

test('pages have link preview tags', () => {
  for (const { url, html } of pages) {
    for (const property of ['og:title', 'og:description', 'og:image']) {
      expect(html, `${property} on ${url}`).toMatch(new RegExp(`property="${property}" content="[^"]+"`));
    }
  }
});
