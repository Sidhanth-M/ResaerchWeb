(() => {
  const hero = document.querySelector('.hero');
  const stars = hero.querySelector('.hero-stars');
  const starfield = stars.querySelector('.hero-starfield');
  const context = starfield.getContext('2d');
  const motion = matchMedia('(width > 45rem) and (prefers-reduced-motion: no-preference)');
  let visible = false;

  function drawStarfield() {
    const { clientWidth: width, clientHeight: height } = starfield;
    if (!context || !width || !height) return;

    const density = Math.min(window.devicePixelRatio || 1, 1.5);
    starfield.width = Math.round(width * density);
    starfield.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);

    let seed = 1567;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const count = Math.min(560, Math.round(width * height / 1725));
    for (let i = 0; i < count; i++) {
      const x = random();
      const y = random();
      const strength = random();
      const radius = .35 + strength ** 3 * .83;
      const dimBehindCopy = x < .38 && y > .29 && y < .69 ? .68 : 1;
      context.globalAlpha = (.19 + strength * .61) * dimBehindCopy;
      context.fillStyle = i % 5 === 0 ? '#d9dcec' : '#fff8ff';
      context.beginPath();
      context.arc(x * width, y * height, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function syncMotion() {
    stars.toggleAttribute('data-running', visible && motion.matches && !document.hidden);
  }

  new ResizeObserver(drawStarfield).observe(starfield);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }, { rootMargin: '-72px 0px 0px' }).observe(hero);

  motion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
})();
