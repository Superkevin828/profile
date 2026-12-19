import { $, el, timeAgo, setInlineLoading } from '/js/utils.js';
import { get, post, put, del } from '/js/api.js';
import { bindSubmit, formValue, removeRow } from './shared.js';
import { createUploadUI } from './uploader.js';
import { icon } from '/js/icons.js';

const emojis = ['🚀', '😎', '🔥', '💡', '🛠️', '☕', '🎧', '💻', '📚', '🧠', '⚡', '🌙', '🎯', '🙌', '🐛', '✅'];
const colors = ['#1a1408', '#2a2108', '#3a2e10', '#1f1a10', '#000000', '#2b1a10', '#1a1200'];
let type = 'text';
let bg = colors[0];
let uploadedImageUrl = null;

function renderTypes() {
  document.querySelectorAll('[data-status-type]').forEach(btn => {
    const active = btn.dataset.statusType === type;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  $('#text-field').hidden = type === 'image';
  $('#emoji-field').hidden = type !== 'feeling';
  $('#color-field').hidden = type === 'image';
  $('#image-uploader-wrap').hidden = type !== 'image';
}

function renderColors() {
  const host = $('#color-swatches');
  host.replaceChildren(...colors.map(c => el('button', {
    type: 'button',
    style: `background:${c}`,
    class: c === bg ? 'is-selected' : '',
    'aria-label': `Choose ${c}`,
    'aria-pressed': c === bg ? 'true' : 'false',
    onclick: () => { bg = c; renderColors(); }
  })));
}

function renderEmojis() {
  const host = $('#emoji-grid');
  host.replaceChildren(...emojis.map(e => el('button', {
    type: 'button', text: e, 'aria-label': `Use ${e}`,
    onclick: () => { $('#status-emoji').value = e; const f = $('#feeling-form'); if (f?.elements?.emoji) f.elements.emoji.value = e; }
  })));
}

async function load() {
  const host = $('#status-list');
  setInlineLoading(host, 'Loading statuses…');
  try {
    const [active, all] = await Promise.all([get('/statuses'), get('/statuses/all')]);
    const expired = all.filter(s => !active.some(a => a.id === s.id));
    if (expired.length) post('/statuses/cleanup', {}).catch(() => {});
    const list = [...active].reverse();
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No active statuses. The DP ring is grey.' }));
    host.replaceChildren(...list.map(s => {
      const remaining = Math.max(0, 24 * 60 - Math.floor((Date.now() - new Date(s.created_at).getTime()) / 60000));
      const delBtn = el('button', { class: 'btn btn--sm btn--danger', type: 'button' });
      delBtn.innerHTML = `${icon('trash')}<span>Delete</span>`;
      delBtn.addEventListener('click', () => removeRow('Delete this status?', async () => { await del(`/statuses/${s.id}`); await load(); }, { title: 'Delete status' }));
      return el('div', { class: 'list-row' },
        el('div', { class: 'list-row__main' },
          el('strong', { text: `${s.type === 'feeling' ? (s.emoji || '✨') + ' ' : ''}${s.text || (s.image_url ? 'Image status' : 'Status')}` }),
          el('div', { class: 'muted list-row__sub', text: `${timeAgo(s.created_at)} · ${remaining}m remaining` })
        ),
        el('div', { class: 'row-actions' }, delBtn)
      );
    }));
  } catch (err) {
    host.replaceChildren(el('p', { class: 'muted', text: err.message }));
  }
}

export async function init() {
  renderTypes();
  renderColors();
  renderEmojis();
  document.querySelectorAll('[data-status-type]').forEach(btn => btn.addEventListener('click', () => {
    type = btn.dataset.statusType;
    renderTypes();
  }));

  const statusForm = $('#status-form');
  const saveBtn = statusForm.querySelector('button[type="submit"]');
  createUploadUI($('#status-image-uploader'), {
    endpoint: '/statuses/upload', accept: 'image/jpeg,image/png,image/webp,image/gif',
    maxSize: 5 * 1024 * 1024, maxSide: 1600, kind: 'image',
    label: 'Upload status image', hint: 'Image status · max 5 MB',
    submitButtons: [saveBtn],
    onSuccess: (res) => { uploadedImageUrl = res.url; const hidden = $('#status-image-url'); if (hidden) hidden.value = res.url; }
  });

  bindSubmit(statusForm, async form => {
    const imageUrl = uploadedImageUrl || formValue(form, 'image_url') || null;
    await post('/statuses', {
      type,
      text: formValue(form, 'text') || null,
      emoji: formValue(form, 'emoji') || null,
      bg_color: type === 'image' ? null : bg,
      image_url: imageUrl
    });
    uploadedImageUrl = null;
    const hidden = $('#status-image-url'); if (hidden) hidden.value = '';
    form.reset();
    renderTypes();
    await load();
  });

  bindSubmit($('#feeling-form'), async form => {
    await put('/profile', {
      feeling_emoji: formValue(form, 'emoji') || null,
      feeling_text: formValue(form, 'text') || null
    });
  });

  get('/profile').then(p => {
    const f = $('#feeling-form');
    if (f?.elements?.emoji) f.elements.emoji.value = p.feeling_emoji || '';
    if (f?.elements?.text) f.elements.text.value = p.feeling_text || '';
  }).catch(() => {});
  await load();
}
