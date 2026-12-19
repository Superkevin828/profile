import { $, el, skeleton, emptyState, errorState, revealOnScroll } from './utils.js';
import { api } from './api.js';
import { initTheme } from './theme.js';
window.addEventListener('api:slow', () => document.querySelectorAll('.state, .loader').forEach(n => { if (n.textContent.includes('Loading') || n.textContent.includes('loading')) n.textContent = 'Waking up the server…'; }));

const order = ['Frontend', 'Backend', 'Databases', 'Systems/Embedded', 'Desktop', 'Tools'];

function skillCard(s) {
  const level = Math.max(0, Math.min(100, Math.round((Number(s.level) || 0) / 10) * 10));
  const fill = el('span', { class: `level-${level}` });
  return el('div', { class: 'card skill-card', 'data-reveal': '' },
    el('div', { class: 'skill-top' },
      el('strong', { text: s.name }),
      el('span', { class: 'mono muted', text: `${s.level || 0}%` })
    ),
    el('div', { class: 'progress', role: 'meter', 'aria-valuenow': s.level || 0, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': `${s.name} proficiency` }, fill)
  );
}

async function init() {
  initTheme();
  revealOnScroll();
  const host = $('#skills-grid');
  skeleton(host, 8);
  try {
    const list = await api('/skills');
    if (!list.length) return host.replaceChildren(emptyState('No skills listed yet.'));
    const groups = new Map();
    list.forEach(s => {
      const key = s.category || 'Other';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    });
    const keys = [...groups.keys()].sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    host.replaceChildren(...keys.map(key => el('section', { 'data-reveal': '' },
      el('h2', { class: 'section-title', text: key }),
      el('div', { class: 'grid grid--3' }, ...groups.get(key).map(skillCard))
    )));
    revealOnScroll(host);
  } catch {
    host.replaceChildren(errorState('Skills could not load. The server may be starting.', () => location.reload()));
  }
}

init();
