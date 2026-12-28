markusos.github.io
==================

Built with Jekyll, hosted on GitHub

Generate static sites with: `bundle exec jekyll serve`

Tests
-----

Run all tests with `_tests/run`. The script needs Docker and a network connection.
It builds the site with the Ruby version in `.ruby-version`, then tests it in Chromium, Firefox and WebKit.

Extra arguments go to Playwright:

    _tests/run --project=webkit
    _tests/run -g "tag cloud"

Screenshots of failed tests are in `_tests/results`.

Link preview images
-------------------

After you add a post or change its title, run `_previews/run`. It needs Docker and a network connection.
It makes `assets/previews/<name>.jpg` for each post, where `<name>` is the file name without the date.
Then add the image to the front matter of the post:

    image: /assets/previews/<name>.jpg

The card shows the first image of the post. To use another image, add its address before you run the script:

    preview_photo: /assets/<photo>.jpg
