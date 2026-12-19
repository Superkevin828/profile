import { requireAuth, logout } from './auth.js';
import { $, $$, toast, revealOnScroll } from '/js/utils.js';
import { initTheme } from '/js/theme.js';
import { get } from '/js/api.js';
import * as profile from './profile.js';
import * as status from './status.js';
import * as articles from './articles.js';
import * as certificates from './certificates.js';
import * as skills from './skills.js';
import * as projects from './projects.js';
import * as messages from './messages.js';

const modules = { profile, status, articles, certificates, skills, projects, messages };
const inits = {};

if (await requireAuth()) {
  initTheme();
  revealOnScroll();

  const closeSidebarOnSelect = () => {
    sidebar?.classList.remove('is-open');
    overlay?.classList.remove('is-open');
    if (overlay) overlay.hidden = true;
    toggle?.setAttribute('aria-expanded', 'false');
    toggle?.setAttribute('aria-label', 'Open menu');
  };
  $$('[data-section]').forEach(btn => btn.addEventListener('click', async () => {
    const name = btn.dataset.section;
    $$('[data-section]').forEach(b => b.classList.toggle('is-active', b === btn));
    $$('.admin-section').forEach(s => s.classList.toggle('is-active', s.id === `section-${name}`));
    $('#section-title').textContent = btn.textContent.trim();
    closeSidebarOnSelect();
    if (!inits[name] && modules[name]?.init) {
      inits[name] = true;
      try { await modules[name].init(); } catch (err) { toast(err.message || 'Section failed to load.', 'error'); }
    }
  }));
  window.addEventListener('resize', () => { if (window.innerWidth > 980) closeSidebarOnSelect(); });

  $('#logout').addEventListener('click', async () => {
    await logout().catch(() => {});
    location.href = '/admin/login';
  });
  const sidebar = $('#admin-sidebar');
  const toggle = $('.mobile-admin-toggle');
  const overlay = $('#admin-sidebar-overlay');
  const openSidebar = () => {
    sidebar?.classList.add('is-open');
    overlay?.classList.add('is-open');
    if (overlay) overlay.hidden = false;
    toggle?.setAttribute('aria-expanded', 'true');
    toggle?.setAttribute('aria-label', 'Close menu');
  };
  const closeSidebar = (returnFocus = false) => {
    sidebar?.classList.remove('is-open');
    overlay?.classList.remove('is-open');
    if (overlay) overlay.hidden = true;
    toggle?.setAttribute('aria-expanded', 'false');
    toggle?.setAttribute('aria-label', 'Open menu');
    if (returnFocus) toggle?.focus({ preventScroll: true });
  };
  toggle?.addEventListener('click', () => sidebar?.classList.contains('is-open') ? closeSidebar(true) : openSidebar());
  overlay?.addEventListener('click', () => closeSidebar(true));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sidebar?.classList.contains('is-open')) closeSidebar(true); });

  const [arts, certs, skls, projs, msgs] = (await Promise.allSettled([
    get('/articles?all=true'), get('/certificates'), get('/skills'), get('/projects'), get('/messages')
  ])).map(r => (r.status === 'fulfilled' ? r.value : null));
  if (msgs === null) toast('Messages failed to load. Check the messages table exists in Supabase.', 'error');
  const counts = {
    articles: arts?.length ?? '—', certificates: certs?.length ?? '—',
    skills: skls?.length ?? '—', projects: projs?.length ?? '—',
    messages: msgs?.filter(m => !m.read).length ?? '—'
  };
  $$('[data-count]').forEach(el => { el.textContent = counts[el.dataset.count] ?? '—'; });
  await modules.profile.init().catch(err => toast(err.message, 'error'));
  inits.profile = true;
}
