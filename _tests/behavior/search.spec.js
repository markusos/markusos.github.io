// The search page, the related posts, and the stems that they share.
const { test, expect } = require('@playwright/test');
const { posts } = require('../site');
const { mathPost } = require('./shared');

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

  // The last query has an "e" and a separate accent.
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
