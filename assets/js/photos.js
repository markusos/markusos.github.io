// Show the photos in full screen. Without this script, a photo links to its image file.
(function () {
  const viewer = document.getElementById('photo-viewer');
  const links = [...document.querySelectorAll('.photo-grid a')];
  if (!viewer || typeof viewer.showModal !== 'function') return;

  const slides = viewer.querySelector('.photo-slides');
  const previous = viewer.querySelector('.photo-previous');
  const next = viewer.querySelector('.photo-next');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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

  function updateButtons() {
    previous.disabled = currentIndex() === 0;
    next.disabled = currentIndex() === links.length - 1;
  }

  function addSlides() {
    for (const link of links) {
      const thumbnail = link.querySelector('img');
      const image = new Image();
      image.loading = 'lazy';
      image.alt = thumbnail.alt;
      image.sizes = '100vw';
      image.srcset = thumbnail.srcset;
      image.src = link.href;

      const caption = document.createElement('figcaption');
      caption.textContent = link.closest('.photo-entry').querySelector('h2').textContent;

      const slide = document.createElement('figure');
      slide.append(image, caption);
      slides.append(slide);
    }
  }

  links.forEach((link, index) => {
    link.addEventListener('click', (event) => {
      // Keep the normal ways to open a link in a new tab and to download it.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (!slides.children.length) addSlides();
      viewer.showModal();
      document.documentElement.classList.add('menu-open');
      show(index, 'instant');
      updateButtons();
    });
  });

  slides.addEventListener('scroll', () => {
    updateButtons();
    // A swipe also changes the photo, so read the position when the scroll stops.
    clearTimeout(scrollEnd);
    scrollEnd = setTimeout(() => { target = currentIndex(); }, 150);
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  viewer.querySelector('.photo-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => document.documentElement.classList.remove('menu-open'));

  // A click beside the photo closes the viewer.
  slides.addEventListener('click', (event) => {
    if (event.target.tagName !== 'IMG') viewer.close();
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
