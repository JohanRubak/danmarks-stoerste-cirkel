const heroVideo = document.querySelector('#hero-video');
const heroClips = heroVideo?.dataset.clips.split('|') || [];

if (heroVideo && heroClips.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let clipIndex = -1;
  let attempts = 0;

  const playNextClip = () => {
    if (attempts >= heroClips.length) return;
    attempts++;
    clipIndex = (clipIndex + 1) % heroClips.length;
    heroVideo.addEventListener('canplay', () => heroVideo.play().catch(() => {}), { once: true });
    heroVideo.src = heroClips[clipIndex];
    heroVideo.load();
  };

  heroVideo.addEventListener('ended', () => {
    attempts = 0;
    playNextClip();
  });
  heroVideo.addEventListener('error', playNextClip);
  playNextClip();
}