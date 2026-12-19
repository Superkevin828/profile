import { $, el, formatDate, skeleton, emptyState, errorState, revealOnScroll } from './utils.js';
import { api } from './api.js';
import { initTheme } from './theme.js';
window.addEventListener('api:slow', () => document.querySelectorAll('.state, .loader').forEach(n => { if (n.textContent.includes('Loading') || n.textContent.includes('loading')) n.textContent = 'Waking up the server…'; }));

function open(url, type, title) {
  if (!url) return;
  const box = $('#lightbox');
  const stage = $('.lightbox-stage', box);
  stage.replaceChildren();
  if (type === 'pdf') stage.append(el('iframe', { src: url, title: title || 'Certificate' }));
  else stage.append(el('img', { src: url, alt: title || '' }));
  $('.lightbox-download', box).href = url;
  box.classList.add('is-open');
  box.setAttribute('aria-hidden', 'false');
  $('.lightbox-close', box).focus();
}

function card(c) {
  return el('button', { class: 'card cert-card', type: 'button', onclick: () => open(c.file_url, c.file_type, c.title) },
    c.file_url && c.file_type !== 'pdf'
      ? el('img', { class: 'cert-thumb', src: c.file_url, alt: c.title, loading: 'lazy', width: '400', height: '240' })
      : el('div', { class: 'cert-thumb cert-thumb--pdf', text: c.file_type === 'pdf' ? 'PDF' : '—' }),
    el('div', { class: 'card-body' },
      el('h3', { class: 'card-title', text: c.title }),
      el('div', { class: 'card-meta', text: `${c.issuer || ''}${c.issued_on ? ' · ' + formatDate(c.issued_on) : ''}` }),
      c.credential_url ? el('a', { class: 'btn btn--sm btn--ghost', href: c.credential_url, target: '_blank', rel: 'noopener noreferrer', text: 'Verify credential ↗', onclick: e => e.stopPropagation() }) : null
    )
  );
}

async function init() {
  initTheme();
  revealOnScroll();
  const host = $('#cert-grid');
  skeleton(host, 6);
  try {
    const list = await api('/certificates');
    if (!list.length) return host.replaceChildren(emptyState('No certificates uploaded yet. Check back soon.'));
    host.replaceChildren(...list.map(card));
    revealOnScroll(host);
  } catch {
    host.replaceChildren(errorState('Certificates could not load. The server may be starting.', () => location.reload()));
  }
  $('.lightbox-close').addEventListener('click', () => {
    const box = $('#lightbox');
    box.classList.remove('is-open');
    box.setAttribute('aria-hidden', 'true');
    $('.lightbox-stage', box).replaceChildren();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') $('.lightbox-close').click();
  });
}

init();
