import { icon } from './icons.js';
const KEY = 'sk-theme';
let bound = false;

export function initTheme() {
  const saved = localStorage.getItem(KEY);
  const theme = saved || 'dark';
  document.documentElement.dataset.theme = theme;
  updateButton();
  if (bound) return;
  bound = true;
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem(KEY, next);
      updateButton();
    });
  });
}

function updateButton() {
  const dark = document.documentElement.dataset.theme === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    btn.setAttribute('aria-pressed', String(!dark));
    btn.title = dark ? 'Light mode' : 'Dark mode';
    if (!btn.querySelector('svg')) btn.innerHTML = icon('sunMoon');
  });
}
