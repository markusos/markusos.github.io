// The search page and the related posts use this script to read the search index and to show posts as cards.
window.postCards = (function () {
  async function loadIndex(baseUrl) {
    const response = await fetch(`${baseUrl}/search_index.json`);
    if (!response.ok) throw new Error(`The search index has the status ${response.status}.`);
    return response.json();
  }

  // Titles and excerpts can contain HTML entities.
  function decodeHtml(html) {
    return new DOMParser().parseFromString(html, 'text/html').documentElement.textContent;
  }

  function element(name, className, ...children) {
    const node = document.createElement(name);
    if (className) node.className = className;
    node.append(...children);
    return node;
  }

  function link(className, url, text) {
    const node = element('a', className, text);
    node.href = url;
    return node;
  }

  // One list item: date, title, tags and excerpt.
  function card(post, baseUrl) {
    const item = element('li', '',
      element('div', 'post-meta', post.date),
      link('post-link', post.url, decodeHtml(post.title)));
    if (post.tags.length > 0) {
      const tags = post.tags.map((tag) => tag.toLowerCase())
        .flatMap((tag) => [link('', `${baseUrl}/tags/${tag}/`, `# ${tag}`), ' ']);
      item.append(element('div', 'post-meta', element('span', 'tags', ...tags)));
    }
    if (post.excerpt) item.append(element('p', '', decodeHtml(post.excerpt)));
    return item;
  }

  return { loadIndex, card };
})();
