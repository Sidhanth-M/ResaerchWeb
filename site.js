(() => {
  const reader = document.querySelector('#post-reader');
  const overview = reader.closest('.research-overview');
  const cards = overview.querySelector('.post-grid');
  const previous = reader.querySelector('#previous-note');
  const next = reader.querySelector('#next-note');
  const title = document.querySelector('#post-title');
  const body = document.querySelector('#post-body');
  const postLinks = [...document.querySelectorAll('[data-post]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let activePost = -1;
  let syncing = false;
  let closing = false;
  function requestedPost() {
    return postLinks.findIndex(link => link.hash === location.hash);
  }

  function renderPost(index) {
    methodPath.teardown();
    const link = postLinks[index];
    const post = link.closest('article');
    title.textContent = link.textContent;
    // Every card in index.html needs a <template class="post-content">.
    body.replaceChildren(post.querySelector('.post-content').content.cloneNode(true));
    previous.hidden = index === 0;
    next.hidden = index === postLinks.length - 1;
  }

  function play(animations) {
    if (reducedMotion.matches) return;
    const effects = animations.map(([element, frames, duration, delay = 0]) => element.animate(frames, {
      duration,
      delay,
      easing: 'cubic-bezier(.22, .75, .29, 1)',
      fill: 'both',
    }));
    const finishEarly = () => {
      if (reducedMotion.matches) effects.forEach(animation => animation.finish());
    };
    reducedMotion.addEventListener('change', finishEarly);
    return Promise.all(effects.map(animation => animation.finished)).finally(() => {
      reducedMotion.removeEventListener('change', finishEarly);
      effects.forEach(animation => animation.cancel());
    });
  }

  const resting = { opacity: 1, transform: 'none' };

  function animateOverview(index, opening) {
    return play(postLinks.map((link, position) => {
      const card = link.closest('article');
      const lifted = position === index
        ? { opacity: .86, transform: 'translateY(-6px) scale(1.02)' }
        : { opacity: .34, transform: 'scale(.98)' };
      return [card, opening ? [resting, lifted] : [lifted, resting], opening ? 175 : 255];
    }));
  }

  function revealNote(direction) {
    const header = reader.querySelector('.reader-header');
    if (body.querySelector('.method-panels')) {
      return play([[header, [{ opacity: 0 }, resting], 215]]);
    }
    const panels = [...body.querySelectorAll('.highlight-panel')];
    const offset = direction ? { opacity: 0, transform: `translateX(${direction * 13}px)` } : { opacity: 0, transform: 'translateY(8px)' };
    return play([
      [header, [{ opacity: 0 }, resting], 215],
      ...panels.map((panel, index) => [panel, [offset, resting], 290, 60 + index * 85]),
    ]);
  }

  async function syncPost() {
    if (syncing) return;
    syncing = true;
    overview.setAttribute('aria-busy', 'true');
    try {
      while (requestedPost() !== activePost) {
        const index = requestedPost();
        if (index < 0) {
          methodPath.teardown();
          const elsewhere = location.hash && location.hash !== '#notes';
          if (!elsewhere) await play([[reader, [resting, { opacity: 0, transform: 'translateY(5px)' }], 170]]);
          reader.hidden = true;
          cards.hidden = false;
          const link = postLinks[activePost];
          link.setAttribute('aria-expanded', 'false');
          if (elsewhere) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' });
          else {
            link.focus({ preventScroll: true });
            link.scrollIntoView({ block: 'nearest', behavior: 'instant' });
          }
          if (!location.hash || location.hash === '#notes') await animateOverview(activePost, false);
        } else if (activePost < 0) {
          const link = postLinks[index];
          if (link.getBoundingClientRect().top >= 0 && link.getBoundingClientRect().bottom <= innerHeight) {
            await animateOverview(index, true);
          }
          link.setAttribute('aria-expanded', 'true');
          renderPost(index);
          cards.hidden = true;
          reader.hidden = false;
          overview.scrollIntoView({ block: 'start', behavior: 'instant' });
          methodPath.setup(body.querySelector('.method-panels'));
          title.focus({ preventScroll: true });
          await revealNote(0);
        } else {
          const direction = Math.sign(index - activePost);
          await play([[body, [resting, { opacity: 0, transform: `translateX(${-direction * 10}px)` }], 160]]);
          postLinks[activePost].setAttribute('aria-expanded', 'false');
          postLinks[index].setAttribute('aria-expanded', 'true');
          renderPost(index);
          overview.scrollIntoView({ block: 'start', behavior: 'instant' });
          methodPath.setup(body.querySelector('.method-panels'));
          title.focus({ preventScroll: true });
          await revealNote(direction);
        }
        activePost = index;
      }
    } finally {
      closing = false;
      overview.removeAttribute('aria-busy');
      syncing = false;
    }
  }

  function closePost() {
    if (syncing || closing || activePost < 0) return;
    closing = true;
    if (history.state?.foldNoteOpened) {
      history.back();
    } else {
      history.replaceState(null, '', '#notes');
      syncPost();
    }
  }

  function movePost(step) {
    const link = postLinks[activePost + step];
    if (syncing || closing || !link) return;
    history.replaceState(history.state, '', link.hash);
    syncPost();
  }

  previous.addEventListener('click', () => movePost(-1));
  next.addEventListener('click', () => movePost(1));
  for (const link of postLinks) {
    link.setAttribute('aria-controls', reader.id);
    link.setAttribute('aria-expanded', 'false');
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (syncing || activePost >= 0) return;
      link.focus({ preventScroll: true });
      history.pushState({ foldNoteOpened: true }, '', link.hash);
      syncPost();
    });
  }

  reader.querySelector('.reader-close').addEventListener('click', closePost);
  reader.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    closePost();
  });

  window.addEventListener('popstate', syncPost);
  window.addEventListener('hashchange', syncPost);
  syncPost();
})();

(() => {
  const section = document.querySelector('#featured-in');
  const controls = section?.querySelector('.press-controls');
  const dotsWrap = section?.querySelector('.press-dots');
  const slides = [...(section?.querySelectorAll('.press-slides .press-card') ?? [])];
  if (!controls || !slides.length) return;

  const count = controls.querySelector('.press-count');
  const dots = [...(dotsWrap?.querySelectorAll('[data-press-index]') ?? [])];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let sliding = false;

  function syncIndicators() {
    count.textContent = `${current + 1} of ${slides.length}`;
    for (const [index, dot] of dots.entries()) {
      dot.setAttribute('aria-current', String(index === current));
    }
  }

  async function showSlide(target, direction) {
    if (sliding || target === current) return;
    const outgoing = slides[current];
    const incoming = slides[target];
    current = target;
    const animate = !reducedMotion.matches;
    outgoing.classList.toggle('is-leaving', animate);
    outgoing.classList.remove('is-current');
    outgoing.inert = true;
    incoming.classList.add('is-current');
    incoming.inert = false;
    syncIndicators();
    if (!animate) return;

    sliding = true;
    const neutral = { opacity: 1, transform: 'translateX(0)' };
    const timing = { duration: 360, easing: 'cubic-bezier(.22, .8, .28, 1)', fill: 'both' };
    const movement = [
      outgoing.animate([neutral, { opacity: 0, transform: `translateX(${-direction * 4.5}%)` }], timing),
      incoming.animate([{ opacity: 0, transform: `translateX(${direction * 4.5}%)` }, neutral], timing),
    ];
    const finishEarly = () => {
      if (reducedMotion.matches) movement.forEach(animation => animation.finish());
    };
    reducedMotion.addEventListener('change', finishEarly);
    try {
      await Promise.all(movement.map(animation => animation.finished));
    } finally {
      reducedMotion.removeEventListener('change', finishEarly);
      outgoing.classList.remove('is-leaving');
      for (const animation of movement) animation.cancel();
      sliding = false;
    }
  }

  for (const button of controls.querySelectorAll('[data-press-step]')) {
    button.addEventListener('click', () => {
      const step = Number(button.dataset.pressStep);
      const target = (current + step + slides.length) % slides.length;
      showSlide(target, step);
    });
  }

  for (const dot of dots) {
    dot.addEventListener('click', () => {
      const target = Number(dot.dataset.pressIndex);
      showSlide(target, Math.sign(target - current) || 1);
    });
    dot.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const target = (current + step + slides.length) % slides.length;
      dots[target]?.focus({ preventScroll: true });
      showSlide(target, step);
    });
  }

  syncIndicators();
  controls.hidden = false;
  if (dotsWrap) dotsWrap.hidden = false;
})();

(() => {
  const control = document.querySelector('.structure-info');
  const button = control.querySelector('button');
  const details = document.querySelector('#structure-details');
  let pinned = false;

  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open));
    details.hidden = !open;
  }

  control.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') setOpen(true);
  });
  control.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch' && !pinned) setOpen(false);
  });
  button.addEventListener('click', () => {
    pinned = !pinned;
    setOpen(pinned);
  });
  document.addEventListener('pointerdown', event => {
    if (!details.hidden && !control.contains(event.target)) {
      pinned = false;
      setOpen(false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !details.hidden) {
      event.preventDefault();
      pinned = false;
      setOpen(false);
      button.focus({ preventScroll: true });
    }
  });
})();

(() => {
  const layout = document.querySelector('.award-layout');
  const list = layout?.querySelector('.award-list');
  const trophy = layout?.querySelector('.award-art');
  if (!layout || !list || !trophy) return;
  for (const [index, award] of [...list.children].entries()) award.style.setProperty('--award-index', index);
  layout.classList.add('will-reveal');
  const reveal = () => layout.classList.add('is-revealed');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      reveal();
      observer.disconnect();
    }, { threshold: .35 }).observe(list);
    new IntersectionObserver(([entry]) => trophy.classList.toggle('is-visible', entry.isIntersecting)).observe(trophy);
  } else {
    reveal();
    trophy.classList.add('is-visible');
  }
})();
