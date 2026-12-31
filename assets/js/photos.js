// Show the photos of the photos page and the images of a post in full screen.
// Without this script, a photo links to its image file.
(function () {
  const viewer = document.getElementById('photo-viewer');
  if (!viewer || typeof viewer.showModal !== 'function') return;

  const slides = viewer.querySelector('.photo-slides');
  const previous = viewer.querySelector('.photo-previous');
  const next = viewer.querySelector('.photo-next');
  const fullSize = viewer.querySelector('.photo-full-size');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // An image narrower than this, for example a picture of a Kublet app, is two times as large in the viewer.
  const SMALL_WIDTH = 400;

  // _images/images.js makes no copies wider than this.
  const MAX_COPY_WIDTH = 1400;

  // Many images in posts have no link. A link makes them work with the keyboard too.
  // A video with buttons gets no link, because the buttons would open it.
  document.querySelectorAll('.post-content img, .post-content video:not([controls])').forEach((image) => {
    if (image.closest('a')) return;
    const link = document.createElement('a');
    link.href = image.src;
    image.replaceWith(link);
    link.append(image);
  });

  // animations.js can remove a link or change a video to a GIF later, so find the links again for each click.
  const findLinks = () => [...document.querySelectorAll('.photo-grid a, .post-content a')]
    .filter((link) => link.querySelector('img, video') && /\.(png|jpe?g|gif|svg|mp4)$/i.test(link.pathname));
  let links = [];

  // The browser scrolls from photo to photo, so a swipe works without extra code.
  const currentIndex = () => Math.round(slides.scrollLeft / slides.clientWidth);

  // The photo that the viewer moves to. During a smooth scroll, it is ahead of currentIndex().
  let target = 0;
  let scrollEnd;

  function show(index, behavior) {
    cancelAnimationFrame(scrollEnd);
    target = index;
    slides.scrollTo({ left: index * slides.clientWidth, behavior });
  }

  // The scroll is at its end after some frames without a scroll event. Count frames, not milliseconds,
  // because a busy browser can pause in the middle of a scroll.
  function waitForScrollEnd(frames) {
    scrollEnd = requestAnimationFrame(() => {
      if (frames > 1) waitForScrollEnd(frames - 1);
      else target = currentIndex();
    });
  }

  function step(change) {
    const index = Math.min(Math.max(target + change, 0), links.length - 1);
    show(index, reducedMotion.matches ? 'instant' : 'smooth');
  }

  function updateControls() {
    const index = currentIndex();
    previous.disabled = index === 0;
    next.disabled = index === links.length - 1;
    if (fullSize && links[index]) fullSize.href = links[index].href;
  }

  // Limit an image or a video to its real width, or let it grow.
  function setSize(media, realWidth, ratio, canGrow) {
    if (canGrow) {
      // Set only the height. The browser finds the width from it, also when _sass/_photos.scss makes the image lower.
      // The box then fits the picture, so a click beside it closes the viewer.
      media.style.width = 'auto';
      media.style.height = `min(${(realWidth * 2) / ratio}px, ${100 / ratio}vw)`;
    } else if (realWidth) {
      // With "sizes", the browser stretches the image to the screen. Text in a screenshot is not sharp then.
      media.style.setProperty('--image-width', `${realWidth}px`);
    }
  }

  function largeCopy(link) {
    const thumbnail = link.querySelector('img, video');
    const width = Number(thumbnail.getAttribute('width'));
    const height = Number(thumbnail.getAttribute('height'));
    // A photo on the photos page has no "width". Before it loads, use the shape of the screen.
    const ratio = width / height || thumbnail.naturalWidth / thumbnail.naturalHeight
      || window.innerWidth / window.innerHeight;
    // An SVG is sharp at each size.
    const canGrow = width > 0 && (width < SMALL_WIDTH || link.pathname.endsWith('.svg'));

    if (thumbnail.tagName === 'VIDEO') {
      const video = thumbnail.cloneNode();
      setSize(video, width, ratio, canGrow);
      return video;
    }

    const image = new Image();
    image.loading = 'lazy';
    image.alt = thumbnail.alt;
    image.className = thumbnail.className;

    const pixels = Math.min(window.innerWidth, window.innerHeight * ratio) * window.devicePixelRatio;
    const largestCopy = Number(thumbnail.srcset.match(/ (\d+)w$/)?.[1]);
    // Without a "width", a largest copy below the maximum width has the width of the original.
    const realWidth = width || (largestCopy < MAX_COPY_WIDTH ? largestCopy : 0);
    const originalIsWider = realWidth ? realWidth > largestCopy : largestCopy === MAX_COPY_WIDTH;
    // Show the original file only if it has more pixels than the largest copy and the screen can use them.
    if (largestCopy && !(originalIsWider && pixels > largestCopy)) {
      image.srcset = thumbnail.srcset;
      image.sizes = `min(100vw, ${100 * ratio}vh)`;
    }
    image.src = link.href;
    setSize(image, realWidth, ratio, canGrow);
    return image;
  }

  function addSlides() {
    slides.replaceChildren(...links.map((link) => {
      const slide = document.createElement('figure');
      const image = largeCopy(link);
      const caption = document.createElement('figcaption');

      const entry = link.closest('.photo-entry');
      if (entry) {
        const title = document.createElement('strong');
        title.textContent = entry.querySelector('h2').textContent;
        caption.append(title);
      }

      // A screen reader already reads this text as the description of the image.
      const description = document.createElement('span');
      description.textContent = image.alt || image.getAttribute('aria-label');
      description.setAttribute('aria-hidden', 'true');
      caption.append(description);

      slide.append(image, caption);
      return slide;
    }));
  }

  // The blur of the page has the same duration in _sass/_photos.scss.
  function fade(opacity) {
    const duration = reducedMotion.matches ? 0 : 150;
    return viewer.animate({ opacity }, { duration, easing: 'ease-out', fill: 'forwards' });
  }

  // The animation that closes the viewer when it ends.
  let fadeOut = null;

  function closeViewer() {
    if (fadeOut) return;
    document.documentElement.classList.remove('viewer-open');
    // The reader can close the viewer before it is fully visible, so start from its current opacity.
    fadeOut = fade([getComputedStyle(viewer).opacity, 0]);
    fadeOut.onfinish = () => viewer.close();
  }

  document.addEventListener('click', (event) => {
    // Keep the normal ways to open a link in a new tab and to download it.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (!link || viewer.contains(link)) return;
    const found = findLinks();
    const index = found.indexOf(link);
    if (index === -1) return;
    event.preventDefault();
    links = found;
    addSlides();
    viewer.showModal();
    fade([0, 1]);
    // The viewer has "autofocus", because the focus ring of the slides is a line around the whole screen.
    // Chromium ignores "autofocus" on a dialog and selects the slides, so move the focus here too.
    viewer.focus();
    document.documentElement.classList.add('dialog-open', 'viewer-open');
    show(index, 'instant');
    updateControls();
  });

  slides.addEventListener('scroll', () => {
    updateControls();
    // A swipe also changes the photo, so read the position when the scroll stops.
    cancelAnimationFrame(scrollEnd);
    waitForScrollEnd(10);
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  viewer.querySelector('.photo-close').addEventListener('click', closeViewer);
  // Escape
  viewer.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeViewer();
  });
  viewer.addEventListener('close', () => {
    // A second Escape closes the viewer during the fade in Chromium. The old fade must not close the viewer
    // after the reader opens it again.
    fadeOut?.cancel();
    fadeOut = null;
    document.documentElement.classList.remove('dialog-open', 'viewer-open');
    // A video must not play in the closed viewer.
    slides.replaceChildren();
  });

  // A click beside the photo and its description closes the viewer.
  const isBeside = (event) => !event.target.closest('img, video, figcaption');
  // Some browsers keep an old selection after a click beside the text.
  slides.addEventListener('mousedown', (event) => {
    if (isBeside(event)) window.getSelection().removeAllRanges();
  });
  slides.addEventListener('click', (event) => {
    // The reader can start or end a selection of the description beside it. That is not a click to close.
    if (isBeside(event) && window.getSelection().isCollapsed) closeViewer();
  });

  // Listen on the document, because the focus leaves the viewer when a button with the focus becomes disabled.
  document.addEventListener('keydown', (event) => {
    if (!viewer.open || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    // Keep browser shortcuts, for example Alt and the left arrow to go back.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
    // On a low screen, a slide with a long description is higher than the screen.
    else slides.children[currentIndex()].scrollBy(0, event.key === 'ArrowUp' ? -40 : 40);
  });
})();
