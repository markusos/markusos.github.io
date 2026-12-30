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

The tests also look for accessibility problems on each page, in the menu and in the photo viewer.
They do this in both themes, on a phone and on a desktop.
They use three scanners: axe, IBM Equal Access and HTML CodeSniffer. To run only the checks on each page:

    _tests/run --project=pages

Links to other sites
--------------------

Run `_tests/links` from time to time to find broken links to other sites. `_tests/run` does not include this check.

    _tests/links
    _tests/links -g "github.com"

Some sites block automated tests. If such a link opens in your browser, add the start of its address to `_tests/links.yml`.
The check then skips the link, but it still fails if the page does not exist.

`_tests/links.json` keeps the final address and the title of each linked page, and phrases such as "permanently closed".
The check lists each page that changed, but it does not fail. Look at the page, then save the new values:

    _tests/links --update

Do this also after you add a link.

Menu
----

The links of the menu and the footer are in `_data/navigation.yml`. Each link in the menu needs an icon from `_data/icons.yml`.
To add an icon, copy its `viewBox` and path from [Font Awesome Free](https://fontawesome.com/search?ic=free) to that file.

Sections in posts
-----------------

A post with at least four `##` headings and 750 words shows the list "On this page".
The list comes from the headings, so the post itself needs no change. The limits are in `_includes/post-contents.html`.

Large images in posts
---------------------

After you add or replace a JPEG or PNG image over 80 KB in a post, run `_images/run`. It needs Docker and a network connection.
It makes smaller WebP copies in `assets/responsive` and a list of them in `_data/images.json`.
The post layout then offers the copies to the browser. The post itself needs no change.
Run it again after you remove an image. It deletes the copies that the site no longer uses.

A click on an image in a post opens it in the viewer of the photos page. The image needs no link, because the script adds one.
Add the class `diagram` to a transparent image with black text. The dark theme then shows the text in white.
A new diagram does not need this class if its colors work on a light and on a dark page. See `assets/mcp.svg` for an example.

Photos page
-----------

To show a photo from a post, add the class `photo` to the image:

    ![Kaaterskill Falls](/assets/kaaterskill_falls.jpeg){: .center-image .photo width="1200" height="1200" }

The title, the date and the link come from the post. Add `place: Catskills, NY` to its front matter to show the place.

To add a photo without a post, run `_images/photo <name> <photo>...`. It needs macOS and Docker.
For example: `_images/photo hudson-sunset ~/Downloads/IMG_1234.jpeg`.
It makes web copies without location data in `assets/photos`, and an entry in `_photos`.
Then write the title, the place and the descriptions in the entry. Text below the front matter is optional.

`/photos/` shows the newest year that has photos. Each older year has its own page, for example `/photos/2025/`.
If you change the date of an entry to a different year, or mark a photo in an old post, run `_images/years`.
It makes the pages that are missing in `photos`.

Large animations in posts
-------------------------

Use a GIF in the post. If it is over 500 KB, run `_images/video assets/<name>.gif`. It needs `ffmpeg`.
It makes `<name>.mp4` and `<name>-poster.jpg`, and the post layout shows the video in place of the GIF.
Keep the GIF. The feed uses it, and so does a browser that cannot play the video.

Link preview images and thumbnails
----------------------------------

After you add or delete a post, or change its title or first image, run `_previews/run`. It needs Docker and a network connection.
It makes `assets/previews/<name>.jpg` for each post, where `<name>` is the file name without the date.
It also makes `assets/thumbnails/<name>.webp` for the lists of posts. A post without an image gets no thumbnail, and the lists show only its text.
The script deletes the images of posts that no longer exist.
Then add the preview image to the front matter of the post. The lists find the thumbnail by the same name:

    image: /assets/previews/<name>.jpg

Both show the first image of the post. To use another image, add its address before you run the script:

    preview_photo: /assets/<photo>.jpg
