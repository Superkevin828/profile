import { $, el, formatDate, slugify, toast } from '/js/utils.js';
import { get, post, put, del, upload } from '/js/api.js';
import { bindSubmit, formValue, formChecked, parseTags, textRow, removeRow } from './shared.js';

let editing = null;

function fillForm(a) {
  editing = a;
  const form = $('#article-form');
  for (const k of ['title', 'slug', 'excerpt', 'cover_url', 'tags']) form.elements[k].value = a[k] || (k === 'tags' ? (a.tags || []).join(', ') : '');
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
  host.replaceChildren(el('div', { class: 'loader', text: 'Loading articles…' }));
  try {
    const list = await get('/articles?all=true');
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No articles yet.' }));
    host.replaceChildren(...list.map(a => textRow(
      a.title,
      `${a.published ? 'Published' : 'Draft'} · ${formatDate(a.created_at)} · ${a.read_time || 1} min`,
      [
        { label: 'Edit', fn: () => fillForm(a) },
        { label: a.published ? 'Unpublish' : 'Publish', fn: async () => {
          await put(`/articles/${a.id}`, {
            title: a.title, slug: a.slug, excerpt: a.excerpt || '', content: a.content || '',
            cover_url: a.cover_url || '', tags: a.tags || [], published: !a.published,
            read_time: a.read_time || 1
          });
          await load();
        } },
        { label: 'Delete', kind: 'btn--danger', fn: () => removeRow(`Delete "${a.title}"?`, async () => { await del(`/articles/${a.id}`); await load(); }) }
      ].map(x => {
        const b = el('button', { class: `btn btn--sm ${x.kind || ''}`, type: 'button', text: x.label });
        b.addEventListener('click', x.fn);
        return b;
      })
    )));
  } catch (err) { host.replaceChildren(el('p', { class: 'muted', text: err.message })); }
}

export async function init() {
  const form = $('#article-form');
  form.elements.content.addEventListener('input', renderPreview);
  form.elements.title.addEventListener('input', () => {
    if (!editing || !form.elements.slug.value) form.elements.slug.value = slugify(form.elements.title.value);
  });
  $('#article-reset').addEventListener('click', () => {
    editing = null;
    form.reset();
    $('#editor-title').textContent = 'New article';
    renderPreview();
  });

  bindSubmit(form, async () => {
    const payload = {
      title: formValue(form, 'title'),
      slug: formValue(form, 'slug') || slugify(formValue(form, 'title')),
      excerpt: formValue(form, 'excerpt') || null,
      content: formValue(form, 'content') || null,
      cover_url: formValue(form, 'cover_url') || null,
      tags: parseTags(formValue(form, 'tags')),
      published: formChecked(form, 'published')
    };
    const file = form.elements.cover_file?.files?.[0];
    if (file) payload.cover_url = (await upload('/articles/upload/cover', file)).url;
    if (editing) await put(`/articles/${editing.id}`, payload);
    else await post('/articles', payload);
    editing = null;
    form.reset();
    $('#editor-title').textContent = 'New article';
    renderPreview();
    await load();
  });
  await load();
}
