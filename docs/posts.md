# Posts

Posts are in `_posts`. For photos, see [photos.md](photos.md). For diagrams, see [diagrams.md](diagrams.md).

## Add a post

1. Add the file `_posts/<date>-<name>.markdown`. Copy the front matter from a new post.
2. Set one category: `projects`, `work` or `travel`. Write a `description` of at most 160 characters for search results and shared links. The page does not show it.
3. If a tag is new, add a file for it to `_post_tags`, with a title and a description. The title must be the same as the tag. Use one word, because the search makes the address of the tag page from it.
4. If an image is large, run `_images/run`. See [Large images](#large-images).
5. Run `_previews/run`, and add the preview image to the front matter. See [Link preview images and thumbnails](#link-preview-images-and-thumbnails).
6. If the post has links to other sites, run `_tests/links --update`. See [tests.md](tests.md#links-to-other-sites).
7. Run `_tests/run`.

A post with the tag `Dev` shows a note about its age after five years. The note is in `_includes/dated-note.html`.

## Sections

A post with at least four `##` headings and 750 words shows the list "On this page".
The list comes from the headings, so the post itself needs no change. The limits are in `_includes/post-contents.html`.

## Images

Give each image a description, and its real width and height:

    ![A robot ...](/assets/robot-brew.png){: .center-image width="1400" height="958" }

A click on an image opens it in the viewer of the photos page. The image needs no link, because the script adds one.
The viewer shows the description below the image.

The image must work on a light and on a dark page, so look at a transparent image in both themes.

### Large images

After you add or replace a JPEG or PNG image over 80 KB in a post, run `_images/run`. It needs Docker and a network connection.
It makes smaller WebP copies in `assets/responsive` and a list of them in `_data/images.json`.
The post layout then offers the copies to the browser. The post itself needs no change.
Run it again after you remove an image. It deletes the copies that the site no longer uses.

### Large animations

Use a GIF in the post. If it is over 500 KB, run `_images/video assets/<name>.gif`. It needs `ffmpeg`.
It makes `<name>.mp4` and `<name>-poster.jpg`, and the post layout shows the video in place of the GIF.
Keep the GIF. The feed uses it, and so does a browser that cannot play the video.

### Change an image

Cloudflare and the browser can keep an image for 31 days. Give a changed image a new file name, or readers can see the old one.
They keep a page for 10 minutes. During this time, an old copy of the page can show a broken image if you delete the old file.

### Robot pictures

Many posts start with a picture of the same robot. The files are `assets/robot-<name>.png`. An image generator makes them, with an existing robot picture as the reference.

- The colors are cyan and dark navy, with thick navy outlines.
- The background is transparent, and the picture is 1400 px wide.
- Before you use a picture, check each letter, the hands, and how the robot holds its tools.
- Reduce the file to 256 colors, for example with `pngquant`.

## Link preview images and thumbnails

After you add or delete a post, or change its title or first image, run `_previews/run`. It needs Docker and a network connection.
It makes `assets/previews/<name>.jpg` for each post, where `<name>` is the file name without the date.
It also makes `assets/thumbnails/<name>.webp` for the lists of posts. A post without an image gets no thumbnail, and the lists show only its text.
The script deletes the images of posts that no longer exist.
Then add the preview image to the front matter of the post. The lists find the thumbnail by the same name:

    image: /assets/previews/<name>.jpg

Both show the first PNG, GIF or JPEG image of the post. To use another image, add its address before you run the script:

    preview_photo: /assets/<photo>.jpg

All pages that are not posts share `assets/previews/site-card.jpg`. Its text and its portrait are in `SITE_CARD` in `_previews/previews.js`. Run `_previews/run` after you change them.
