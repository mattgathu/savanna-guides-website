// Field Story: Camping Moments, 2026. A loop plays only while it is on screen.
const loops = document.querySelectorAll('.sg-camp video[data-loop-video]');
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // No motion until the reader asks for it.
  for (const video of loops) video.controls = true;
} else {
  const watch = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) entry.target.play().catch(() => {});
      else entry.target.pause();
    }
  }, {rootMargin: '150px'});
  for (const video of loops) watch.observe(video);
}
