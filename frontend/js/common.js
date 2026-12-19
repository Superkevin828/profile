import { $, $$, toast, revealOnScroll } from '/js/utils.js';
import { initTheme } from '/js/theme.js';

initTheme();
revealOnScroll();

const year = $('#year');
if (year) year.textContent = String(new Date().getFullYear());

const header = $('.site-header');
const hamburger = $('.hamburger');
const navLinks = $('.nav-links');

function getOverlay() {
  if (!header) return null;
  let overlay = $('.nav-overlay', header.parentElement || document);
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'nav-overlay';
    overlay.hidden = true;
    header.insertAdjacentElement('afterend', overlay);
  }
  return overlay;
}

function setHamburger(open) {
  if (!hamburger) return;
  hamburger.setAttribute('aria-expanded', String(open));
  hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  hamburger.innerHTML = open
    ? '<svg class="icon hamburger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
    : '<svg class="icon hamburger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
}

function openNav() {
  if (!navLinks || !hamburger) return;
  const overlay = getOverlay();
  navLinks.classList.add('is-open');
  overlay?.classList.add('is-open');
  if (overlay) overlay.hidden = false;
  document.body.classList.add('nav-open');
  setHamburger(true);
  const first = navLinks.querySelector('a, button');
  first?.focus({ preventScroll: true });
}

function closeNav(returnFocus = false) {
  if (!navLinks || !hamburger) return;
  const overlay = getOverlay();
  navLinks.classList.remove('is-open');
  overlay?.classList.remove('is-open');
  if (overlay) overlay.hidden = true;
  document.body.classList.remove('nav-open');
  setHamburger(false);
  if (returnFocus) hamburger.focus({ preventScroll: true });
}

function toggleNav() {
  if (!navLinks) return;
  navLinks.classList.contains('is-open') ? closeNav(true) : openNav();
}

if (hamburger && navLinks) {
  setHamburger(false);
  hamburger.addEventListener('click', (e) => { e.stopPropagation(); toggleNav(); });
  navLinks.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (link) closeNav(false);
  });
  getOverlay()?.addEventListener('click', () => closeNav(true));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navLinks.classList.contains('is-open')) closeNav(true);
  });
  document.addEventListener('click', (e) => {
    if (!navLinks.classList.contains('is-open')) return;
    if (e.target.closest('.site-header') || e.target.closest('.nav-links') || e.target.closest('.nav-overlay')) return;
    closeNav(false);
  });
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (window.innerWidth > 820 && navLinks.classList.contains('is-open')) closeNav(false);
    }, 80);
  });
}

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
