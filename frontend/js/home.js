import { $, el, initials, formatDate, skeleton, emptyState, errorState, revealOnScroll, toast, setInlineLoading, bindSlowHint } from './utils.js';
import { api, postPublic } from './api.js';
import { initTheme } from './theme.js';
import { bindStatusRing } from './story.js';
bindSlowHint();

const roles = ['Full-Stack Developer', 'Computer Engineering Student', 'Systems Builder', 'Embedded Tinkerer'];

function typeRoles() {
  const target = $('.typed');
  if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (target) target.textContent = roles[0];
    return;
  }
  let r = 0, c = 0, deleting = false;
  const tick = () => {
    const word = roles[r];
    c += deleting ? -1 : 1;
    target.textContent = word.slice(0, c);
    if (!deleting && c === word.length) { deleting = true; return setTimeout(tick, 1800); }
    if (deleting && c === 0) { deleting = false; r = (r + 1) % roles.length; return setTimeout(tick, 300); }
    setTimeout(tick, deleting ? 55 : 90);
  };
  tick();
}

function applyProfile(p) {
  if (p.name) document.title = `${p.name} — ${p.headline || 'Developer'}`;
  const meta = $('meta[name="description"]');
  if (meta && p.bio) meta.content = p.bio;
  const nameEl = $('.hero-name');
  if (nameEl) nameEl.textContent = p.name || 'Lyavala Kevin';
  const head = $('.hero-headline');
  if (head) head.textContent = p.headline || '';
  const bio = $('.hero-bio');
  if (bio) bio.textContent = p.bio || '';
  const loc = $('.hero-location');
  if (loc) loc.textContent = p.location || '';

  const feeling = $('.feeling-line');
  if (feeling && p.feeling_text) {
    feeling.replaceChildren(el('span', { text: p.feeling_emoji || '✨' }), el('span', { text: p.feeling_text }));
  } else feeling?.remove();

  const dp = $('.dp-button');
  if (p.dp_url) {
    dp.replaceChildren(el('img', { src: p.dp_url, alt: `${p.name || 'Profile'} profile picture`, width: '126', height: '126', fetchpriority: 'high', decoding: 'async', loading: 'eager' }));
  } else {
    dp.replaceChildren(el('span', { class: 'dp-fallback', text: initials(p.name || 'LK') }));
  }
  const banner = $('.banner');
  if (p.banner_url && banner) {
    banner.replaceChildren(el('img', { src: p.banner_url, alt: '', width: '1600', height: '400', fetchpriority: 'high', decoding: 'async', loading: 'eager' }));
  }

  const links = {
    '.link-email': p.email ? `mailto:${p.email}` : null,
    '.link-github': p.github_url,
    '.link-linkedin': p.linkedin_url,
    '.link-whatsapp': p.whatsapp
  };
  for (const [selector, href] of Object.entries(links)) {
    const anchor = $(selector);
    if (!anchor) continue;
    if (href) { anchor.href = href; anchor.hidden = false; }
    else anchor.remove();
  }
  const emailText = $('.email-text');
  if (emailText && p.email) emailText.textContent = p.email;
  const cv = $('.btn-download-cv');
  if (cv) {
    if (p.cv_url) { cv.href = p.cv_url; cv.hidden = false; cv.removeAttribute('aria-disabled'); }
    else { cv.href = '#'; cv.setAttribute('aria-disabled', 'true'); cv.classList.add('is-disabled'); }
  }
  bindStatusRing(dp);
}

function articleCard(a) {
  return el('a', { class: 'card article-card', href: `/article?slug=${encodeURIComponent(a.slug)}` },
    a.cover_url ? el('img', { class: 'card-img', src: a.cover_url, alt: '', loading: 'lazy', width: '640', height: '360' }) : null,
    el('div', { class: 'card-body' },
      el('div', { class: 'card-meta', text: `${formatDate(a.created_at)} · ${a.read_time || 1} min read` }),
      el('h3', { class: 'card-title', text: a.title }),
      el('p', { text: a.excerpt || '' }),
      (a.tags || []).slice(0, 3).map(t => el('span', { class: 'tag', text: t }))
    )
  );
}

function certCard(c) {
  return el('button', { class: 'card cert-card', type: 'button', 'data-url': c.file_url || '', 'data-type': c.file_type || 'image', 'data-title': c.title },
    c.file_url && c.file_type !== 'pdf'
      ? el('img', { class: 'cert-thumb', src: c.file_url, alt: c.title, loading: 'lazy', width: '400', height: '240' })
      : el('div', { class: 'cert-thumb cert-thumb--pdf', text: c.file_type === 'pdf' ? 'PDF' : 'No file' }),
    el('div', { class: 'card-body' },
      el('h3', { class: 'card-title', text: c.title }),
      el('div', { class: 'card-meta', text: `${c.issuer || ''}${c.issued_on ? ' · ' + formatDate(c.issued_on) : ''}` })
    )
  );
}

function loadArticles() {
  const host = $('#latest-articles');
  setInlineLoading(host, 'Loading articles…');
  api('/articles?limit=3').then(list => {
    if (!list.length) return host.replaceChildren(emptyState('No articles published yet.', { label: 'View all articles', onClick: () => location.href='/articles' }));
    host.replaceChildren(...list.slice(0, 3).map(articleCard));
    revealOnScroll(host);
  }).catch(() => host.replaceChildren(errorState('Articles could not load.', () => loadArticles())));
}

function loadCertificates() {
  const host = $('#certificates-preview');
  setInlineLoading(host, 'Loading certificates…');
  api('/certificates').then(list => {
    if (!list.length) return host.replaceChildren(emptyState('Certificates will appear here once uploaded.', { label: 'See certificates page', onClick: () => location.href='/certificates' }));
    host.replaceChildren(...list.slice(0, 4).map(certCard));
    revealOnScroll(host);
  }).catch(() => host.replaceChildren(errorState('Certificates could not load.', () => loadCertificates())));
}

function loadSkills() {
  const host = $('#skills-summary');
  setInlineLoading(host, 'Loading skills…');
  api('/skills/featured').then(list => {
    if (!list.length) return host.replaceChildren(emptyState('Featured skills will appear here.', { label: 'Browse skills', onClick: () => location.href='/skills' }));
    host.replaceChildren(...list.map((s, i) => {
      const chip = el('span', { class: 'chip', text: s.name });
      chip.style.animationDelay = `${i * 45}ms`;
      return chip;
    }));
  }).catch(() => host.replaceChildren(errorState('Skills could not load.', () => loadSkills())));
}

function initLightbox() {
  const box = $('#lightbox');
  document.addEventListener('dp:lightbox', () => {
    const src = $('.dp-button img')?.src;
    if (!src) return toast('Profile photo has not been uploaded yet.', 'error');
    openMedia(src, 'image', $('.hero-name')?.textContent || 'Profile picture');
  });
  function openMedia(url, type, title) {
    if (!url) return;
    const stage = $('.lightbox-stage', box);
    stage.replaceChildren();
    if (type === 'pdf') {
      stage.append(el('iframe', { src: url, title: title || 'Certificate' }));
    } else {
      stage.append(el('img', { src: url, alt: title || '' }));
    }
    const dl = $('.lightbox-download', box);
    dl.href = url;
    dl.hidden = false;
    box.classList.add('is-open');
    box.setAttribute('aria-hidden', 'false');
    $('.lightbox-close', box).focus();
  }
  document.addEventListener('click', e => {
    const card = e.target.closest('.cert-card');
    if (card) openMedia(card.dataset.url, card.dataset.type, card.dataset.title);
  });
  $('.lightbox-close', box).addEventListener('click', () => {
    box.classList.remove('is-open');
    box.setAttribute('aria-hidden', 'true');
    $('.lightbox-stage', box).replaceChildren();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && box.classList.contains('is-open')) $('.lightbox-close', box).click();
  });
}

function initContact() {
  const form = $('#contact-form');
  if (!form) return;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const button = $('button[type="submit"]', form);
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      await postPublic('/messages', {
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        body: form.body.value.trim()
      });
      form.reset();
      toast('Message sent. Thank you!');
    } catch (err) {
      toast(err.message || 'Could not send message.', 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Send message';
    }
  });
}

async function init() {
  initTheme();
  typeRoles();
  initLightbox();
  initContact();
  revealOnScroll();

  // Load profile first so DP/banner render ASAP.
  const profilePromise = api('/profile');
  try {
    applyProfile(await profilePromise);
  } catch (err) {
    console.warn('Profile unavailable:', err.message);
    toast('Some profile content could not load.', 'error');
  }

  loadArticles();
  loadCertificates();
  loadSkills();
}

init();
