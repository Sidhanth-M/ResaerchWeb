// Preview only: lets us compare the two color themes. Delete before merging.
(() => {
  const root = document.documentElement;
  const box = document.createElement('div');
  box.className = 'theme-preview';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Preview colors');
  box.innerHTML = '<button type="button" data-value="">Purple</button><button type="button" data-value="msu">Green</button>' +
    (location.pathname.endsWith('/changes.html') ? '<a href="index.html">Back to site</a>' : '<a href="changes.html">What changed</a>');
  function set(theme) {
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
    try { localStorage.setItem('preview-theme', theme); } catch {}
    for (const button of box.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.value === theme));
  }
  box.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) set(button.dataset.value);
  });
  let saved = '';
  try { saved = localStorage.getItem('preview-theme'); } catch {}
  set((new URLSearchParams(location.search).get('theme') ?? saved) === 'msu' ? 'msu' : '');
  document.body.append(box);
})();
