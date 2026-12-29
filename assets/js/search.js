(function () {
  const { baseurl: baseUrl, splitChars } = document.getElementById('search').dataset;
  const input = document.getElementById('search-input');
  const suggestions = document.getElementById('search-suggestions');
  const results = document.getElementById('search-results');
  const MAX_RESULTS = 10;

  // Split the query at the same characters as search_index.json.
  function splitQuery(query) {
    let text = query.toLowerCase();
    for (const char of splitChars) text = text.replaceAll(char, ' ');
    const terms = text.split(/\s+/).filter(Boolean);
    // A single letter matches most posts, so use it only if there is no longer term. For example, "kublet's" has an "s".
    const longTerms = terms.filter((term) => term.length > 1);
    return longTerms.length > 0 ? longTerms : terms;
  }

  // Find the posts with a word that starts with one of the terms, and sort them by TF-IDF score.
  // A term that each post has adds nothing to the score. Posts with the same score stay in date order.
  function findPosts(index, terms) {
    const candidates = index.map((post) => ({ post, isMatch: false, score: 0 }));
    for (const term of terms) {
      const counts = index.map((post) => Object.entries(post.keywords)
        .reduce((sum, [keyword, count]) => (keyword.startsWith(term) ? sum + count : sum), 0));
      const inverseDocumentFrequency = Math.log(index.length / counts.filter(Boolean).length);
      counts.forEach((count, i) => {
        if (count === 0) return;
        candidates[i].isMatch = true;
        candidates[i].score += count * inverseDocumentFrequency;
      });
    }
    return candidates
      .filter(({ isMatch }) => isMatch)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RESULTS)
      .map(({ post }) => post);
  }

  function showMessage(text) {
    const message = document.createElement('p');
    message.textContent = text;
    results.replaceChildren(message);
  }

  function search(index) {
    const terms = splitQuery(input.value);
    // Show the suggestions until there is a query.
    suggestions.hidden = terms.length > 0;
    if (terms.length === 0) {
      results.replaceChildren();
      return;
    }

    const posts = findPosts(index, terms);
    if (posts.length === 0) {
      showMessage('No results found.');
      return;
    }
    const list = document.createElement('ul');
    list.className = 'post-cards';
    list.append(...posts.map((post) => window.postCards.card(post, baseUrl)));
    results.replaceChildren(list);
  }

  window.postCards.loadIndex(baseUrl)
    .then((index) => {
      input.addEventListener('input', () => search(index));
      // The visitor can type before the index is ready, and the browser can restore an old query.
      search(index);
    })
    .catch((error) => {
      console.error('Search error:', error);
      showMessage('Search is not available.');
    });
})();
