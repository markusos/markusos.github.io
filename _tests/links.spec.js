// Checks on the links to other sites. They need the internet, so only _tests/links runs them.
const fs = require('fs');
const YAML = require('yaml');
const { test, expect, devices } = require('@playwright/test');
const { ORIGIN, pages } = require('./site');

const BLOCKED_STATUSES = [401, 403, 429, 503, 999];
const ATTEMPTS = 3;
const CLOSED = /permanently closed|closed permanently|final service|final day|closed (?:its|our) doors|no longer (?:available|in business|in operation|operating|maintained|supported)|has been (?:discontinued|archived|retired)/i;
const allowed = YAML.parse(fs.readFileSync('links.yml', 'utf8'));

// Each external link, with the pages that use it.
const links = new Map();
for (const { url, html } of pages) {
  const body = html.replace(/<(script|pre)\b[\s\S]*?<\/\1>/g, '');
  for (const [, href] of body.matchAll(/<a\b[^>]*\shref="(https?:\/\/[^"]+)"/g)) {
    const link = href.replace(/&amp;/g, '&');
    if (!link.startsWith(ORIGIN)) links.set(link, (links.get(link) || new Set()).add(url));
  }
}

const isAllowed = (link) => allowed.some((start) => link.startsWith(start));
const isFrontPage = (url) => new URL(url).pathname === '/';

const NAMES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…' };
const decode = (text) => text
  .replace(/&#(x?)([\da-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
  .replace(/&(\w+);/g, (entity, name) => NAMES[name] || entity)
  .replace(/\s+/g, ' ')
  .trim();

// What links.json keeps for a page: enough to see that the link now shows something else.
function describe(html) {
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const text = decode(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' '));
  const closed = text.match(CLOSED);
  return { title: title ? decode(title[1]) : '', ...(closed && { closed: closed[0].toLowerCase() }) };
}

// Many sites refuse a client that does not look like a browser.
test.use({ userAgent: devices['Desktop Chrome'].userAgent });
test.describe.configure({ timeout: 180_000 });

// Try again after a timeout or a server error, because these can be temporary.
async function open(request, link) {
  for (let attempt = 1; ; attempt++) {
    let result;
    try {
      const response = await request.get(link, { timeout: 30_000 });
      result = { status: response.status(), url: response.url(), html: await response.text() };
    } catch (error) {
      result = { error: error.message.split('\n')[0] };
    }
    const temporary = result.error || result.status === 429 || result.status >= 500;
    if (!temporary || attempt === ATTEMPTS) return result;
    // 429 means too many requests, so give that site more time.
    await new Promise((resolve) => setTimeout(resolve, attempt * (result.status === 429 ? 20_000 : 5_000)));
  }
}

for (const [link, usedOn] of links) {
  test(link, async ({ request }) => {
    const { status, url, html, error } = await open(request, link);
    const where = `Used on ${[...usedOn].join(', ')}`;
    // links-reporter.js compares this with links.json.
    const save = (page) => test.info().annotations.push({ type: 'page', description: JSON.stringify(page) });

    expect(error, where).toBeUndefined();
    if (BLOCKED_STATUSES.includes(status)) {
      if (isAllowed(link)) save({ address: url });
      test.skip(isAllowed(link), `The site blocks automated tests (${status})`);
      expect(status, `${where}. If the link opens in your browser, add it to _tests/links.yml`).toBe(200);
    }
    expect(status, where).toBe(200);
    // A site often sends the address of a removed page to its front page.
    if (!isFrontPage(link)) expect(isFrontPage(url), `${where}. It now opens the front page ${url}`).toBe(false);
    save({ address: url, ...describe(html) });
  });
}

test('each entry in links.yml matches a link on the site', () => {
  const unused = allowed.filter((start) => ![...links.keys()].some((link) => link.startsWith(start)));
  expect(unused, 'Remove these from _tests/links.yml').toEqual([]);
});
