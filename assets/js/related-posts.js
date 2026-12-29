(function () {
  const section = document.getElementById('related-posts');
  const { url: currentUrl, baseurl: baseUrl } = section.dataset;
  const MAX_RESULTS = 3;
  const MIN_SCORE = 0.09; // Posts with a lower score have little in common.

  // A plain object already has names such as "constructor", and a post can contain that word.
  const emptyObject = () => Object.create(null);

  // Count the forms of a word as one term. "search" and "searching" have the same stem.
  function countStems(keywords) {
    const counts = emptyObject();
    for (const [word, count] of Object.entries(keywords)) {
      const stem = window.searchIndex.stem(word);
      counts[stem] = (counts[stem] || 0) + count;
    }
    return counts;
  }

  window.searchIndex.load(baseUrl)
    .then(posts => {
      const index = posts.map(post => ({ ...post, keywords: countStems(post.keywords) }));
      const N = index.length;

      // Document frequency: number of posts each term appears in
      const df = emptyObject();
      for (const post of index) {
        for (const term of Object.keys(post.keywords)) {
          df[term] = (df[term] || 0) + 1;
        }
      }

      // Inverse document frequency: terms in many posts get low weight
      const idf = emptyObject();
      for (const term of Object.keys(df)) {
        idf[term] = Math.log(N / df[term]);
      }

      // Build a TF-IDF vector from a post's keyword counts.
      // Term frequency is normalised by document length so that
      // short and long posts are comparable.
      function toVector(post) {
        const vec = emptyObject();
        const total = Object.values(post.keywords).reduce((s, n) => s + n, 0);
        for (const [term, count] of Object.entries(post.keywords)) {
          vec[term] = (count / total) * idf[term];
        }
        return vec;
      }

      // Cosine similarity between two sparse vectors.
      // Only iterates over non-zero entries, so cost is proportional
      // to vocabulary overlap rather than total vocabulary size.
      function cosine(a, b) {
        let dot = 0, magA = 0, magB = 0;
        for (const [t, w] of Object.entries(a)) {
          dot += w * (b[t] || 0);
          magA += w * w;
        }
        for (const w of Object.values(b)) {
          magB += w * w;
        }
        return (magA && magB) ? dot / (Math.sqrt(magA) * Math.sqrt(magB)) : 0;
      }

      const currentPost = index.find(p => p.url === currentUrl);
      if (!currentPost) return;

      const currentVec = toVector(currentPost);

      // Score every other post against the current one, then take the top results.
      // The index has the newest posts first, and posts with the same score stay in that order.
      const related = index
        .filter(p => p !== currentPost)
        .map(p => ({ post: p, score: cosine(currentVec, toVector(p)) }))
        .filter(c => c.score > MIN_SCORE)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_RESULTS);

      if (related.length === 0) return;

      const cards = related.map(({ post }) => window.postCards.card(post, baseUrl));
      section.querySelector('.post-cards').append(...cards);
      section.style.display = '';
    })
    .catch(e => console.error('Related posts error:', e));
})();
