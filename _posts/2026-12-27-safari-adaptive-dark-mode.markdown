---
layout: post
title:  "Safari Turned My Light Theme Dark"
image: /assets/previews/safari-adaptive-dark-mode.jpg
date:   2026-12-27 12:00:00
categories: projects
tags:
    - Dev
    - Web
    - JavaScript
---

This site has a switch for light and dark mode. This week I noticed that it did not work on my iPhone. I could select light mode on the home page, but the About page came up dark, and the switch did nothing. The cause was not in my code. It was a new feature in Safari 27.3, which Apple released with iOS 27.3 on December 14, 2026. The fix is one line of CSS.

## The Symptoms

My phone uses dark mode. This is what I saw:

- The home page loaded dark, and the switch changed it to light.
- The next page loaded dark again, as if the site had forgotten my choice.
- The switch on that page did nothing that I could see.
- My tests in Chromium, Firefox and WebKit all passed.

That looks like a storage or caching bug, so that is where I started. The theme choice is in `localStorage`, and I spent time on blocked storage, old cached scripts and the order of the scripts on the page. I fixed some real weaknesses on the way, but not the bug.

What finally helped was a diagnostic page and a screen recording from the phone. The page reported the light theme, with the correct attribute, the correct stored choice and a light background color. The screen was dark.

## Adaptive Dark Mode

Safari 27.3 for iPhone, iPad and Mac introduced [Adaptive Dark Mode](https://webkit.org/blog/18541/introducing-adaptive-dark-mode/). When the device is in dark mode and the feature is on, Safari looks at the colors of a page. If the page is mostly light, Safari makes it dark.

[![The Adaptive Dark Mode menu in Safari on an iPhone, set to On, with the option Turn Off for This Website]({{site.url}}/assets/safari-adaptive-dark-mode-menu.jpg){: .center-image width="1600" height="1200" }]({{site.url}}/assets/safari-adaptive-dark-mode-menu.jpg)

The page menu in Safari shows the setting. It works only when the visitor turns it on, and a visitor can turn it off again for one website.

Two details in the announcement explain my confusion:

- **Sites that declare dark mode support are left alone.** They do that with `color-scheme: light dark`. My site has a dark theme, but I had only written a media query for it. I had never declared `color-scheme`, so Safari had to judge each page by its colors.
- **The page cannot detect it.** Safari gives JavaScript the original colors. Every check that I ran on the page said that it was light, because as far as the page knew, it was.

So the site worked the whole time. The home page loaded in my own dark theme, and Safari had nothing to do. The next page loaded in light mode, as I had asked, and Safari darkened it.

## The Fix

My first attempt was to declare the scheme of each theme, with `color-scheme: light` for the light one. Safari still darkened the page. The keyword that matters is `only`:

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

`only light` tells the browser that this page supports light mode, and that the browser must not override it. Apple lists this opt-out in the [Safari 27.3 release notes](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes). The WebKit announcement writes it as `light only`. Both orders are valid.

If your site has no theme switch and always uses light colors, you can also set it in the HTML:

```html
<meta name="color-scheme" content="only light">
```

Think before you do that. A visitor who turns on Adaptive Dark Mode has asked for dark pages. I opt out because this site has its own dark theme, and light mode is something the visitor selects here. For a site without a dark theme, Safari's version may be better than none.

## Testing It

The WebKit build in Playwright is not Safari on an iPhone, so my tests cannot show Adaptive Dark Mode itself. They can make sure that nobody removes the opt-out:

```js
test('the light theme opts out of Safari Adaptive Dark Mode', async ({ page }) => {
  await page.goto('/');
  await page.locator('#theme-toggle').click();
  const scheme = await page.evaluate(
    () => getComputedStyle(document.documentElement).colorScheme);
  // Browsers report "only light" or "light only".
  expect(scheme.split(' ').sort()).toEqual(['light', 'only']);
});
```

The real check still needs a phone in dark mode with the feature turned on. While Safari changes a page, the address bar briefly shows "Applying Dark Mode":

[![Hacker News in Safari on an iPhone with dark colors, and the text Applying Dark Mode in the address bar]({{site.url}}/assets/safari-applying-dark-mode.jpg){: .center-image width="1600" height="900" }]({{site.url}}/assets/safari-applying-dark-mode.jpg)

Hacker News has no dark theme of its own, so it is a good page to try.

## Conclusion

If your site has a theme switch, declare `color-scheme` for each theme, and use `only light` for the light one. And if a page looks wrong while every value in it is right, ask what the browser does after your code has finished.
