import { $, el, formatDate } from '/js/utils.js';
import { get, api, del } from '/js/api.js';
import { textRow, removeRow } from './shared.js';

async function load() {
  const host = $('#message-list');
  host.replaceChildren(el('div', { class: 'loader', text: 'Loading messages…' }));
  try {
    const list = await get('/messages');
    $('#unread-count').textContent = `${list.filter(m => !m.read).length} unread`;
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No messages yet.' }));
    host.replaceChildren(...list.map(m => textRow(
      `${m.read ? '' : '● '}${m.name} · ${m.email}`,
      `${formatDate(m.created_at)} · ${m.body}`,
      [
        el('button', { class: 'btn btn--sm', type: 'button', text: m.read ? 'Mark unread' : 'Mark read', onclick: async () => {
          await api(`/messages/${m.id}/read`, { method: 'PATCH', body: { read: !m.read }, auth: true });
          await load();
        } }),
        el('button', { class: 'btn btn--sm btn--danger', type: 'button', text: 'Delete', onclick: () => removeRow('Delete this message?', async () => { await del(`/messages/${m.id}`); await load(); }) })
      ]
    )));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() { await load(); }
