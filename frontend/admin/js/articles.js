import { $, el, formatDate, slugify, setInlineLoading } from '/js/utils.js';
import { get, post, put, del } from '/js/api.js';
import { bindSubmit, formValue, formChecked, parseTags, textRow, removeRow } from './shared.js';
import { createUploadUI } from './uploader.js';
import { icon } from '/js/icons.js';

let editing = null;
let coverUrl = '';

function fillForm(a) {
  editing = a;
  coverUrl = a.cover_url || '';
  const form = $('#article-form');
  for (const k of ['title', 'slug', 'excerpt', 'cover_url']) form.elements[k].value = a[k] || '';
  form.elements.tags.value = (a.tags || []).join(', ');
  form.elements.content.value = a.content || '';
  form.elements.published.checked = Boolean(a.published);
  $('#editor-title').textContent = a.title ? `Editing: ${a.title}` : 'New article';
  renderPreview();
}

function renderPreview() {
  const value = $('#article-form').elements.content.value;
  const host = $('#md-preview');
  if (window.marked && window.DOMPurify) {
    host.innerHTML = window.DOMPurify.sanitize(window.marked.parse(value || ''));
  } else {
    host.textContent = value || 'Live preview requires marked + DOMPurify.';
  }
}

async function load() {
  const host = $('#article-list');
  setInlineLoading(host, 'Loading articles…');
  try {
    const list = await get('/articles?all=true');
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No articles yet.' }));
    host.replaceChildren(...list.map(a => {
      const edit = el('button', { class: 'btn btn--sm', type: 'button' });
      edit.innerHTML = `${icon('edit')}<span>Edit</span>`;
      edit.addEventListener('click', () => fillForm(a));
      const toggle = el('button', { class: 'btn btn--sm', type: 'button', text: a.published ? 'Unpublish' : 'Publish' });
      toggle.addEventListener('click', async () => {
        try {
          await put(`/articles/${a.id}`, { title: a.title, slug: a.slug, excerpt: a.excerpt || '', content: a.content || '', cover_url: a.cover_url || '', tags: a.tags || [], published: !a.published, read_time: a.read_time || 1 });
          await load();
        } catch (err) { (await import('/js/utils.js')).toast(err.message || 'Update failed.', 'error'); }
      });
      const delBtn = el('button', { class: 'btn btn--sm btn--danger', type: 'button' });
      delBtn.innerHTML = `${icon('trash')}<span>Delete</span>`;
      delBtn.addEventListener('click', () => removeRow(`Delete "${a.title}"?`, async () => { await del(`/articles/${a.id}`); await load(); }, { title: 'Delete article' }));
      return textRow(a.title, `${a.published ? 'Published' : 'Draft'} · ${formatDate(a.created_at)} · ${a.read_time || 1} min`, [edit, toggle, delBtn]);
    }));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() {
  const form = $('#article-form');
  form.elements.content.addEventListener('input', renderPreview);
  form.elements.title.addEventListener('input', () => {
    if (!editing || !form.elements.slug.value) form.elements.slug.value = slugify(form.elements.title.value);
  });
  $('#article-reset').addEventListener('click', () => {
    editing = null; coverUrl = ''; form.reset(); $('#editor-title').textContent = 'New article'; renderPreview();
  });

  const saveBtn = form.querySelector('button[type="submit"]');
  createUploadUI($('#article-cover-uploader'), {
    endpoint: '/articles/upload/cover', accept: 'image/jpeg,image/png,image/webp,image/gif',
    maxSize: 5 * 1024 * 1024, maxSide: 1600, kind: 'image',
    label: 'Upload cover image', hint: 'Optional cover image · max 5 MB',
    submitButtons: [saveBtn],
    onSuccess: (res) => { coverUrl = res.url; form.elements.cover_url.value = res.url; }
  });

  bindSubmit(form, async () => {
    const payload = {
      title: formValue(form, 'title'),
      slug: formValue(form, 'slug') || slugify(formValue(form, 'title')),
      excerpt: formValue(form, 'excerpt') || null,
      content: formValue(form, 'content') || null,
      cover_url: formValue(form, 'cover_url') || coverUrl || null,
      tags: parseTags(formValue(form, 'tags')),
      published: formChecked(form, 'published')
    };
    if (editing) await put(`/articles/${editing.id}`, payload);
    else await post('/articles', payload);
    editing = null; coverUrl = ''; form.reset(); $('#editor-title').textContent = 'New article';
    renderPreview();
    await load();
  });
  await load();
}
