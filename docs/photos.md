# Photos page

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
