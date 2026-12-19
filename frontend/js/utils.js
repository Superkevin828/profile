import { icon } from './icons.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = window.DOMPurify ? window.DOMPurify.sanitize(value) : escapeHtml(value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function safeHtml(markdown = '') {
  const source = String(markdown);
  if (!window.marked || typeof window.marked.parse !== 'function' || !window.DOMPurify) return escapeHtml(source);
  return window.DOMPurify.sanitize(window.marked.parse(source));
}

export function formatDate(value, opts = { year: 'numeric', month: 'short', day: 'numeric' }) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-UG', opts);
}

export function timeAgo(value) {
  const d = new Date(value);
  const secs = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function skeleton(container, count = 3, kind = 'card') {
  container.replaceChildren(...Array.from({ length: count }, () => el('div', { class: `skeleton skeleton--${kind}`, 'aria-hidden': 'true' })));
}

export function skeletonPage() {
  return el('div', { class: 'skeleton-page', 'aria-hidden': 'true' },
    el('div', { class: 'skeleton skeleton--line skeleton--lg' }),
    el('div', { class: 'skeleton skeleton--line' }),
    el('div', { class: 'skeleton skeleton--line' }),
    el('div', { class: 'skeleton skeleton--card' })
  );
}

export function emptyState(message = 'Nothing here yet.', action) {
  return el('div', { class: 'state state--empty' },
    el('div', { class: 'state-icon', html: icon('folder') }),
    el('p', { class: 'state-title', text: message }),
    action ? el('button', { class: 'btn btn--primary btn--sm', type: 'button', text: action.label, onclick: action.onClick }) : null
  );
}

export function errorState(message = 'Could not load data.', retry) {
  const box = el('div', { class: 'state state--error' },
    el('div', { class: 'state-icon', html: icon('alert') }),
    el('p', { class: 'state-title', text: message }),
    retry ? el('button', { class: 'btn btn--ghost', type: 'button', text: 'Retry', onclick: retry }) : null
  );
  return box;
}

export function toast(message, kind = 'ok', opts = {}) {
  const host = document.getElementById('toast-host') || document.body.appendChild(el('div', { id: 'toast-host', class: 'toast-host', 'aria-live': 'polite', 'aria-atomic': 'false' }));
  const icons = { ok: 'check', error: 'alert', info: 'spinner' };
  const node = el('div', { class: `toast toast--${kind}`, role: kind === 'error' ? 'alert' : 'status' });
  node.innerHTML = `<span class="toast__icon">${icon(icons[kind] || 'check')}</span><span class="toast__msg"></span><button type="button" class="toast__close" aria-label="Dismiss">${icon('close')}</button>`;
  node.querySelector('.toast__msg').textContent = message;
  const close = () => { node.classList.remove('is-visible'); setTimeout(() => node.remove(), 220); };
  node.querySelector('.toast__close').addEventListener('click', close);
  host.append(node);
  requestAnimationFrame(() => node.classList.add('is-visible'));
  const ms = opts.duration ?? (kind === 'error' ? 5200 : 3200);
  if (ms > 0) setTimeout(close, ms);
  return { close };
}

export function confirmDialog({ title = 'Confirm', message = 'Are you sure?', confirmLabel = 'Delete', cancelLabel = 'Cancel', danger = true } = {}) {
  return new Promise((resolve) => {
    const overlay = el('div', { class: 'modal-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    overlay.innerHTML = `
      <div class="modal-sheet">
        <div class="modal-handle" aria-hidden="true"></div>
        <h2 class="modal-title"></h2>
        <p class="modal-msg muted"></p>
        <div class="modal-actions">
          <button type="button" class="btn btn--ghost" data-cancel></button>
          <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-confirm></button>
        </div>
      </div>`;
    overlay.querySelector('.modal-title').textContent = title;
    overlay.querySelector('.modal-msg').textContent = message;
    overlay.querySelector('[data-cancel]').textContent = cancelLabel;
    overlay.querySelector('[data-confirm]').textContent = confirmLabel;
    const prev = document.activeElement;
    const done = (v) => { overlay.remove(); document.body.classList.remove('modal-open'); prev?.focus?.(); resolve(v); };
    overlay.addEventListener('click', (e) => { if (e.target === overlay) done(false); });
    overlay.querySelector('[data-cancel]').addEventListener('click', () => done(false));
    overlay.querySelector('[data-confirm]').addEventListener('click', () => done(true));
    overlay.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') done(false);
      if (e.key === 'Tab') {
        const f = [...overlay.querySelectorAll('button')];
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    document.body.append(overlay);
    document.body.classList.add('modal-open');
    overlay.querySelector('[data-cancel]').focus();
  });
}

export function slugify(text = '') {
  return String(text).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function revealOnScroll(root = document) {
  const targets = $$('[data-reveal]', root);
  if (!('IntersectionObserver' in window)) {
    targets.forEach(t => t.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  targets.forEach(t => observer.observe(t));
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'SK';
}

export function setInlineLoading(container, message = 'Loading…') {
  container.dataset.loading = 'true';
  container.replaceChildren(el('div', { class: 'inline-loader', role: 'status', 'aria-live': 'polite' },
    el('span', { class: 'inline-loader__spinner', html: icon('spinner') }),
    el('span', { class: 'inline-loader__text', text: message })
  ));
}

export function bindSlowHint() {
  window.addEventListener('api:slow', () => {
    $$('.inline-loader__text, .loader').forEach(node => {
      if (/loading/i.test(node.textContent || '')) node.textContent = 'Waking up the server…';
    });
  });
}
