// Read the built site from disk.
const fs = require('fs');
const path = require('path');

const ROOT = '/build';
const ORIGIN = 'http://127.0.0.1:4010';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const documents = walk(ROOT)
  .filter((file) => file.endsWith('.html'))
  .map((file) => ({
    url: '/' + path.relative(ROOT, file).replace(/(^|\/)index\.html$/, '$1'),
    html: fs.readFileSync(file, 'utf8'),
  }));

const isRedirect = (document) => /http-equiv="refresh"/.test(document.html);
const redirects = documents.filter(isRedirect);
const pages = documents.filter((document) => !isRedirect(document));
const posts = pages.filter((document) => /\/\d{4}\/\d{2}\/\d{2}\//.test(document.url));
// The address of a post starts with its category, and the page of that topic has the same start, for example "/travel/".
const topics = [...new Set(posts.map(({ url }) => `/${url.split('/')[1]}/`))];

// True if the site has a file for this URL.
function exists(url) {
  const { pathname } = new URL(url, ORIGIN);
  const file = path.join(ROOT, decodeURIComponent(pathname));
  if (!fs.existsSync(file)) return false;
  return !fs.statSync(file).isDirectory() || fs.existsSync(path.join(file, 'index.html'));
}

// The number of bytes in the file for this URL.
function size(url) {
  const { pathname } = new URL(url, ORIGIN);
  return fs.statSync(path.join(ROOT, decodeURIComponent(pathname))).size;
}

module.exports = { ORIGIN, exists, pages, posts, redirects, size, topics };
