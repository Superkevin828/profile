import { $, el, formatDate, skeleton, errorState, safeHtml, revealOnScroll, toast } from './utils.js';
import { api } from './api.js';
import { initTheme } from './theme.js';
window.addEventListener('api:slow', () => document.querySelectorAll('.state, .loader').forEach(n => { if (n.textContent.includes('Loading') || n.textContent.includes('loading')) n.textContent = 'Waking up the server…'; }));

async function init() {
  initTheme();
  revealOnScroll();
  const slug = new URLSearchParams(location.search).get('slug');
  const host = $('#article-content');
  if (!slug) return host.replaceChildren(errorState('No article selected.'));
  skeleton(host, 2, 'row');
  try {
    const a = await api(`/articles/by-slug?slug=${encodeURIComponent(slug)}`);
    document.title = `${a.title} — Lyavala Kevin`;
    $('meta[name="description"]')?.setAttribute('content', a.excerpt || a.title.slice(0, 150));
    $('meta[property="og:title"]')?.setAttribute('content', a.title);
    $('meta[property="og:description"]')?.setAttribute('content', a.excerpt || '');
    $('link[rel="canonical"]')?.setAttribute('href', `${location.origin}/article?slug=${encodeURIComponent(slug)}`);
    if (a.cover_url) $('meta[property="og:image"]')?.setAttribute('content', a.cover_url);

    host.replaceChildren(
      el('p', { class: 'eyebrow', text: (a.tags || []).join(' / ') || 'Article' }),
      el('h1', { text: a.title }),
      el('div', { class: 'card-meta', text: `${formatDate(a.created_at, { year: 'numeric', month: 'long', day: 'numeric' })} · ${a.read_time || 1} min read` }),
      a.cover_url ? el('img', { class: 'cover', src: a.cover_url, alt: '', width: '1200', height: '630' }) : null,
      el('div', { class: 'markdown', innerHTML: safeHtml(a.content) })
    );

    document.querySelectorAll('[data-share]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const url = location.href;
        if (btn.dataset.share === 'copy') {
          try { await navigator.clipboard.writeText(url); toast('Link copied.'); }
          catch { toast('Could not copy link.', 'error'); }
        } else {
          const href = btn.dataset.share === 'twitter'
            ? `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(a.title)}`
            : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
          window.open(href, '_blank', 'noopener,noreferrer');
        }
      });
    });
  } catch {
    host.replaceChildren(errorState('This article could not be found or the server is starting.', () => location.reload()));
  }
}

init();
