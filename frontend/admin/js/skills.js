import { $, el } from '/js/utils.js';
import { get, post, put, del } from '/js/api.js';
import { bindSubmit, formValue, formChecked, textRow, removeRow } from './shared.js';

let editing = null;

function fillForm(s) {
  editing = s;
  const form = $('#skill-form');
  for (const k of ['name', 'category', 'level', 'icon', 'sort_order']) form.elements[k].value = s[k] ?? '';
  form.elements.featured.checked = Boolean(s.featured);
  $('#skill-editor-title').textContent = `Editing: ${s.name}`;
}

async function load() {
  const host = $('#skill-list');
  host.replaceChildren(el('div', { class: 'loader', text: 'Loading skills…' }));
  try {
    const list = await get('/skills');
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No skills yet.' }));
    host.replaceChildren(...list.map(s => textRow(
      s.name,
      `${s.category || 'Uncategorised'} · ${s.level ?? 0}%${s.featured ? ' · featured' : ''}`,
      [
        Object.assign(el('button', { class: 'btn btn--sm', type: 'button', text: 'Edit' }), { onclick: () => fillForm(s) }),
        el('button', { class: 'btn btn--sm btn--danger', type: 'button', text: 'Delete', onclick: () => removeRow(`Delete ${s.name}?`, async () => { await del(`/skills/${s.id}`); await load(); }) })
      ]
    )));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() {
  const form = $('#skill-form');
  $('#skill-reset').addEventListener('click', () => { editing = null; form.reset(); $('#skill-editor-title').textContent = 'New skill'; });
  bindSubmit(form, async () => {
    const payload = {
      name: formValue(form, 'name'),
      category: formValue(form, 'category') || null,
      level: Number(formValue(form, 'level') || 0),
      icon: formValue(form, 'icon') || null,
      featured: formChecked(form, 'featured'),
      sort_order: Number(formValue(form, 'sort_order') || 0)
    };
    if (editing) await put(`/skills/${editing.id}`, payload);
    else await post('/skills', payload);
    editing = null; form.reset(); $('#skill-editor-title').textContent = 'New skill';
    await load();
  });
  await load();
}
