import { $, el } from '/js/utils.js';
import { get, put, upload } from '/js/api.js';
import { bindSubmit, formValue, actionButton } from './shared.js';

let profile = null;

function show(p) {
  profile = p;
  const form = $('#profile-form');
  for (const key of ['name', 'headline', 'bio', 'location', 'email', 'github_url', 'linkedin_url', 'whatsapp', 'feeling_emoji', 'feeling_text']) {
    if (form.elements[key]) form.elements[key].value = p[key] || '';
  }
  const dp = $('#dp-preview');
  if (p.dp_url) dp.replaceChildren(el('img', { class: 'preview-img', src: p.dp_url, alt: 'Current DP' }));
  const banner = $('#banner-preview');
  if (p.banner_url) banner.replaceChildren(el('img', { class: 'preview-img', src: p.banner_url, alt: 'Current banner' }));
  const cv = $('#cv-preview');
  cv.replaceChildren();
  if (p.cv_url) cv.append(el('a', { class: 'btn btn--sm', href: p.cv_url, target: '_blank', rel: 'noopener noreferrer', text: 'View current CV ↗' }));
}

function bindUpload(inputId, endpoint, previewId) {
  const input = $(inputId);
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const res = await upload(endpoint, file);
      const preview = $(previewId);
      preview.replaceChildren(el('img', { class: 'preview-img', src: res.url, alt: 'Upload preview' }));
      if (res.profile) profile = res.profile;
    } catch (err) {
      const { toast } = await import('/js/utils.js');
      toast(err.message || 'Upload failed.', 'error');
    }
  });
}

export async function init() {
  bindSubmit($('#profile-form'), async form => {
    const payload = {};
    for (const key of ['name', 'headline', 'bio', 'location', 'email', 'github_url', 'linkedin_url', 'whatsapp', 'feeling_emoji', 'feeling_text']) {
      payload[key] = formValue(form, key) || null;
    }
    profile = await put('/profile', payload);
  });
  bindUpload('#dp-input', '/profile/upload/dp', '#dp-preview');
  bindUpload('#banner-input', '/profile/upload/banner', '#banner-preview');
  bindUpload('#cv-input', '/profile/upload/cv', '#cv-preview');
  actionButton('Reload', () => load(), 'btn--ghost');
  await load();
}

async function load() {
  const host = $('#profile-form');
  host.classList.add('is-loading');
  try { show(await get('/profile')); }
  finally { host.classList.remove('is-loading'); }
}
