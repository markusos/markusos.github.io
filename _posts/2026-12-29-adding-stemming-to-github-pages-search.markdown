---
layout: post
title:  "Adding Stemming to GitHub Pages Search"
description: "How I added stemming to the search on this blog with Claude Code. It runs in the browser, and the search index did not have to change."
image: /assets/previews/adding-stemming-to-github-pages-search.jpg
date:   2026-12-29 12:00:00
categories: projects
tags:
    - Dev
    - Search
    - Web
    - JavaScript
---

When I [added search to this blog]({% post_url 2025-02-16-adding-search-to-github-pages %}) in 2025, I skipped stemming because of the limitations of Jekyll's Liquid templates. It was on my list of possible improvements at the end of that post. Now it is in place, and the search index did not have to change at all.

This was a quick addition, and I did not write the code by hand. I built it with Claude Code. It wrote the stemmer, the tests and the benchmarks, and I asked the questions and reviewed the results.

![A robot uses large scissors to cut the ending ING off the word SEARCHING, and the endings ED and ES are already on the ground](/assets/robot-cuts-word-ending.png){: .center-image width="1400" height="853" }

## The Problem

The search matches the start of a word. If you type "catskill", it also finds "catskills". That covers a lot, but it only works in one direction. A search for "catskills" did not find my post about [Piaule Catskill]({% post_url 2026-04-04-piaule-catskill %}), and "hotels" found nothing at all.

A stemmer solves this by reducing each word to a common stem. "scraping" and "scraped" both become "scrape", so they match each other.

## Stemming in the Browser

GitHub Pages does not run custom Jekyll plugins, and Liquid is not a good place for a stemming algorithm. But the index does not need to contain the stems. The browser can calculate them after it has loaded the index:

```javascript
// Many posts have the same words, so normalize and stem each word one time.
const preparedWords = new Map();
function prepareWord(word) {
  if (!preparedWords.has(word)) {
    const text = normalize(word);
    preparedWords.set(word, { text, stem: window.stem(text) });
  }
  return preparedWords.get(word);
}

// "dock" matches "docker" because of the start, and "scraping" matches "scrape" because of the stem.
function isMatch(word, term) {
  return word.text.startsWith(term.text) || word.stem === term.stem;
}
```

The old match on the start of a word is still there, so the results still appear while you type.

The stemmer itself is a small JavaScript version of the [English Snowball stemmer](https://snowballstem.org/algorithms/english/stemmer.html). I used the same family of stemmers for my PHP search engine back in 2015, then as [a PECL package]({% post_url 2015-02-22-snowball-stemming-in-php %}).

## Is It Worth It?

Claude first advised against Snowball. It suggested a rule of about five lines that removes the plural ending from the query. That sounded reasonable, but I wanted to see numbers, so we built the real thing and compared them.

The test has 48 searches with different word forms, such as "migrations" and "databases". Claude picked the post that a visitor most likely wants for each one before running the test:

| Version | Right post first | No results |
| --- | --- | --- |
| Without stemming | 28 of 48 | 11 |
| Plural rule | 37 of 48 | 5 |
| Snowball | 46 of 48 | 0 |

The searches were chosen to test word forms, so the difference in normal use is smaller. But the simple rule did not win.

## Is It Correct?

I did not want to trust a generated stemmer just because the code looked right. Luckily, this is easy to check, because Snowball has official implementations to compare with. The new stemmer gives the same result as the official C, JavaScript and Python versions for 1.2 million words. About 250,000 of those are real words, and the rest are made up to trigger the rare rules.

The same review found a real problem: one regular expression became very slow for extremely long words. That was a quick fix for Claude.

## What It Costs

- **Download:** The stemmer is 5 KB, or 1.9 KB compressed.
- **Startup:** Preparing the 3,500 different words in the index takes about 7 ms on my Mac, and 29 ms with the CPU slowed down four times to imitate a phone. The browser then keeps the stems for four hours, so the next page does not have to calculate them again.
- **Precision:** A stemmer sometimes matches too much. "containers" now also finds every post with the word "contain". The Docker post is still first, so I can live with that.

## Other Fixes

I also cleaned up a few other things in the search:

- **Stop words in YAML need quotes.** My list of stop words contained `on`, `off` and `no`, which YAML reads as true and false. They had never been removed from the index.
- **Stop words in the query are ignored.** "it's a snowflake" used to find nine posts, because "it" matched words like "item". Now it only finds the posts that mention Snowflake.
- **Posts that match more of the words come first**, and a match in the title or a tag counts more.
- **The [related posts]({% post_url 2026-04-07-related-posts-with-tfidf %}) use the stemmer too.** "search" and "searching" now count as the same term when the blog compares two posts.

## Conclusion

The first version of the search was a good base. The index has the same format as before, and all of the new logic runs in the browser. There is still no handling of typos.

You can find the full code on GitHub: [stemmer.js](https://github.com/markusos/markusos.github.io/blob/master/assets/js/stemmer.js) and [search.js](https://github.com/markusos/markusos.github.io/blob/master/assets/js/search.js). Or just try the [search]({{ site.baseurl }}/search/).
