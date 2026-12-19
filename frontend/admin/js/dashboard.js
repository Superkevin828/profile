import { requireAuth, logout } from './auth.js';
import { $, $$, toast, revealOnScroll, setInlineLoading } from '/js/utils.js';
import { initTheme } from '/js/theme.js';
import { get } from '/js/api.js';
import { icon } from '/js/icons.js';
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
  window.addEventListener('resize', () => { if (window.innerWidth > 980) closeSidebar(false); });

  // decorate nav buttons with icons
  const navIcons = { overview:'home', profile:'user', status:'status', articles:'article', certificates:'cert', skills:'skill', projects:'folder', messages:'mail' };
  $$('[data-section]').forEach(btn => {
    const name = btn.dataset.section;
    const label = btn.textContent.trim();
    btn.innerHTML = `${icon(navIcons[name] || 'file')}<span class="admin-nav__label">${label}</span><span class="admin-nav__badge" data-badge="${name}" hidden></span>`;
    btn.addEventListener('click', async () => {
      $$('[data-section]').forEach(b => b.classList.toggle('is-active', b === btn));
      $$('.admin-section').forEach(s => s.classList.toggle('is-active', s.id === `section-${name}`));
      $('#section-title').textContent = label;
      closeSidebar(false);
      if (!inits[name] && modules[name]?.init) {
        inits[name] = true;
        try { await modules[name].init(); } catch (err) { toast(err.message || 'Section failed to load.', 'error'); }
      }
    });
  });

  $('#logout').addEventListener('click', async () => {
    await logout().catch(() => {});
    location.href = '/admin/login';
  });

  // stat loading
  $$('[data-count]').forEach(el => { el.textContent = '…'; });

  const [arts, certs, skls, projs, msgs] = (await Promise.allSettled([
    get('/articles?all=true'), get('/certificates'), get('/skills'), get('/projects'), get('/messages')
  ])).map(r => (r.status === 'fulfilled' ? r.value : null));
  if (msgs === null) toast('Messages failed to load. Check the messages table exists in Supabase.', 'error');
  const unread = msgs?.filter(m => !m.read).length ?? 0;
  const counts = {
    articles: arts?.length ?? '—', certificates: certs?.length ?? '—',
    skills: skls?.length ?? '—', projects: projs?.length ?? '—',
    messages: unread === 0 ? '0' : unread
  };
  $$('[data-count]').forEach(el => { el.textContent = counts[el.dataset.count] ?? '—'; });
  const msgBadge = $('[data-badge="messages"]');
  if (msgBadge && unread > 0) { msgBadge.hidden = false; msgBadge.textContent = String(unread); }
  const msgStat = $('[data-count="messages"]');
  if (msgStat) msgStat.closest('.stat')?.classList.toggle('has-unread', unread > 0);

  await modules.profile.init().catch(err => toast(err.message, 'error'));
  inits.profile = true;
}
