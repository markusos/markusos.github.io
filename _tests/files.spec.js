// Checks on the built files. They need no browser.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { ORIGIN, exists, pages, posts, redirects, size, topics } = require('./site');

test('the build has the expected kinds of pages', () => {
  expect(posts.length).toBeGreaterThan(0);
  expect(redirects.length).toBeGreaterThan(0);
  for (const url of ['/', '/about/', '/photos/', '/tags/', '/search/', '/404.html']) {
    expect(pages.map((page) => page.url)).toContain(url);
  }
});

test('the category of each post has a page', () => {
  const missing = topics.filter((topic) => !exists(topic));
  expect(missing, 'Correct the category in the front matter of the post, or add a page for it').toEqual([]);
});

test('internal links and files exist', () => {
  const broken = [];
  for (const page of pages) {
    const body = page.html.replace(/<(script|pre)\b[\s\S]*?<\/\1>/g, '');
    for (const [, url] of body.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const internal = url.startsWith('/') && !url.startsWith('//');
      if ((internal || url.startsWith(ORIGIN)) && !exists(url)) broken.push(`${page.url} -> ${url}`);
      if (url.startsWith('#') && !page.html.includes(` id="${url.slice(1)}"`)) broken.push(`${page.url} -> ${url}`);
    }
  }
  expect(broken).toEqual([]);
});

test('styles and scripts of the site have the version of the build', () => {
  const files = pages.flatMap(({ url, html }) =>
    [...html.matchAll(/<(?:script|link)\b[^>]*\s(?:src|href)="(\/[^"/][^"]*\.(?:css|js)(?:\?[^"]*)?)"/g)]
      .map(([, file]) => ({ url, file })));
  expect(files.length).toBeGreaterThan(pages.length);
  const wrong = files.filter(({ file }) => !/\?v=\d+$/.test(file)).map(({ url, file }) => `${url}: ${file}`);
  expect(wrong).toEqual([]);
  expect(new Set(files.map(({ file }) => file.split('?')[1])).size).toBe(1);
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

// The content of a page, without the header, the menu and the footer.
const main = (html) => html.match(/<main\b[\s\S]*<\/main>/)[0];

test('post images have a size and a description', () => {
  const wrong = posts.flatMap(({ url, html }) =>
    [...main(html).matchAll(/<img\b[^>]*>/g)]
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

const photoPages = pages.filter(({ url }) => url.startsWith('/photos/'));

test('photos have smaller copies and a description', () => {
  const images = photoPages.flatMap(({ html }) => [...main(html).matchAll(/<img\b[^>]*>/g)].map(([tag]) => tag));
  expect(images.length).toBeGreaterThan(0);
  for (const image of images) {
    expect(image).toMatch(/\salt="[^"]+"/);
    expect(image).not.toContain('Describe the photo');
    const [, src] = image.match(/\ssrc="([^"]+)"/);
    if (size(src) > 80 * 1024) expect(image, 'Run _images/run').toContain(' srcset="');
  }
  // _images/photo writes these words in a new entry.
  for (const { url, html } of photoPages) {
    expect(html, url).not.toContain('<h2>Title</h2>');
    expect(html, url).not.toContain('City, State');
  }
});

test('the Photos pages show each marked photo of the posts', () => {
  const marked = posts.flatMap((post) => [...post.html.matchAll(/<img\b[^>]*\sclass="[^"]*\bphoto\b[^"]*"[^>]*>/g)]
    .map(([tag]) => new URL(tag.match(/\ssrc="([^"]+)"/)[1], ORIGIN).pathname));
  expect(marked.length).toBeGreaterThan(0);
  for (const src of marked) {
    expect(photoPages.filter(({ html }) => html.includes(`<a href="${src}">`)), src).toHaveLength(1);
  }
});

test('each Photos page shows one year', () => {
  const years = photoPages.map(({ url, html }) => {
    const shown = new Set([...html.matchAll(/<p class="post-meta">\s*\w+ \d+, (\d{4})/g)].map(([, year]) => year));
    expect([...shown], url).toHaveLength(1);
    const [year] = shown;
    expect(html).toContain(`<span aria-current="page">${year}</span>`);
    if (url !== '/photos/') expect(url).toBe(`/photos/${year}/`);
    return { url, year };
  });
  // The main page has the newest year, and no other page repeats a year.
  const newest = years.map(({ year }) => year).sort().at(-1);
  expect(years.find(({ url }) => url === '/photos/').year).toBe(newest);
  expect(new Set(years.map(({ year }) => year)).size).toBe(years.length);
});

test('photos have no location data', () => {
  const files = fs.readdirSync('/build/assets', { recursive: true }).filter((file) => /\.jpe?g$/i.test(file));
  expect(files.length).toBeGreaterThan(0);
  // This is the tag of the GPS block in the Exif data, in both byte orders.
  const hasLocation = (file) => {
    const data = fs.readFileSync(`/build/assets/${file}`);
    const start = data.indexOf('Exif\0\0');
    if (start < 0) return false;
    const exif = data.subarray(start + 6);
    const little = exif.toString('latin1', 0, 2) === 'II';
    const read16 = (offset) => (little ? exif.readUInt16LE(offset) : exif.readUInt16BE(offset));
    const first = little ? exif.readUInt32LE(4) : exif.readUInt32BE(4);
    return Array.from({ length: read16(first) }, (_, index) => read16(first + 2 + index * 12)).includes(0x8825);
  };
  expect(files.filter(hasLocation)).toEqual([]);
});

test('large animations are videos', () => {
  const large = posts.flatMap(({ url, html }) =>
    [...html.matchAll(/<img\b[^>]*\ssrc="([^"]+\.gif)"/g)]
      .filter(([, src]) => size(src) > 500 * 1024)
      .map(([, src]) => `Run _images/video for ${src} in ${url}`));
  expect(large).toEqual([]);

  const videos = posts.flatMap(({ html }) => html.match(/<video\b[^>]*>/g) || []);
  expect(videos.length).toBeGreaterThan(0);
  for (const video of videos) {
    const [, src] = video.match(/\ssrc="([^"]+)"/);
    const [, poster] = video.match(/\sposter="([^"]+)"/);
    expect(exists(poster), poster).toBe(true);
    expect(size(src), src).toBeLessThan(size(src.replace(/\.mp4$/, '.gif')));
    for (const attribute of ['aria-label="[^"]+"', 'width="\\d+"', 'height="\\d+"', 'autoplay', 'loop', 'muted', 'playsinline']) {
      expect(video).toMatch(new RegExp(`\\s${attribute}`));
    }
  }
  expect(fs.readFileSync('/build/feed.xml', 'utf8')).not.toContain('&lt;video');
});

test('old technical posts have a note, and other posts do not', () => {
  const fiveYears = 5 * 365.25 * 24 * 60 * 60 * 1000;
  for (const { url, html } of posts) {
    const year = url.match(/\/(\d{4})\/\d{2}\/\d{2}\//)[1];
    const written = new Date(html.match(/"datePublished":"([^"]+)"/)[1]);
    const header = html.match(/<header class="post-header">[\s\S]*?<\/header>/)[0];
    const expected = Date.now() - written > fiveYears && header.includes('href="/tags/dev/"');
    expect(header.includes(`This post is from ${year}, so`), url).toBe(expected);
  }
});

test('each topic page shows its number of posts', () => {
  for (const { url, html } of pages.filter((page) => topics.includes(page.url))) {
    const count = (html.match(/class="post-link"/g) || []).length;
    expect(html, url).toContain(`<p class="post-note">${count} post${count === 1 ? '' : 's'}</p>`);
  }
});

test('each link in the menu has an icon, and the topics show their number of posts', () => {
  const { html } = pages.find(({ url }) => url === '/');
  const [menu] = html.match(/<nav aria-label="Site">[\s\S]*?<\/nav>/);
  const links = menu.match(/<a [\s\S]*?<\/a>/g);
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    expect(link, 'Add the icon to _data/icons.yml').toMatch(/<svg [^>]*viewBox="[\d ]+"><path d="M[^"]+"/);
  }
  for (const topic of topics) {
    const count = posts.filter(({ url }) => url.startsWith(topic)).length;
    const link = links.find((text) => text.includes(`href="${topic}"`));
    expect(link, `Add ${topic} to _data/navigation.yml`).toBeTruthy();
    expect(link.replace(/<[^>]+>/g, ''), topic).toMatch(new RegExp(`\\s${count} posts?$`));
  }
});

test('the search page suggests each topic', () => {
  const { html } = pages.find(({ url }) => url === '/search/');
  const [, list] = html.match(/<h2>Topics<\/h2>\s*<ul class="link-list">([\s\S]*?)<\/ul>/);
  for (const topic of topics) {
    expect(list, 'Set "search: true" on the group in _data/navigation.yml').toContain(`<a href="${topic}">`);
  }
});

test('the menu and the footer have the same contact links', () => {
  // The footer uses the names in _config.yml, and the menu uses _data/navigation.yml.
  const { html } = pages.find(({ url }) => url === '/');
  const contacts = (part) => [...part.matchAll(/href="((?:mailto:|https:\/\/)[^"]+)"/g)].map(([, url]) => url).sort();
  const footer = contacts(html.match(/<footer\b[\s\S]*<\/footer>/)[0]);
  expect(footer.length).toBeGreaterThan(0);
  expect(contacts(html.match(/<nav aria-label="Site">[\s\S]*?<\/nav>/)[0])).toEqual(footer);
});

test('each topic and tag page shows its own description', () => {
  const lists = pages.filter(({ url }) => topics.includes(url) || /^\/tags\/[^/]+\/$/.test(url));
  expect(lists.length).toBeGreaterThan(3);
  const descriptions = lists.map(({ url, html }) => {
    const [, description] = html.match(/<meta name="description" content="([^"]+)"/);
    // A search engine can cut a longer text.
    expect(description.length, `Set "description" in the front matter of ${url}`).toBeGreaterThan(70);
    expect(description.length, url).toBeLessThanOrEqual(160);
    // A page without a description gets the text of the site, and does not show it.
    expect(html, url).toContain(`<p>${description}</p>`);
    return description;
  });
  expect(new Set(descriptions).size).toBe(lists.length);
});

test('the About, Tags and Search pages have their own description, only for links', () => {
  const read = (url) => {
    const { html } = pages.find((page) => page.url === url);
    return { html, description: html.match(/<meta name="description" content="([^"]+)"/)[1] };
  };
  const descriptions = ['/about/', '/tags/', '/search/'].map((url) => {
    const { html, description } = read(url);
    expect(description.length, url).toBeLessThanOrEqual(160);
    expect(html, url).not.toContain(`<p>${description}</p>`);
    return description;
  });
  // The home page has the description of the site.
  expect(new Set([read('/').description, ...descriptions]).size).toBe(4);
});

test('each post has its own preview image', () => {
  const images = posts.map(({ url, html }) => {
    const image = html.match(/property="og:image" content="([^"]+)"/)[1];
    expect(image, `Run _previews/run and set "image" in the front matter of ${url}`).toContain('/assets/previews/');
    expect(exists(image), `${url} -> ${image}`).toBe(true);
    // A post without "image" gets the card of the site.
    expect(image, `Run _previews/run and set "image" in the front matter of ${url}`).not.toContain('/site-card.jpg');
    return image;
  });
  expect(new Set(images).size).toBe(posts.length);
});

test('each post with an image has its own thumbnail in the lists', () => {
  // _previews/previews.js uses the same types of images. The page can show a GIF as a video.
  const withImage = new Set(posts.filter(({ html }) => {
    const [content] = html.match(/<article class="post-content">[\s\S]*?<\/article>/);
    return /<video\b|<img\b[^>]*\ssrc="[^"]*\/assets\/[^"]+\.(?:png|gif|jpe?g)"/.test(content);
  }).map(({ url }) => url));
  expect(withImage.size).toBeGreaterThan(0);

  const thumbnails = new Map();
  const listed = new Set();
  for (const { url, html } of pages) {
    const [, list] = html.match(/<ul class="post-list">([\s\S]*?)<\/ul>/) || [];
    if (!list) continue;
    for (const item of list.split(/<li\b/).slice(1)) {
      const [, post] = item.match(/<a class="post-link" href="([^"]+)"/);
      const [, image] = item.match(/<img src="([^"]+)"/) || ['', ''];
      listed.add(post);
      // A post without an image has no thumbnail.
      if (!image && !withImage.has(post)) continue;
      expect(image, `Run _previews/run to make the thumbnail of ${post} on ${url}`).toMatch(/^\/assets\/thumbnails\/[^"]+\.webp$/);
      expect(exists(image), `${url} -> ${image}`).toBe(true);
      thumbnails.set(post, image);
    }
  }
  expect(listed.size).toBe(posts.length);
  expect(new Set(thumbnails.values()).size).toBe(thumbnails.size);
});

test('each tag of a post has a page', () => {
  const index = JSON.parse(fs.readFileSync('/build/search_index.json', 'utf8'));
  expect(index.length).toBe(posts.length);
  for (const { url, tags } of index) {
    const { html } = posts.find((post) => post.url === url);
    for (const tag of tags) {
      const page = `/tags/${tag.toLowerCase()}/`;
      expect(exists(page), `Add a file to _post_tags for the tag "${tag}" of ${url}`).toBe(true);
      expect(html, `The title in _post_tags must be "${tag}"`).toContain(`<a href="${page}">`);
    }
  }
});

test('the search index leaves out stop words that YAML can read as another type', () => {
  const index = JSON.parse(fs.readFileSync('/build/search_index.json', 'utf8'));
  const words = index.flatMap(({ keywords }) => Object.keys(keywords));
  expect(words.length).toBeGreaterThan(0);
  const found = ['on', 'off', 'no', '39'].filter((word) => words.includes(word));
  expect(found, 'Put quotes around these words in _data/stop_words.yml').toEqual([]);
});

test('the words in the search index have only letters and numbers', () => {
  const index = JSON.parse(fs.readFileSync('/build/search_index.json', 'utf8'));
  const words = new Set(index.flatMap(({ keywords }) => Object.keys(keywords)));
  expect(words.size).toBeGreaterThan(0);
  const wrong = [...words].filter((word) => !/^[\p{L}\p{M}\p{N}]+$/u.test(word));
  expect(wrong, 'Add the other characters to _data/split_chars.yml').toEqual([]);
});

test('the site uses each image that a script makes', () => {
  const site = pages.map(({ html }) => html).join('\n');
  for (const [folder, script] of [['previews', '_previews'], ['thumbnails', '_previews'], ['responsive', '_images']]) {
    const files = fs.readdirSync(`/build/assets/${folder}`);
    expect(files.length).toBeGreaterThan(0);
    const unused = files.filter((file) => !site.includes(`/assets/${folder}/${file}`));
    expect(unused, `Run ${script}/run to delete old images in assets/${folder}`).toEqual([]);
  }
});

test('each page has its own title with the name of the site', () => {
  const titles = pages.map(({ html }) => html.match(/<title>([^<]*)<\/title>/)[1]);
  expect(titles.filter((title) => title.split('Markus Östberg').length !== 2)).toEqual([]);
  expect(titles.filter((title, index) => titles.indexOf(title) !== index)).toEqual([]);
});

test('long posts have a list with a link to each section', () => {
  const text = (html) => html.replace(/<[^>]*>/g, '').trim();
  let lists = 0;
  for (const { url, html } of posts) {
    const [content] = html.match(/<article class="post-content">[\s\S]*?<\/article>/);
    // A heading can have other attributes, for example a class. The list must have a link to it too.
    const sections = [...content.matchAll(/<h2\b[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)]
      .map(([, id, heading]) => [id, text(heading)]);
    const list = html.match(/<nav class="post-contents"[\s\S]*?<\/nav>/);
    // _includes/post-contents.html uses the same limits.
    const expected = sections.length >= 4 && text(content).split(/\s+/).length >= 750;
    expect(Boolean(list), `${url} has a list of sections`).toBe(expected);
    if (!list) continue;
    lists += 1;
    const links = [...list[0].matchAll(/<a href="#([^"]+)">([\s\S]*?)<\/a>/g)].map(([, id, label]) => [id, text(label)]);
    expect(links, url).toEqual(sections);
  }
  expect(lists).toBeGreaterThan(0);
});

test('pages have link preview tags', () => {
  for (const { url, html } of pages) {
    // The site has no Twitter account.
    expect(html, url).not.toContain('twitter:site');
    expect(html, url).toContain('name="twitter:card" content="summary_large_image"');
    for (const property of ['og:title', 'og:description', 'og:image']) {
      expect(html, `${property} on ${url}`).toMatch(new RegExp(`property="${property}" content="[^"]+"`));
    }
  }
});

// The values of all meta tags with this name or property.
const meta = (html, name) =>
  [...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)]
    .filter(([, key]) => key === name)
    .map(([, , value]) => value);

const jsonLd = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('link preview tags give the real size of the image and describe it', async ({ page }) => {
  const sizes = new Map();
  for (const { url, html } of pages) {
    const [image] = meta(html, 'og:image');
    const { pathname } = new URL(image);
    if (!sizes.has(pathname)) {
      const data = fs.readFileSync(`/build${decodeURIComponent(pathname)}`).toString('base64');
      sizes.set(pathname, await page.evaluate(async (source) => {
        const picture = new Image();
        picture.src = source;
        await picture.decode();
        return [picture.naturalWidth, picture.naturalHeight];
      }, `data:image/jpeg;base64,${data}`));
    }
    const [width, height] = sizes.get(pathname);
    expect(meta(html, 'og:image:width'), url).toEqual([String(width)]);
    expect(meta(html, 'og:image:height'), url).toEqual([String(height)]);
    const alt = meta(html, 'og:image:alt');
    expect(alt, url).toEqual([expect.stringMatching(/\S/)]);
    expect(meta(html, 'twitter:image:alt'), url).toEqual(alt);
  }
});

test('descriptions are short enough for search results', () => {
  // Without a description, a post uses its complete first paragraph.
  const long = pages.map(({ url, html }) => {
    const [, text] = html.match(/<meta name="description" content="([^"]*)"/);
    return [url, text.replace(/&#?\w+;/g, '_').length];
  }).filter(([, length]) => length > 160);
  expect(long, 'Set a "description" of at most 160 characters in the front matter').toEqual([]);
});

test('the titles of tag pages make sense in a link preview', () => {
  const tags = pages.filter(({ url }) => /^\/tags\/./.test(url));
  expect(tags.length).toBeGreaterThan(0);
  for (const { url, html } of tags) {
    const [, name] = html.match(/<title>(Posts tagged [^<|]+) \| /);
    expect(meta(html, 'og:title'), url).toEqual([name]);
    expect(meta(html, 'twitter:title'), url).toEqual([name]);
    expect(jsonLd(html).headline, url).toBe(name);
  }
});

test('only posts are articles in the metadata', () => {
  for (const { url, html } of pages) {
    const isPost = posts.some((post) => post.url === url);
    expect(meta(html, 'og:type'), url).toEqual([isPost ? 'article' : 'website']);
    for (const name of ['article:published_time', 'article:modified_time']) {
      expect(meta(html, name).length, `${name} on ${url}`).toBe(isPost ? 1 : 0);
    }
    const data = jsonLd(html);
    expect(data['@type'] === 'BlogPosting', url).toBe(isPost);
    expect('datePublished' in data, url).toBe(isPost);
    expect('dateModified' in data, url).toBe(isPost);
    // The plugin writes an object with a wrong type if the image in the front matter is not a plain address.
    expect(data.image, url).toBe(meta(html, 'og:image')[0]);
  }
});
