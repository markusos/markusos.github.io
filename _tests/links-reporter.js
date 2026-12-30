// Compares each linked page with its saved description in links.json, and lists the changes.
// A change does not fail the check, because a new title is often harmless.
// It writes the new descriptions to the results folder. "_tests/links --update" then saves them.
const fs = require('fs');

const FIELDS = ['address', 'title', 'closed'];
const saved = JSON.parse(fs.readFileSync('links.json', 'utf8'));

module.exports = class {
  constructor() {
    this.found = {};
    this.links = new Set();
  }

  onBegin(config, suite) {
    this.links = new Set(suite.allTests().map((test) => test.title).filter((title) => /^https?:/.test(title)));
  }

  onTestEnd(test, result) {
    const page = result.annotations.find(({ type }) => type === 'page');
    if (page) this.found[test.title] = JSON.parse(page.description);
  }

  onEnd() {
    const changes = Object.entries(this.found).flatMap(([link, page]) => {
      const before = saved[link];
      if (!before) return [`  ${link}\n    not saved yet`];
      // A blocked page has no title, so only its address can change.
      const fields = FIELDS.filter((field) => (field === 'address' || ('title' in page && 'title' in before))
        && page[field] !== before[field]);
      if (!fields.length) return [];
      return [[`  ${link}`, ...fields.map((field) => `    ${field}: ${before[field] || '-'} -> ${page[field] || '-'}`)].join('\n')];
    });
    if (changes.length) {
      console.log(`\n  Changed pages (${changes.length}). Look at them, then save them with: _tests/links --update\n\n${changes.join('\n')}`);
    }

    // Keep the saved description of a link that failed. With -g, also keep the links that were not opened.
    const all = process.env.CHECK_LINKS === 'all';
    const kept = Object.entries(saved).filter(([link]) => !all || this.links.has(link));
    const next = { ...Object.fromEntries(kept) };
    for (const [link, page] of Object.entries(this.found)) {
      const blockedNow = !('title' in page) && saved[link] && 'title' in saved[link];
      next[link] = blockedNow ? { ...saved[link], address: page.address } : page;
    }
    const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1)));
    fs.writeFileSync('/results/links.json', JSON.stringify(sorted, null, 2) + '\n');
  }
};
