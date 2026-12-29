/* Load the saved palette before the first paint. */
(() => {
  const root = document.documentElement;
  try {
    if (localStorage.getItem('bt-theme') === 'light') root.dataset.theme = 'light';
  } catch {}
  document.addEventListener('DOMContentLoaded', () => {
    const lab = document.querySelector('.sidebar');
    const nav = document.querySelector('.topbar nav, #nav');
    if (!nav) return;
    nav.id ||= 'main-nav';
    const controls = document.createElement('div');
    controls.className = 'nav-controls';
    const theme = document.createElement('button');
    const menu = document.createElement('button');
    controls.append(theme,menu);
    nav.before(controls);
    function paint() {
      const light = root.dataset.theme === 'light';
      theme.textContent = light ? '☾' : '☀';
      theme.title = light ? 'Use dark theme' : 'Use light theme';
      theme.setAttribute('aria-label',theme.title);
    }
    paint();
    theme.onclick = () => {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem('bt-theme', root.dataset.theme); } catch {}
      paint();
    };
    menu.textContent = lab ? 'Sections' : 'Menu';
    menu.setAttribute('aria-controls',nav.id);
    function toggle(open) {
      nav.classList.toggle('expanded',open);
      menu.setAttribute('aria-expanded',String(open));
    }
    toggle(false);
    menu.onclick = () => toggle(!nav.classList.contains('expanded'));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('expanded')) {
        toggle(false);
        menu.focus();
        e.preventDefault();
      }
    });
    document.addEventListener('click', e => {
      if (!controls.contains(e.target)) toggle(false);
    });
  });
})();
