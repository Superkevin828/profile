import { $, el } from '/js/utils.js';
import { get, post, put, del, upload } from '/js/api.js';
import { bindSubmit, formValue, parseTags, textRow, removeRow } from './shared.js';

let editing = null;

function fillForm(p) {
  editing = p;
  const form = $('#project-form');
  for (const k of ['title', 'description', 'repo_url', 'live_url', 'image_url', 'sort_order']) form.elements[k].value = p[k] ?? '';
  form.elements.tech_tags.value = (p.tech_tags || []).join(', ');
  $('#project-editor-title').textContent = `Editing: ${p.title}`;
}

async function load() {
  const host = $('#project-list');
  host.replaceChildren(el('div', { class: 'loader', text: 'Loading projects…' }));
  try {
    const list = await get('/projects');
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No projects yet.' }));
    host.replaceChildren(...list.map(p => textRow(
      p.title,
      (p.tech_tags || []).join(', ') || p.description || '',
      [
        el('button', { class: 'btn btn--sm', type: 'button', text: 'Edit', onclick: () => fillForm(p) }),
        el('button', { class: 'btn btn--sm btn--danger', type: 'button', text: 'Delete', onclick: () => removeRow(`Delete ${p.title}?`, async () => { await del(`/projects/${p.id}`); await load(); }) })
      ]
    )));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() {
  const form = $('#project-form');
  $('#project-reset').addEventListener('click', () => { editing = null; form.reset(); $('#project-editor-title').textContent = 'New project'; });
  bindSubmit(form, async () => {
    const payload = {
      title: formValue(form, 'title'),
      description: formValue(form, 'description') || null,
      tech_tags: parseTags(formValue(form, 'tech_tags')),
      repo_url: formValue(form, 'repo_url') || null,
      live_url: formValue(form, 'live_url') || null,
      image_url: formValue(form, 'image_url') || null,
      sort_order: Number(formValue(form, 'sort_order') || 0)
    };
    const file = form.elements.image_file?.files?.[0];
    if (file) payload.image_url = (await upload('/projects/upload', file)).url;
    if (editing) await put(`/projects/${editing.id}`, payload);
    else await post('/projects', payload);
    editing = null; form.reset(); $('#project-editor-title').textContent = 'New project';
    await load();
  });
  await load();
}
