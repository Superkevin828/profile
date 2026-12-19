import { $, el, formatDate, setInlineLoading } from '/js/utils.js';
import { get, post, put, del } from '/js/api.js';
import { bindSubmit, formValue, textRow, removeRow } from './shared.js';
import { createUploadUI } from './uploader.js';
import { icon } from '/js/icons.js';

let editing = null;
let uploaded = null;

function fillForm(c) {
  editing = c; uploaded = c.file_url ? { url: c.file_url, type: c.file_type || 'image' } : null;
  const form = $('#cert-form');
  for (const k of ['title', 'issuer', 'issued_on', 'file_url', 'file_type', 'credential_url', 'sort_order']) form.elements[k].value = c[k] ?? '';
  $('#cert-editor-title').textContent = `Editing: ${c.title}`;
}

async function load() {
  const host = $('#cert-list');
  setInlineLoading(host, 'Loading certificates…');
  try {
    const list = await get('/certificates');
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No certificates yet.' }));
    host.replaceChildren(...list.map(c => {
      const edit = el('button', { class: 'btn btn--sm', type: 'button' }); edit.innerHTML = `${icon('edit')}<span>Edit</span>`; edit.addEventListener('click', () => fillForm(c));
      const delBtn = el('button', { class: 'btn btn--sm btn--danger', type: 'button' }); delBtn.innerHTML = `${icon('trash')}<span>Delete</span>`;
      delBtn.addEventListener('click', () => removeRow(`Delete "${c.title}"?`, async () => { await del(`/certificates/${c.id}`); await load(); }, { title: 'Delete certificate' }));
      return textRow(c.title, `${c.issuer || ''}${c.issued_on ? ' · ' + formatDate(c.issued_on) : ''} · ${c.file_type || ''}`, [edit, delBtn]);
    }));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() {
  const form = $('#cert-form');
  $('#cert-reset').addEventListener('click', () => { editing = null; uploaded = null; form.reset(); $('#cert-editor-title').textContent = 'New certificate'; });
  const saveBtn = form.querySelector('button[type="submit"]');
  createUploadUI($('#cert-file-uploader'), {
    endpoint: '/certificates/upload', accept: 'image/jpeg,image/png,image/webp,image/gif,application/pdf',
    maxSize: 10 * 1024 * 1024, maxSide: 2000, kind: 'any',
    label: 'Upload certificate file', hint: 'Image or PDF · max 10 MB',
    submitButtons: [saveBtn],
    onSuccess: (res) => { uploaded = { url: res.url, type: res.type || (res.url?.endsWith('.pdf') ? 'pdf' : 'image') }; form.elements.file_url.value = res.url; form.elements.file_type.value = uploaded.type; }
  });
  bindSubmit(form, async () => {
    const payload = {
      title: formValue(form, 'title'), issuer: formValue(form, 'issuer') || null,
      issued_on: formValue(form, 'issued_on') || null,
      file_url: formValue(form, 'file_url') || uploaded?.url || null,
      file_type: formValue(form, 'file_type') || uploaded?.type || 'image',
      credential_url: formValue(form, 'credential_url') || null,
      sort_order: Number(formValue(form, 'sort_order') || 0)
    };
    if (editing) await put(`/certificates/${editing.id}`, payload); else await post('/certificates', payload);
    editing = null; uploaded = null; form.reset(); $('#cert-editor-title').textContent = 'New certificate';
    await load();
  });
  await load();
}
