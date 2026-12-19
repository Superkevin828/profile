import { $, el } from '/js/utils.js';
import { get, put } from '/js/api.js';
import { bindSubmit, formValue } from './shared.js';
import { createUploadUI } from './uploader.js';
import { icon } from '/js/icons.js';

let profile = null;

function show(p) {
  profile = p;
  const form = $('#profile-form');
  for (const key of ['name', 'headline', 'bio', 'location', 'email', 'github_url', 'linkedin_url', 'whatsapp', 'feeling_emoji', 'feeling_text']) {
    if (form.elements[key]) form.elements[key].value = p[key] || '';
  }
  renderPreview('#dp-preview', p.dp_url, 'Current profile picture', 'No DP yet.');
  renderPreview('#banner-preview', p.banner_url, 'Current banner', 'No banner yet.');
  const cv = $('#cv-preview');
  cv.replaceChildren();
  if (p.cv_url) cv.append(el('a', { class: 'btn btn--sm', href: p.cv_url, target: '_blank', rel: 'noopener noreferrer', text: 'View current CV ↗' }));
  else cv.append(el('div', { class: 'muted', text: 'No CV uploaded yet.' }));
}

function renderPreview(selector, url, alt, empty) {
  const node = $(selector);
  if (!node) return;
  if (url) node.replaceChildren(el('img', { class: 'preview-img', src: url, alt, loading: 'lazy', width: '800', height: '400' }));
  else node.replaceChildren(el('div', { class: 'muted', text: empty }));
}

async function load() {
  const status = $('#profile-load-status');
  if (status) { status.hidden = false; status.innerHTML = `<span class="inline-loader"><span class="inline-loader__spinner">${icon('spinner')}</span><span class="inline-loader__text">Loading profile…</span></span>`; }
  try {
    show(await get('/profile'));
  } catch (err) {
    if (status) { status.hidden = false; status.innerHTML = `<div class="state state--error" style="padding:1rem">Could not load profile. ${err?.message || ''}</div>`; return; }
  } finally {
    if (status && !status.querySelector('.state--error')) { status.hidden = true; status.innerHTML = ''; }
  }
}

export async function init() {
  bindSubmit($('#profile-form'), async form => {
    const payload = {};
    for (const key of ['name', 'headline', 'bio', 'location', 'email', 'github_url', 'linkedin_url', 'whatsapp', 'feeling_emoji', 'feeling_text']) {
      payload[key] = formValue(form, key) || null;
    }
    profile = await put('/profile', payload);
  });

  createUploadUI($('#dp-uploader'), {
    endpoint: '/profile/upload/dp', accept: 'image/jpeg,image/png,image/webp,image/gif',
    maxSize: 5 * 1024 * 1024, maxSide: 1600, kind: 'image',
    label: 'Upload profile photo', hint: 'JPG, PNG, WebP or GIF · max 5 MB',
    onSuccess: (res) => { renderPreview('#dp-preview', res.url, 'Current profile picture', ''); if (res.profile) profile = res.profile; }
  });
  createUploadUI($('#banner-uploader'), {
    endpoint: '/profile/upload/banner', accept: 'image/jpeg,image/png,image/webp,image/gif',
    maxSize: 5 * 1024 * 1024, maxSide: 2400, kind: 'image',
    label: 'Upload banner image', hint: 'Wide image recommended · max 5 MB',
    onSuccess: (res) => { renderPreview('#banner-preview', res.url, 'Current banner', ''); if (res.profile) profile = res.profile; }
  });
  createUploadUI($('#cv-uploader'), {
    endpoint: '/profile/upload/cv', accept: 'application/pdf',
    maxSize: 10 * 1024 * 1024, kind: 'pdf',
    label: 'Upload CV (PDF)', hint: 'PDF only · max 10 MB',
    onSuccess: (res) => {
      const cv = $('#cv-preview');
      cv.replaceChildren(el('a', { class: 'btn btn--sm', href: res.url, target: '_blank', rel: 'noopener noreferrer', text: 'View current CV ↗' }));
      if (res.profile) profile = res.profile;
    }
  });

  await load();
}
