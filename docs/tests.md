# Tests

Run all tests with `_tests/run`. The script needs Docker and a network connection.
It builds the site with the Ruby version in `.ruby-version`, then tests it in Chromium, Firefox and WebKit.
Do not start two runs at the same time, because they use the same copy of the site.

Extra arguments go to Playwright:

    _tests/run --project=webkit
    _tests/run -g "tag cloud"

Screenshots of failed tests are in `_tests/results`.

| File | Checks |
|---|---|
| `_tests/files.spec.js` | The files of the built site, for example links, images and descriptions |
| `_tests/pages.spec.js` | Each page in Chromium, with the accessibility checks |
| `_tests/behavior/*.spec.js` | What visitors can do, in each browser. Each file has one topic, for example the menu or the search |
| `_tests/links.spec.js` | Links to other sites, only with `_tests/links` |

## Accessibility

The tests also look for accessibility problems on each page, in the menu and in the photo viewer.
They do this in both themes, on a phone and on a desktop.
They use three scanners: axe, IBM Equal Access and HTML CodeSniffer. To run only the checks on each page:

    _tests/run --project=pages

## Links to other sites

Run `_tests/links` from time to time to find broken links to other sites. `_tests/run` does not include this check.

    _tests/links
    _tests/links -g "github.com"

Some sites block automated tests. If such a link opens in your browser, add the start of its address to `_tests/links.yml`.
The check then skips the link, but it still fails if the page does not exist.

`_tests/links.json` keeps the final address and the title of each linked page, and phrases such as "permanently closed".
The check lists each page that changed, but it does not fail. Look at the page, then save the new values:

    _tests/links --update

Do this also after you add a link.
