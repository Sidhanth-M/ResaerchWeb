// Opening turn and the Zoom in button for the 3D model.
(() => {
  const view = window.proteinView;
  const art = document.querySelector('.specimen-art');
  const button = document.querySelector('#zoom');
  const note = art.querySelector('.zoom-note');
  if (!view) {
    button.hidden = true;
    return;
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const full = { pitch: -.08, zoom: 1, dim: 0, focus: 0 };
  const meetingPoint = { yaw: .1, pitch: .05, zoom: 2.5, dim: .7, focus: 1 };
  let resumeSpin = false;
  let opening = false;

  button.addEventListener('click', () => {
    const zoomed = art.classList.toggle('is-zoomed');
    button.setAttribute('aria-pressed', String(zoomed));
    button.textContent = zoomed ? 'Zoom out' : 'Zoom in';
    note.innerHTML = zoomed
      ? '<b class="red">Red</b> is the working part of the fungal enzyme. <b class="yellow">Yellow</b> is the part of the designed protein that could block it.'
      : '';
    if (zoomed) resumeSpin = opening || view.isSpinning();
    view.spin(!zoomed && resumeSpin);
    view.animateTo(zoomed ? meetingPoint : full, 900);
  });

  if (reducedMotion.matches || location.hash) return;
  opening = true;
  art.classList.add('is-opening');
  view.spin(false);
  view.set({ yaw: -1, pitch: .05, zoom: 1.5, dim: .7, focus: 1 });
  view.animateTo({ yaw: 0, ...full }, 1200).then(() => {
    opening = false;
    art.classList.remove('is-opening');
    if (!art.classList.contains('is-zoomed')) view.spin(true);
  });
})();
