import { $, el, formatDate } from '/js/utils.js';
import { get, post, put, del, upload } from '/js/api.js';
import { bindSubmit, formValue, textRow, removeRow } from './shared.js';

let editing = null;

function fillForm(c) {
  editing = c;
  const form = $('#cert-form');
  for (const k of ['title', 'issuer', 'issued_on', 'file_url', 'file_type', 'credential_url', 'sort_order']) {
    form.elements[k].value = c[k] ?? '';
  }
  $('#cert-editor-title').textContent = `Editing: ${c.title}`;
}

async function load() {
  const host = $('#cert-list');
  host.replaceChildren(el('div', { class: 'loader', text: 'Loading certificates…' }));
  try {
    const list = await get('/certificates');
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No certificates yet.' }));
    host.replaceChildren(...list.map(c => {
      const edit = el('button', { class: 'btn btn--sm', type: 'button', text: 'Edit', onclick: () => fillForm(c) });
      const delBtn = el('button', { class: 'btn btn--sm btn--danger', type: 'button', text: 'Delete', onclick: () => removeRow(`Delete "${c.title}"?`, async () => { await del(`/certificates/${c.id}`); await load(); }) });
      return textRow(c.title, `${c.issuer || ''} ${c.issued_on ? '· ' + formatDate(c.issued_on) : ''} · ${c.file_type || ''}`, [edit, delBtn]);
    }));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() {
  const form = $('#cert-form');
  $('#cert-reset').addEventListener('click', () => {
    editing = null; form.reset(); $('#cert-editor-title').textContent = 'New certificate';
  });
  bindSubmit(form, async () => {
    const payload = {
      title: formValue(form, 'title'),
      issuer: formValue(form, 'issuer') || null,
      issued_on: formValue(form, 'issued_on') || null,
      file_url: formValue(form, 'file_url') || null,
      file_type: formValue(form, 'file_type') || 'image',
      credential_url: formValue(form, 'credential_url') || null,
      sort_order: Number(formValue(form, 'sort_order') || 0)
    };
    const file = form.elements.file?.files?.[0];
    if (file) {
      const up = await upload('/certificates/upload', file);
      payload.file_url = up.url;
      payload.file_type = up.type;
    }
    if (editing) await put(`/certificates/${editing.id}`, payload);
    else await post('/certificates', payload);
    editing = null; form.reset(); $('#cert-editor-title').textContent = 'New certificate';
    await load();
  });
  await load();
}
