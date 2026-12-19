import { $, el, skeleton, emptyState, errorState, revealOnScroll, icon } from './utils.js';
import { api } from './api.js';
import { initTheme } from './theme.js';
window.addEventListener('api:slow', () => document.querySelectorAll('.state, .loader').forEach(n => { if (n.textContent.includes('Loading') || n.textContent.includes('loading')) n.textContent = 'Waking up the server…'; }));

function card(p) {
  const links = [];
  if (p.repo_url) links.push(el('a', { class: 'btn btn--sm', href: p.repo_url, target: '_blank', rel: 'noopener noreferrer', text: 'Code ↗' }));
  if (p.live_url) links.push(el('a', { class: 'btn btn--sm btn--primary', href: p.live_url, target: '_blank', rel: 'noopener noreferrer', text: 'Live ↗' }));
  return el('article', { class: 'card project-card', 'data-reveal': '' },
    p.image_url ? el('img', { class: 'card-img', src: p.image_url, alt: p.title, loading: 'lazy', width: '640', height: '360' }) : null,
    el('div', { class: 'card-body' },
      el('h3', { class: 'card-title', text: p.title }),
      el('p', { text: p.description || '' }),
        el('div', {}, (p.tech_tags || []).map(t => el('span', { class: 'tag tag-gap', text: t }))),
      el('div', { class: 'project-links' }, ...links)
    )
  );
}

async function init() {
  initTheme();
  revealOnScroll();
  const host = $('#project-grid');
  skeleton(host, 6);
  try {
    const list = await api('/projects');
    if (!list.length) return host.replaceChildren(emptyState('No projects listed yet.'));
    host.replaceChildren(...list.map(card));
    revealOnScroll(host);
  } catch {
    host.replaceChildren(errorState('Projects could not load. The server may be starting.', () => location.reload()));
  }
}

init();
