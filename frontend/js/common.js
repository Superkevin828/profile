import { $, $$, toast, revealOnScroll } from '/js/utils.js';
import { initTheme } from '/js/theme.js';

initTheme();
revealOnScroll();

const year = $('#year');
if (year) year.textContent = String(new Date().getFullYear());

const hamburger = $('.hamburger');
const navLinks = $('.nav-links');
hamburger?.addEventListener('click', () => {
  const open = navLinks?.classList.toggle('is-open');
  hamburger.setAttribute('aria-expanded', String(open ? 'true' : 'false'));
});
document.addEventListener('click', e => {
  if (!e.target.closest('.site-header')) {
    navLinks?.classList.remove('is-open');
    hamburger?.setAttribute('aria-expanded', 'false');
  }
});

$$('[data-share]').forEach(btn => {
  btn.addEventListener('click', () => {
    const label = btn.dataset.share;
    if (label === 'copy') {
      navigator.clipboard?.writeText(location.href).then(() => toast('Link copied.')).catch(() => toast('Could not copy link.', 'error'));
      return;
    }
    const urls = {
      twitter: `https://twitter.com/intent/tweet?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent(document.title)}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(location.href)}`
    };
    if (urls[label]) window.open(urls[label], '_blank', 'noopener,noreferrer');
  });
});

window.addEventListener('api:slow', () => {
  $$('.state, .loader').forEach(node => {
    if (/loading/i.test(node.textContent || '')) node.textContent = 'Waking up the server…';
  });
});
