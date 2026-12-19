import { api, ApiError } from './api.js';
import { $, el, timeAgo, escapeHtml } from './utils.js';
import { icon } from './icons.js';

const DURATION = 5000;
let items = [];
let index = 0;
let viewer = null;
let raf = 0;
let startedAt = 0;
let elapsed = 0;
let paused = false;
let pointerStart = null;
let lastFocus = null;

function buildViewer() {
  const overlay = el('div', { class: 'story', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Status viewer', tabindex: '-1' });
  overlay.append(
    el('div', { class: 'story__bars', 'aria-hidden': 'true' }),
    el('div', { class: 'story__header' },
      el('span', { class: 'story__brand mono', text: 'SUPERKEVIN · STATUS' }),
      el('span', { class: 'story__time mono' }),
      el('button', { class: 'story__close icon-btn', type: 'button', 'aria-label': 'Close status', html: icon('close') })
    ),
    el('div', { class: 'story__stage' }),
    el('button', { class: 'story__nav story__nav--prev', type: 'button', 'aria-label': 'Previous status' }),
    el('button', { class: 'story__nav story__nav--next', type: 'button', 'aria-label': 'Next status' }),
    el('div', { class: 'story__hint mono', text: 'tap left/right · hold to pause · swipe down or Esc to close' })
  );;
  document.body.append(overlay);
  overlay.querySelector('.story__close').addEventListener('click', close);
  overlay.querySelector('.story__nav--prev').addEventListener('click', e => { e.stopPropagation(); previous(); });
  overlay.querySelector('.story__nav--next').addEventListener('click', e => { e.stopPropagation(); next(); });

  overlay.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    pointerStart = { x: e.clientX, y: e.clientY };
    pause();
  });
  const finishPointer = e => {
    if (!pointerStart) return;
    const dx = e.clientX - pointerStart.x;
    const dy = e.clientY - pointerStart.y;
    const start = pointerStart;
    pointerStart = null;
    resume();
    if (dy > 100 && Math.abs(dy) > Math.abs(dx)) return close();
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) {
      if (e.clientX < window.innerWidth / 3) previous(); else next();
    } else if (Math.abs(dx) > 50) {
      if (dx < 0) next(); else previous();
    }
  };
  overlay.addEventListener('pointerup', finishPointer);
  overlay.addEventListener('pointercancel', () => { pointerStart = null; resume(); });
  return overlay;
}

function renderBars() {
  const host = $('.story__bars', viewer);
  host.replaceChildren(...items.map((_, i) => {
    const seg = el('div', { class: `story__seg ${i < index ? 'is-done' : ''} ${i === index ? 'is-active' : ''}` });
    seg.append(el('span', { class: 'story__fill' }));
    return seg;
  }));
}

function renderItem() {
  const item = items[index];
  if (!item) return;
  const stage = $('.story__stage', viewer);
  stage.className = 'story__stage';
  stage.replaceChildren();
  $('.story__time', viewer).textContent = timeAgo(item.created_at);

  if (item.type === 'image' && item.image_url) {
    stage.classList.add('story__stage--image');
    const img = el('img', { src: item.image_url, alt: item.text || 'Status image' });
    stage.append(img);
    if (item.text) stage.append(el('p', { class: 'story__caption', text: item.text }));
    const next = items[index + 1];
    if (next?.image_url) { const pre = new Image(); pre.src = next.image_url; }
  } else if (item.type === 'feeling') {
    stage.classList.add('story__stage--feeling');
    stage.style.background = 'linear-gradient(150deg, #2a2108, #14110a 70%, #000000)';
    stage.append(el('div', { class: 'story__emoji', text: item.emoji || '✨' }));
    stage.append(el('p', { class: 'story__bigtext', text: item.text || 'Feeling good' }));
  } else {
    stage.classList.add('story__stage--text');
    stage.style.background = item.bg_color || '#1a1408';
    stage.append(el('p', { class: 'story__bigtext', text: item.text || '' }));
  }
  renderBars();
  startProgress();
}

function startProgress() {
  cancelAnimationFrame(raf);
  elapsed = 0;
  startedAt = performance.now();
  paused = false;
  const fill = $('.story__seg.is-active .story__fill', viewer);
  if (fill) fill.style.transform = 'scaleX(0)';
  const tick = now => {
    if (!paused) {
      elapsed = now - startedAt;
      const ratio = Math.min(1, elapsed / DURATION);
      if (fill) fill.style.transform = `scaleX(${ratio})`;
      if (ratio >= 1) { next(); return; }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function pause() {
  if (paused) return;
  paused = true;
  viewer?.classList.add('is-paused');
}

function resume() {
  if (!paused) return;
  paused = false;
  startedAt = performance.now() - elapsed;
  viewer?.classList.remove('is-paused');
}

function next() {
  if (index >= items.length - 1) return close();
  index += 1;
  renderItem();
}

function previous() {
  if (elapsed > 1500 || index === 0) {
    elapsed = 0;
    renderItem();
    return;
  }
  index -= 1;
  renderItem();
}

function onKey(e) {
  if (e.key === 'Escape') close();
  else if (e.key === 'ArrowRight') next();
  else if (e.key === 'ArrowLeft') previous();
  else if (e.key === ' ') { e.preventDefault(); paused ? resume() : pause(); }
  if (e.key === 'Tab' && viewer) {
    const focusable = [...viewer.querySelectorAll('button')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}

function close() {
  cancelAnimationFrame(raf);
  if (!viewer) return;
  viewer.remove();
  viewer = null;
  document.removeEventListener('keydown', onKey);
  document.body.style.overflow = '';
  document.body.classList.remove('story-open');
  lastFocus?.focus?.();
}

export async function openStory() {
  try {
    items = await api('/statuses');
  } catch (err) {
    if (err instanceof ApiError) console.warn('Statuses unavailable:', err.message);
    return;
  }
  if (!items.length) return false;
  lastFocus = document.activeElement;
  viewer = buildViewer();
  document.body.style.overflow = 'hidden';
  document.body.classList.add('story-open');
  index = 0;
  renderItem();
  document.addEventListener('keydown', onKey);
  viewer.focus();
  return true;
}

export function bindStatusRing(dpButton) {
  if (!dpButton) return;
  api('/statuses').then(list => {
    if (!list.length) return;
    dpButton.classList.add('has-status');
    dpButton.setAttribute('aria-label', 'Open statuses');
    const dot = el('span', { class: 'status-dot' });
    dpButton.parentElement.append(dot);
  }).catch(() => {});

  dpButton.addEventListener('click', async () => {
    const opened = await openStory();
    if (!opened) document.dispatchEvent(new CustomEvent('dp:lightbox'));
  });
}

export function closeStory() { close(); }
