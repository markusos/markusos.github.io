// The search page and the related posts use this script to read the search index and the stems of its words.
window.searchIndex = (function () {
  // For example "?v=1798568362". The number is the time of the build.
  // With it, a new version of the site does not use an old index or old stems.
  const BUILD_VERSION = new URL(document.currentScript.src).search;
  const CACHE_KEY = 'stems';
  const CACHE_TIME = 4 * 60 * 60 * 1000; // 4 hours
  let stems = new Map();

  // Use lowercase letters without accents, so that "cafe" finds "café".
  function normalize(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  }

  function stem(word) {
    return stems.get(word) ?? window.stem(normalize(word));
  }

  function readStems() {
    try {
      const cache = JSON.parse(localStorage.getItem(CACHE_KEY));
      return cache.version === BUILD_VERSION && cache.expires > Date.now() ? new Map(cache.stems) : null;
    } catch {
      return null; // There is no cache, or the browser blocks storage.
    }
  }

  function saveStems() {
    try {
      const cache = { version: BUILD_VERSION, expires: Date.now() + CACHE_TIME, stems: [...stems] };
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // Storage is blocked or full. The next page calculates the stems again.
    }
  }

  // The browser caches the index itself, so only the stems need storage.
  async function load(baseUrl) {
    const response = await fetch(`${baseUrl}/search_index.json${BUILD_VERSION}`);
    if (!response.ok) throw new Error(`The search index has the status ${response.status}.`);
    const posts = await response.json();

    const cached = readStems();
    if (cached) {
      stems = cached;
    } else {
      const words = new Set(posts.flatMap(({ keywords }) => Object.keys(keywords)));
      stems = new Map([...words].map((word) => [word, stem(word)]));
      saveStems();
    }
    return posts;
  }

  return { load, normalize, stem };
})();
