import { $, el, setInlineLoading } from '/js/utils.js';
import { get, post, put, del } from '/js/api.js';
import { bindSubmit, formValue, parseTags, textRow, removeRow } from './shared.js';
import { createUploadUI } from './uploader.js';
import { icon } from '/js/icons.js';

let editing = null;
let imageUrl = '';

function fillForm(p) {
  editing = p; imageUrl = p.image_url || '';
  const form = $('#project-form');
  for (const k of ['title', 'description', 'repo_url', 'live_url', 'image_url', 'sort_order']) form.elements[k].value = p[k] ?? '';
  form.elements.tech_tags.value = (p.tech_tags || []).join(', ');
  $('#project-editor-title').textContent = `Editing: ${p.title}`;
}

async function load() {
  const host = $('#project-list');
  setInlineLoading(host, 'Loading projects…');
  try {
    const list = await get('/projects');
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No projects yet.' }));
    host.replaceChildren(...list.map(p => {
      const edit = el('button', { class: 'btn btn--sm', type: 'button' }); edit.innerHTML = `${icon('edit')}<span>Edit</span>`; edit.addEventListener('click', () => fillForm(p));
      const delBtn = el('button', { class: 'btn btn--sm btn--danger', type: 'button' }); delBtn.innerHTML = `${icon('trash')}<span>Delete</span>`;
      delBtn.addEventListener('click', () => removeRow(`Delete ${p.title}?`, async () => { await del(`/projects/${p.id}`); await load(); }, { title: 'Delete project' }));
      return textRow(p.title, (p.tech_tags || []).join(', ') || p.description || '', [edit, delBtn]);
    }));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() {
  const form = $('#project-form');
  $('#project-reset').addEventListener('click', () => { editing = null; imageUrl=''; form.reset(); $('#project-editor-title').textContent = 'New project'; });
  const saveBtn = form.querySelector('button[type="submit"]');
  createUploadUI($('#project-image-uploader'), {
    endpoint: '/projects/upload', accept: 'image/jpeg,image/png,image/webp,image/gif',
    maxSize: 5 * 1024 * 1024, maxSide: 1600, kind: 'image',
    label: 'Upload project image', hint: 'Optional screenshot · max 5 MB',
    submitButtons: [saveBtn], onSuccess: (res) => { imageUrl = res.url; form.elements.image_url.value = res.url; }
  });
  bindSubmit(form, async () => {
    const payload = {
      title: formValue(form, 'title'), description: formValue(form, 'description') || null,
      tech_tags: parseTags(formValue(form, 'tech_tags')), repo_url: formValue(form, 'repo_url') || null,
      live_url: formValue(form, 'live_url') || null, image_url: formValue(form, 'image_url') || imageUrl || null,
      sort_order: Number(formValue(form, 'sort_order') || 0)
    };
    if (editing) await put(`/projects/${editing.id}`, payload); else await post('/projects', payload);
    editing = null; imageUrl=''; form.reset(); $('#project-editor-title').textContent = 'New project';
    await load();
  });
  await load();
}
