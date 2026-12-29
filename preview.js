// Preview only: lets us compare the two color themes. Delete before merging.
(() => {
  const root = document.documentElement;
  const box = document.createElement('div');
  box.className = 'theme-preview';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Preview colors');
  box.innerHTML = '<button type="button" data-value="">Purple (now)</button><button type="button" data-value="msu">MSU green mock-up</button>';
  function set(theme) {
    if (theme) root.dataset.theme = theme;
    else delete root.dataset.theme;
    for (const button of box.children) button.setAttribute('aria-pressed', String(button.dataset.value === theme));
  }
  box.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) set(button.dataset.value);
  });
  set(new URLSearchParams(location.search).get('theme') === 'msu' ? 'msu' : '');
  document.body.append(box);
})();
