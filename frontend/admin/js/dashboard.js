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

  $$('[data-section]').forEach(btn => btn.addEventListener('click', async () => {
    const name = btn.dataset.section;
    $$('[data-section]').forEach(b => b.classList.toggle('is-active', b === btn));
    $$('.admin-section').forEach(s => s.classList.toggle('is-active', s.id === `section-${name}`));
    $('#section-title').textContent = btn.textContent.trim();
    $('.admin-sidebar').classList.remove('is-open');
    if (!inits[name] && modules[name]?.init) {
      inits[name] = true;
      try { await modules[name].init(); } catch (err) { toast(err.message || 'Section failed to load.', 'error'); }
    }
  }));

  $('#logout').addEventListener('click', async () => {
    await logout().catch(() => {});
    location.href = '/admin/login';
  });
  $('.mobile-admin-toggle').addEventListener('click', () => $('.admin-sidebar').classList.toggle('is-open'));

  const [arts, certs, skls, projs, msgs] = await Promise.all([
    get('/articles?all=true'), get('/certificates'), get('/skills'), get('/projects'), get('/messages')
  ]).catch(() => []);
  const counts = {
    articles: arts?.length ?? '—', certificates: certs?.length ?? '—',
    skills: skls?.length ?? '—', projects: projs?.length ?? '—',
    messages: msgs?.filter(m => !m.read).length ?? '—'
  };
  $$('[data-count]').forEach(el => { el.textContent = counts[el.dataset.count] ?? '—'; });
  await modules.profile.init().catch(err => toast(err.message, 'error'));
  inits.profile = true;
}
