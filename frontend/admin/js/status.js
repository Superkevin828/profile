import { $, el, timeAgo } from '/js/utils.js';
import { get, post, put, del, upload } from '/js/api.js';
import { bindSubmit, formValue, removeRow, actionButton } from './shared.js';

const emojis = ['🚀', '😎', '🔥', '💡', '🛠️', '☕', '🎧', '💻', '📚', '🧠', '⚡', '🌙', '🎯', '🙌', '🐛', '✅'];
const colors = ['#123243', '#1b3a2f', '#3b2340', '#3a2a18', '#183052', '#4a1f2a', '#263238'];
let type = 'text';
let bg = colors[0];

function renderTypes() {
  document.querySelectorAll('[data-status-type]').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.statusType === type);
  });
  $('#image-field').hidden = type !== 'image';
  $('#image-upload-field').hidden = type !== 'image';
  $('#text-field').hidden = type === 'image';
  $('#emoji-field').hidden = type !== 'feeling';
  $('#color-field').hidden = type === 'image';
}

function renderColors() {
  const host = $('#color-swatches');
  host.replaceChildren(...colors.map(c => el('button', {
    type: 'button',
    style: `background:${c}`,
    class: c === bg ? 'is-selected' : '',
    'aria-label': `Choose ${c}`,
    onclick: () => { bg = c; renderColors(); }
  })));
}

function renderEmojis() {
  const host = $('#emoji-grid');
  host.replaceChildren(...emojis.map(e => el('button', {
    type: 'button', text: e, 'aria-label': `Use ${e}`,
    onclick: () => { $('#status-emoji').value = e; $('#feeling-form').elements.emoji.value = e; }
  })));
}

async function load() {
  const host = $('#status-list');
  host.replaceChildren(el('div', { class: 'loader', text: 'Loading statuses…' }));
  try {
    const [active, all] = await Promise.all([get('/statuses'), get('/statuses/all')]);
    const expired = all.filter(s => !active.some(a => a.id === s.id));
    if (expired.length) post('/statuses/cleanup', {}).catch(() => {});
    const list = [...active].reverse();
    if (!list.length) return host.replaceChildren(el('p', { class: 'muted', text: 'No active statuses. The DP ring is grey.' }));
    host.replaceChildren(...list.map(s => {
      const remaining = Math.max(0, 24 * 60 - Math.floor((Date.now() - new Date(s.created_at).getTime()) / 60000));
      return el('div', { class: 'list-row' },
        el('div', {},
          el('strong', { text: `${s.type === 'feeling' ? (s.emoji || '✨') + ' ' : ''}${s.text || (s.image_url ? 'Image status' : 'Status')}` }),
          el('div', { class: 'muted', style: 'font-size:.8rem', text: `${timeAgo(s.created_at)} · ${remaining}m remaining` })
        ),
        actionButton('Delete', () => removeRow('Delete this status?', async () => {
          await del(`/statuses/${s.id}`);
          await load();
        }), 'btn--danger')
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

  bindSubmit($('#status-form'), async form => {
    let imageUrl = formValue(form, 'image_url') || null;
    const file = form.elements.image_file?.files?.[0];
    if (file) imageUrl = (await upload('/statuses/upload', file)).url;
    await post('/statuses', {
      type,
      text: formValue(form, 'text') || null,
      emoji: formValue(form, 'emoji') || null,
      bg_color: type === 'image' ? null : bg,
      image_url: imageUrl
    });
    form.reset();
    await load();
  });

  const about = $('#feeling-form');
  bindSubmit(about, async form => {
    await put('/profile', {
      feeling_emoji: formValue(form, 'emoji') || null,
      feeling_text: formValue(form, 'text') || null
    });
  });

  actionButton('Clean up expired', () => post('/statuses/cleanup', {}).then(load), 'btn--ghost');
  get('/profile').then(p => {
    $('#feeling-form').elements.emoji.value = p.feeling_emoji || '';
    $('#feeling-form').elements.text.value = p.feeling_text || '';
  }).catch(() => {});
  await load();
}
