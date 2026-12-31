---
layout: post
title:  "Safari Turned My Light Theme Dark"
description: "Adaptive Dark Mode in Safari 27.3 made my light theme dark, and my theme switch looked broken. The fix is one line of CSS."
image: /assets/previews/safari-adaptive-dark-mode.jpg
date:   2026-12-27 12:00:00
categories: projects
tags:
    - Dev
    - Web
    - JavaScript
---

This site has a switch for light and dark mode. This week I noticed that it did not work on my iPhone. The cause was not in my code. It was a new feature in Safari 27.3, which Apple released with iOS 27.3 on December 14, 2026. The fix is one line of CSS.

## The Symptoms

My phone uses dark mode. The home page loaded dark, and the switch changed it to light. The next page was dark again, and there the switch did nothing that I could see.

It looked like a storage or caching bug, so I started there and found nothing that explained it. Then a diagnostic page and a screen recording showed the real problem: the page reported a light theme and a light background, while the screen was dark.

## Adaptive Dark Mode

[Adaptive Dark Mode](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/) makes light pages dark when the device is in dark mode. The visitor turns it on, and can turn it off again for one website:

[![The Adaptive Dark Mode menu in Safari on an iPhone, set to On, with the option Turn Off for This Website](/assets/safari-adaptive-dark-mode-menu.jpg){: .center-image width="1600" height="1200" }](/assets/safari-adaptive-dark-mode-menu.jpg)

Two details explain my confusion:

- **Safari leaves a site alone if it declares dark mode support** with `color-scheme`. My site has a dark theme, but I had never declared it, so Safari judged each page by its colors.
- **The page cannot detect the change.** Safari gives JavaScript the original colors, so every check on the page said that it was light.

The switch had worked the whole time. Safari darkened the light theme after I selected it. The only sign is a short message in the address bar:

[![Hacker News in Safari on an iPhone with dark colors, and the text Applying Dark Mode in the address bar](/assets/safari-applying-dark-mode.jpg){: .center-image width="1600" height="900" }](/assets/safari-applying-dark-mode.jpg)

## The Fix

Declare `color-scheme` for each theme. For the light theme, `color-scheme: light` was not enough, and Safari still darkened the page. The keyword that matters is `only`:

```css
:root {
  color-scheme: only light;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
  }
}

:root[data-theme="dark"] {
  color-scheme: dark;
}
```

Apple lists this opt-out in the [Safari 27.3 release notes](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes).

Use it only if your site has its own dark theme. A visitor who turns on Adaptive Dark Mode wants dark pages, and for a site without a dark theme, Safari's version may be better than none.
