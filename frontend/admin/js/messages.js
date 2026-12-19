import { $, el, formatDate, setInlineLoading } from '/js/utils.js';
import { get, api, del } from '/js/api.js';
import { textRow, removeRow } from './shared.js';
import { icon } from '/js/icons.js';

async function load() {
  const host = $('#message-list');
  setInlineLoading(host, 'Loading messages…');
  try {
    const list = await get('/messages');
    $('#unread-count').textContent = `${list.filter(m => !m.read).length} unread`;
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No messages yet.' }));
    host.replaceChildren(...list.map(m => {
      const toggle = el('button', { class: 'btn btn--sm', type: 'button', text: m.read ? 'Mark unread' : 'Mark read' });
      toggle.addEventListener('click', async () => { await api(`/messages/${m.id}/read`, { method: 'PATCH', body: { read: !m.read }, auth: true }); await load(); });
      const delBtn = el('button', { class: 'btn btn--sm btn--danger', type: 'button' });
      delBtn.innerHTML = `${icon('trash')}<span>Delete</span>`;
      delBtn.addEventListener('click', () => removeRow('Delete this message?', async () => { await del(`/messages/${m.id}`); await load(); }, { title: 'Delete message' }));
      const title = el('span', { class: 'msg-title' }, !m.read ? el('span', { class: 'unread-dot', 'aria-label': 'Unread' }) : null, el('span', { text: `${m.name} · ${m.email}` }));
      const row = textRow('', `${formatDate(m.created_at)} · ${m.body}`, [toggle, delBtn]);
      row.querySelector('.list-row__main strong').replaceChildren(title);
      return row;
    }));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() { await load(); }
