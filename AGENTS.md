# AGENTS

Rules for AI agents that work in this repository. It is the source of the personal site [www.ostberg.dev](https://www.ostberg.dev).
Read the document for your task before you change something:

| Task | Document |
|---|---|
| Add or change a post, or an image in it | [docs/posts.md](docs/posts.md) |
| Draw or change a diagram | [docs/diagrams.md](docs/diagrams.md) |
| Add a photo | [docs/photos.md](docs/photos.md) |
| Run or change the tests | [docs/tests.md](docs/tests.md) |
| Change the menu | [README.md](README.md#menu) |

## Publication

GitHub Pages builds `master` and publishes it at once. There is no other check before that.

- Work on a branch, and open a pull request. Do not commit to `master`.
- Run `_tests/run` before each commit that changes the site, and report the result.
- Do not merge a pull request unless the owner asks for it.

## Text of the posts

The posts are in the voice of the owner. Do not rewrite their text, and do not add facts or opinions to them.
Correct a clear error only if the task asks for it. For a new fact in an old post, propose a dated update box.

## Limits of the build

- GitHub Pages builds the site with Jekyll 3.10, Liquid 4 and Ruby Sass 3.7. The versions are in `Gemfile.lock`.
- Only the plugins of GitHub Pages work. Do not add a plugin or a build step.
- Ruby Sass 3.7 does not have `@use` or the newer Sass functions.
- Jekyll publishes each file that is not in `exclude` in `_config.yml`, unless its name or its folder starts with `_` or a dot.

## Code

- The scripts of the site are plain JavaScript in `assets/js`, without a framework or a bundler.
- Each page must work in the light and in the dark theme, on a phone, with the keyboard and with a screen reader.
- Use the color variables in `css/main.scss`. The mixin `on-dark` has the styles for the dark theme.
- Without JavaScript, the text must be complete, and the menu button must lead to the links in the footer.
- Add a test for a new behavior, and for each bug that you correct.
- Write comments in short, full sentences. Explain the reason, not the code.

## Scripts

`_tests/run`, `_tests/links`, `_images/run` and `_previews/run` need Docker.

- `_images/run` and `_previews/run` have no option for help. They start the work with any argument, and they write to `assets`.
- After a script, look at `git status`. Commit only the files that belong to your change.
- Do not edit files in `assets/responsive`, `assets/previews` or `assets/thumbnails`, or `_data/images.json`. The scripts make them.
