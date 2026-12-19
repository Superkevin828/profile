import { $, el, formatDate, skeleton, emptyState, errorState, revealOnScroll, icon } from './utils.js';
import { api } from './api.js';
import { initTheme } from './theme.js';
window.addEventListener('api:slow', () => document.querySelectorAll('.state, .loader').forEach(n => { if (n.textContent.includes('Loading') || n.textContent.includes('loading')) n.textContent = 'Waking up the server…'; }));

let all = [];

function card(a) {
  return el('a', { class: 'card article-card', href: `/article?slug=${encodeURIComponent(a.slug)}` },
    a.cover_url ? el('img', { class: 'card-img', src: a.cover_url, alt: '', loading: 'lazy', width: '640', height: '360' }) : null,
    el('div', { class: 'card-body' },
      el('div', { class: 'card-meta', text: `${formatDate(a.created_at)} · ${a.read_time || 1} min read` }),
      el('h3', { class: 'card-title', text: a.title }),
      el('p', { text: a.excerpt || '' }),
      (a.tags || []).map(t => el('span', { class: 'tag', text: t }))
    )
  );
}

function renderArticles() {
  const host = $('#article-grid');
  const q = ($('#article-search')?.value || '').toLowerCase().trim();
  const tag = $('#article-tag')?.value || '';
  const list = all.filter(a => {
    const matchQ = !q || `${a.title} ${a.excerpt || ''} ${(a.tags || []).join(' ')}`.toLowerCase().includes(q);
    const matchTag = !tag || (a.tags || []).includes(tag);
    return matchQ && matchTag;
  });
  if (!list.length) return host.replaceChildren(emptyState('No articles match this filter.'));
  host.replaceChildren(...list.map(card));
  revealOnScroll(host);
}

function initFilters() {
  const tags = [...new Set(all.flatMap(a => a.tags || []))].sort();
  const select = $('#article-tag');
  select.replaceChildren(el('option', { value: '', text: 'All topics' }), ...tags.map(t => el('option', { value: t, text: t })));
  $('#article-search').addEventListener('input', renderArticles);
  select.addEventListener('change', renderArticles);
}

async function init() {
  initTheme();
  revealOnScroll();
  const host = $('#article-grid');
  skeleton(host, 6);
  try {
    all = await api('/articles');
    initFilters();
    renderArticles();
  } catch {
    host.replaceChildren(errorState('Articles could not load. The server may be starting.', () => location.reload()));
  }
}

init();
