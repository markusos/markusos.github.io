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

Large images in posts
---------------------

After you add or replace a JPEG or PNG image over 80 KB in a post, run `_images/run`. It needs Docker and a network connection.
It makes smaller WebP copies in `assets/responsive` and a list of them in `_data/images.json`.
The post layout then offers the copies to the browser. The post itself needs no change.

Large animations in posts
-------------------------

Use a GIF in the post. If it is over 500 KB, run `_images/video assets/<name>.gif`. It needs `ffmpeg`.
It makes `<name>.mp4` and `<name>-poster.jpg`, and the post layout shows the video in place of the GIF.
Keep the GIF. The feed uses it, and so does a browser that cannot play the video.

Link preview images
-------------------

After you add a post or change its title, run `_previews/run`. It needs Docker and a network connection.
It makes `assets/previews/<name>.jpg` for each post, where `<name>` is the file name without the date.
Then add the image to the front matter of the post:

    image: /assets/previews/<name>.jpg

The card shows the first image of the post. To use another image, add its address before you run the script:

    preview_photo: /assets/<photo>.jpg
