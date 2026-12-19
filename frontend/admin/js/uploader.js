import { uploadWithProgress } from '/js/api.js';
import { toast } from '/js/utils.js';
import { icon } from '/js/icons.js';

const MB = 1024 * 1024;
let activeUploads = 0;

function bytes(n) {
  if (!Number.isFinite(n) || n <= 0) return '0 MB';
  if (n < MB) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / MB).toFixed(n >= 10 * MB ? 1 : 2)} MB`;
}
function etaText(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '—';
  if (sec < 5) return 'a few seconds';
  if (sec < 60) return `${Math.ceil(sec)}s`;
  const m = Math.floor(sec / 60); const s = Math.ceil(sec % 60);
  return `${m}m ${s}s`;
}
function speedText(bps) {
  if (!Number.isFinite(bps) || bps <= 0) return '—';
  return `${bytes(bps)}/s`;
}

function setBusy(delta) {
  activeUploads = Math.max(0, activeUploads + delta);
  document.body.classList.toggle('is-uploading', activeUploads > 0);
}
window.addEventListener('beforeunload', (e) => {
  if (activeUploads > 0) { e.preventDefault(); e.returnValue = ''; }
});

async function compressImage(file, { maxSide = 1600, quality = 0.82 } = {}) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read image.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const prefersWebP = file.type !== 'image/jpeg';
    const type = prefersWebP ? 'image/webp' : 'image/jpeg';
    let blob = await new Promise(r => canvas.toBlob(r, type, quality));
    if (!blob && type === 'image/webp') blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === 'image/webp' ? '.webp' : '.jpg';
    return new File([blob], file.name.replace(/\.[^.]+$/, ext), { type: blob.type, lastModified: Date.now() });
  } finally { URL.revokeObjectURL(url); }
}

async function prepareImageForUpload(file, options) {
  try {
    return { file: await compressImage(file, options), error: null };
  } catch (error) {
    return { file, error };
  }
}

export function createUploadUI(container, opts = {}) {
  const cfg = {
    endpoint: opts.endpoint,
    field: opts.field || 'file',
    accept: opts.accept || 'image/*',
    maxSize: opts.maxSize || 5 * MB,
    maxSide: opts.maxSide || 1600,
    kind: opts.kind || 'image', // image | pdf | any
    label: opts.label || 'Upload file',
    hint: opts.hint || 'Tap to choose or drop a file',
    onSuccess: opts.onSuccess || (() => {}),
    onStart: opts.onStart || (() => {}),
    onEnd: opts.onEnd || (() => {}),
    submitButtons: opts.submitButtons || [],
  };

  container.classList.add('upload-ui');
  container.innerHTML = `
    <div class="upload-drop" tabindex="0" role="button" aria-label="${cfg.label}">
      <input class="upload-input" type="file" accept="${cfg.accept}" aria-hidden="true" tabindex="-1">
      <div class="upload-drop__icon">${icon(cfg.kind === 'pdf' ? 'file' : 'upload')}</div>
      <div class="upload-drop__body">
        <div class="upload-drop__title">${cfg.label}</div>
        <div class="upload-drop__hint">${cfg.hint}</div>
      </div>
    </div>
    <div class="upload-preview" hidden></div>
    <div class="upload-status" aria-live="polite"></div>
    <div class="upload-progress" hidden>
      <div class="upload-progress__meta"><span class="upload-progress__label">Uploading…</span><span class="upload-progress__pct">0%</span></div>
      <div class="upload-progress__track" role="progressbar" aria-label="Upload progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <div class="upload-progress__bar" style="width:0%"></div>
      </div>
      <div class="upload-progress__detail"><span class="upload-progress__bytes"></span><span class="upload-progress__speed"></span><span class="upload-progress__eta"></span></div>
      <button type="button" class="btn btn--ghost btn--sm upload-cancel">Cancel</button>
    </div>
    <div class="upload-actions" hidden>
      <button type="button" class="btn btn--sm btn--ghost upload-retry">Retry</button>
    </div>`;

  const drop = container.querySelector('.upload-drop');
  const input = container.querySelector('.upload-input');
  const preview = container.querySelector('.upload-preview');
  const status = container.querySelector('.upload-status');
  const progressWrap = container.querySelector('.upload-progress');
  const bar = container.querySelector('.upload-progress__bar');
  const track = container.querySelector('.upload-progress__track');
  const pctEl = container.querySelector('.upload-progress__pct');
  const labelEl = container.querySelector('.upload-progress__label');
  const bytesEl = container.querySelector('.upload-progress__bytes');
  const speedEl = container.querySelector('.upload-progress__speed');
  const etaEl = container.querySelector('.upload-progress__eta');
  const cancelBtn = container.querySelector('.upload-cancel');
  const retryBtn = container.querySelector('.upload-retry');
  const actions = container.querySelector('.upload-actions');
  let currentFile = null;
  let controller = null;
  let busy = false;

  function setStatus(msg, kind = '') {
    status.className = `upload-status ${kind ? `upload-status--${kind}` : ''}`.trim();
    status.innerHTML = msg;
  }
  function setButtons(disabled) {
    for (const btn of cfg.submitButtons) { if (btn) { btn.disabled = disabled; btn.classList.toggle('is-loading', disabled); } }
  }
  function showPreview(file) {
    preview.hidden = false;
    preview.replaceChildren();
    if (file.type.startsWith('image/')) {
      const img = document.createElement('img');
      img.className = 'upload-preview__img';
      img.alt = file.name;
      img.src = URL.createObjectURL(file);
      img.onload = () => URL.revokeObjectURL(img.src);
      img.onerror = () => {
        URL.revokeObjectURL(img.src);
        const row = document.createElement('div');
        row.className = 'upload-preview__file';
        row.innerHTML = `${icon('file')}<div><div class="upload-preview__name"></div><div class="upload-preview__meta">${bytes(file.size)}</div></div>`;
        row.querySelector('.upload-preview__name').textContent = file.name;
        preview.replaceChildren(row);
      };
      preview.append(img, Object.assign(document.createElement('div'), { className: 'upload-preview__meta', textContent: `${file.name} · ${bytes(file.size)}` }));
    } else {
      const row = document.createElement('div');
      row.className = 'upload-preview__file';
      row.innerHTML = `${icon('file')}<div><div class="upload-preview__name">${file.name}</div><div class="upload-preview__meta">${bytes(file.size)}</div></div>`;
      preview.append(row);
    }
  }
  function resetProgress() {
    bar.style.width = '0%'; pctEl.textContent = '0%'; track.setAttribute('aria-valuenow', '0');
    bytesEl.textContent = ''; speedEl.textContent = ''; etaEl.textContent = ''; labelEl.textContent = 'Uploading…';
  }

  function validate(file) {
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    if (cfg.kind === 'image' && !isImage) return 'Please choose an image file (JPG, PNG, WebP or GIF).';
    if (cfg.kind === 'pdf' && !isPdf) return 'Please choose a PDF file.';
    if (cfg.accept && cfg.accept !== '*/*') {
      const ok = cfg.accept.split(',').map(s => s.trim()).some(a => a.endsWith('/*') ? file.type.startsWith(a.slice(0, -1)) : file.type === a || file.name.toLowerCase().endsWith(a));
      if (!ok) return 'This file type is not supported for this upload.';
    }
    if (file.size > cfg.maxSize) return `File is too large (${bytes(file.size)}). Maximum is ${bytes(cfg.maxSize)}.`;
    return null;
  }

  async function start(file) {
    if (busy) return;
    currentFile = file;
    const err = validate(file);
    if (err) { setStatus(`${icon('alert')} ${err}`, 'error'); toast(err, 'error'); actions.hidden = true; return; }
    actions.hidden = true;
    showPreview(file);
    let toSend = file;
    try {
      busy = true; setBusy(1); setButtons(true); cfg.onStart(file);
      let optimizationFailed = false;
      if (file.type.startsWith('image/') && file.type !== 'image/gif') {
        setStatus(`${icon('spinner')} Optimizing image…`, 'info');
        const prepared = await prepareImageForUpload(file, { maxSide: cfg.maxSide, quality: 0.82 });
        toSend = prepared.file;
        if (prepared.error) {
          optimizationFailed = true;
          console.warn('Image optimization failed; uploading the original file.', prepared.error);
        }
        if (toSend !== file) showPreview(toSend);
      }
      setStatus(optimizationFailed ? `${icon('alert')} Could not optimize this image; uploading the original file.` : '');
      progressWrap.hidden = false; resetProgress();
      controller = new AbortController();
      const result = await uploadWithProgress(cfg.endpoint, toSend, {
        field: cfg.field,
        signal: controller.signal,
        onProgress: ({ loaded, total, percent, speedBps, etaSec }) => {
          bar.style.width = `${percent}%`;
          pctEl.textContent = `${percent}%`;
          track.setAttribute('aria-valuenow', String(percent));
          bytesEl.textContent = `${bytes(loaded)} of ${bytes(total || toSend.size)}`;
          speedEl.textContent = speedText(speedBps);
          etaEl.textContent = etaSec == null ? '' : `ETA ${etaText(etaSec)}`;
          if (percent >= 100) { labelEl.textContent = 'Saving…'; setStatus(`${icon('spinner')} Saving on server…`, 'info'); }
        }
      });
      progressWrap.hidden = true;
      setStatus(`${icon('check')} Uploaded successfully.`, 'success');
      toast('Upload complete.', 'ok');
      cfg.onSuccess(result, toSend);
      input.value = '';
    } catch (e) {
      progressWrap.hidden = true;
      const msg = e?.name === 'AbortError' || e?.status === 0 && e?.message === 'Upload cancelled.' ? 'Upload cancelled.' : (e?.message || 'Upload failed.');
      setStatus(`${icon('alert')} ${msg}`, 'error');
      toast(msg, 'error');
      actions.hidden = false;
    } finally {
      busy = false; setBusy(-1); setButtons(false); controller = null; cfg.onEnd();
    }
  }

  drop.addEventListener('click', () => { if (!busy) input.click(); });
  drop.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { const f = input.files?.[0]; if (f) start(f); });
  drop.addEventListener('dragover', (e) => { e.preventDefault(); if (!busy) drop.classList.add('is-drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('is-drag'); if (busy) return; const f = e.dataTransfer?.files?.[0]; if (f) start(f); });
  cancelBtn.addEventListener('click', () => { if (controller) controller.abort(); });
  retryBtn.addEventListener('click', () => { if (currentFile && !busy) start(currentFile); });

  return { start, isBusy: () => busy };
}
