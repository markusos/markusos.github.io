markusos.github.io
==================

The source of [www.ostberg.dev](https://www.ostberg.dev). Built with Jekyll, hosted on GitHub Pages.

Show the site on your computer with `bundle exec jekyll serve`. It needs the Ruby version in `.ruby-version`.

Run all tests with `_tests/run`. The script needs Docker and a network connection.

Documentation
-------------

- [Posts](docs/posts.md): add a post, its images, its link preview and its thumbnail
- [Diagrams](docs/diagrams.md): the style of the diagrams, and how to make one
- [Photos page](docs/photos.md): show a photo with or without a post
- [Tests](docs/tests.md): run the tests, and check the links to other sites
- [AGENTS.md](AGENTS.md): rules for AI agents that work in this repository

Menu
----

The links of the menu and the footer are in `_data/navigation.yml`. Each link in the menu needs an icon from `_data/icons.yml`.
To add an icon, copy its `viewBox` and path from [Font Awesome Free](https://fontawesome.com/search?ic=free) to that file.

License
-------

The code has the MIT License. You can use it for your own site.
The text, the photos and the pictures are not part of that license. All rights to them are reserved, so ask me before you use them.
[LICENSE](LICENSE) has the details, and lists the material from other people.
