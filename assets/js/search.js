(function () {
  const { baseurl: baseUrl, stopWords: stopWordList } = document.getElementById('search').dataset;
  const stopWords = new Set(stopWordList.split(' '));
  const input = document.getElementById('search-input');
  const suggestions = document.getElementById('search-suggestions');
  const status = document.getElementById('search-status');
  const cards = document.getElementById('search-cards');
  const MAX_CARDS = 10;
  const TITLE_WEIGHT = 10; // A match in the title or the tags counts as much as 10 matches in the text.

  // Use lowercase letters without accents, so that "cafe" finds "café".
  function normalize(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  }

  // The words in search_index.json have only letters and numbers.
  function splitWords(text) {
    return normalize(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  }

  function splitQuery(query) {
    const terms = [...new Set(splitWords(query))];
    // A single letter matches most posts, so use it only if there is no longer term. For example, "kublet's" has an "s".
    const longTerms = terms.filter((term) => term.length > 1);
    // A stop word can be the start of another word, so use it only if there is no other term.
    // For example, "do" shows posts while the visitor types "docker".
    const topicTerms = longTerms.filter((term) => !stopWords.has(term));
    return [topicTerms, longTerms, terms].find((list) => list.length > 0) ?? [];
  }

  // Many posts have the same words, so normalize and stem each word one time.
  const preparedWords = new Map();
  function prepareWord(word) {
    if (!preparedWords.has(word)) {
      const text = normalize(word);
      preparedWords.set(word, { text, stem: window.stem(text) });
    }
    return preparedWords.get(word);
  }

  // Prepare the words of a post one time, because the search runs at each keystroke.
  function preparePost(post) {
    return {
      post,
      keywords: Object.entries(post.keywords).map(([keyword, count]) => ({ word: prepareWord(keyword), count })),
      // The keywords leave out stop words, but the title and the tags can have them. For example, "Work" is a tag.
      titleWords: splitWords([post.title, ...post.tags].join(' ')).map(prepareWord),
    };
  }

  // "dock" matches "docker" because of the start, and "scraping" matches "scrape" because of the stem.
  function isMatch(word, term) {
    return word.text.startsWith(term.text) || word.stem === term.stem;
  }

  // Count the words of a post that match the term.
  function countMatches({ keywords, titleWords }, term) {
    let sum = titleWords.some((word) => isMatch(word, term)) ? TITLE_WEIGHT : 0;
    for (const { word, count } of keywords) {
      if (isMatch(word, term)) sum += count;
    }
    return sum;
  }

  // Find the posts that match one or more terms. Posts that match more terms come first, then posts with a higher TF-IDF score.
  // A term that each post has adds nothing to the score. Posts with the same score stay in date order.
  function findPosts(index, terms) {
    const candidates = index.map(({ post }) => ({ post, matchedTerms: 0, score: 0 }));
    for (const text of terms) {
      const term = { text, stem: window.stem(text) };
      const counts = index.map((prepared) => countMatches(prepared, term));
      const inverseDocumentFrequency = Math.log(index.length / counts.filter(Boolean).length);
      counts.forEach((count, i) => {
        if (count === 0) return;
        candidates[i].matchedTerms += 1;
        candidates[i].score += count * inverseDocumentFrequency;
      });
    }
    return candidates
      .filter(({ matchedTerms }) => matchedTerms > 0)
      .sort((a, b) => b.matchedTerms - a.matchedTerms || b.score - a.score)
      .map(({ post }) => post);
  }

  function statusText(terms, posts) {
    if (terms.length === 0) return '';
    if (posts.length === 0) return 'No results found.';
    if (posts.length > MAX_CARDS) return `Showing ${MAX_CARDS} of ${posts.length} posts`;
    return posts.length === 1 ? '1 post' : `${posts.length} posts`;
  }

  function search(index) {
    const terms = splitQuery(input.value);
    const posts = findPosts(index, terms);
    // Show the suggestions until there is a query.
    suggestions.hidden = terms.length > 0;
    status.textContent = statusText(terms, posts);
    cards.replaceChildren(...posts.slice(0, MAX_CARDS).map((post) => window.postCards.card(post, baseUrl)));
  }

  window.postCards.loadIndex(baseUrl)
    .then((posts) => {
      const index = posts.map(preparePost);
      input.addEventListener('input', () => search(index));
      // The visitor can type before the index is ready, and the browser can restore an old query.
      search(index);
    })
    .catch((error) => {
      console.error('Search error:', error);
      status.textContent = 'Search is not available.';
    });
})();
