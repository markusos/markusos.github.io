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
    .filter((link) => link.querySelector('img, video') && /\.(png|jpe?g|gif|mp4)$/i.test(link.pathname));
  let links = [];

  // The browser scrolls from photo to photo, so a swipe works without extra code.
  const currentIndex = () => Math.round(slides.scrollLeft / slides.clientWidth);

  // The photo that the viewer moves to. During a smooth scroll, it is ahead of currentIndex().
  let target = 0;
  let scrollEnd;

  function show(index, behavior) {
    clearTimeout(scrollEnd);
    target = index;
    slides.scrollTo({ left: index * slides.clientWidth, behavior });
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

  function largeCopy(link) {
    const thumbnail = link.querySelector('img, video');
    if (thumbnail.tagName === 'VIDEO') return thumbnail.cloneNode();

    const image = new Image();
    image.loading = 'lazy';
    image.alt = thumbnail.alt;
    image.className = thumbnail.className;
    image.sizes = '100vw';
    // If the screen has more pixels than the largest copy, show the original file.
    const [, largest] = thumbnail.srcset.match(/ (\d+)w$/) || [];
    if (largest >= window.innerWidth * window.devicePixelRatio) image.srcset = thumbnail.srcset;
    image.src = link.href;
    const width = Number(thumbnail.getAttribute('width'));
    if (width && width < SMALL_WIDTH) image.width = width * 2;
    // With "sizes", the browser stretches the image to the screen. Text in a screenshot is not sharp then.
    else if (width) image.style.maxWidth = `min(100%, ${width}px)`;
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
    // The browser selects the slides, and their focus ring is a line around the whole screen.
    viewer.focus();
    document.documentElement.classList.add('menu-open', 'viewer-open');
    show(index, 'instant');
    updateControls();
  });

  slides.addEventListener('scroll', () => {
    updateControls();
    // A swipe also changes the photo, so read the position when the scroll stops.
    clearTimeout(scrollEnd);
    scrollEnd = setTimeout(() => { target = currentIndex(); }, 150);
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  viewer.querySelector('.photo-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => {
    document.documentElement.classList.remove('menu-open', 'viewer-open');
    // A video must not play in the closed viewer.
    slides.replaceChildren();
  });

  // A click beside the photo closes the viewer.
  slides.addEventListener('click', (event) => {
    if (!event.target.matches('img, video')) viewer.close();
  });

  // Listen on the document, because the focus leaves the viewer when a button with the focus becomes disabled.
  document.addEventListener('keydown', (event) => {
    if (!viewer.open || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    // Keep browser shortcuts, for example Alt and the left arrow to go back.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
})();
