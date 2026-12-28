// Videos in posts play like a GIF. This script handles the cases where a video cannot or must not start by itself.
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Buttons inside a link would open the link, so remove the link first.
  function showControls(video) {
    const link = video.closest('a');
    if (link) link.replaceWith(video);
    video.controls = true;
  }

  function showGif(video) {
    const image = new Image();
    image.src = video.getAttribute('src').replace(/\.mp4$/, '.gif');
    image.alt = video.getAttribute('aria-label') || '';
    image.className = video.className;
    image.width = video.getAttribute('width');
    image.height = video.getAttribute('height');
    const link = video.closest('a');
    if (link) link.href = image.src;
    video.replaceWith(image);
  }

  document.querySelectorAll('.post-content video').forEach((video) => {
    if (reduceMotion) {
      video.autoplay = false;
      video.pause();
      showControls(video);
      return;
    }
    video.play().catch((error) => {
      // An iPhone in Low Power Mode does not allow autoplay.
      if (error.name === 'NotAllowedError') showControls(video);
      if (error.name === 'NotSupportedError') showGif(video);
    });
  });
})();
