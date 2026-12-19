import { el, toast, confirmDialog, formatDate } from '/js/utils.js';

export function bindSubmit(form, handler) {
  let dirty = false;
  const mark = () => { dirty = true; form.classList.add('is-dirty'); };
  form.addEventListener('input', mark, { passive: true });
  form.addEventListener('change', mark, { passive: true });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const original = btn?.textContent;
    if (btn) { btn.disabled = true; btn.classList.add('is-loading'); btn.textContent = 'Saving…'; }
    try {
      await handler(form);
      dirty = false;
      form.classList.remove('is-dirty');
      toast('Saved.', 'ok');
    } catch (err) {
      toast(err.message || 'Could not save.', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.classList.remove('is-loading'); btn.textContent = original; }
    }
  });
  window.addEventListener('beforeunload', (e) => {
    if (!dirty || document.body.classList.contains('is-uploading')) return;
    e.preventDefault(); e.returnValue = '';
  });
}

export function actionButton(label, onClick, kind = '') {
  return el('button', { class: `btn btn--sm ${kind}`.trim(), type: 'button', text: label, onclick: onClick });
}

export async function removeRow(msg, fn, opts = {}) {
  const ok = await confirmDialog({ title: opts.title || 'Delete item', message: msg, confirmLabel: opts.confirmLabel || 'Delete', cancelLabel: 'Cancel', danger: true });
  if (ok) await fn();
}

export function textRow(title, subtitle, actions = []) {
  return el('div', { class: 'list-row' },
    el('div', { class: 'list-row__main' }, el('strong', { text: title }), subtitle ? el('div', { class: 'muted list-row__sub', text: subtitle }) : null),
    el('div', { class: 'row-actions' }, ...actions)
  );
}

export function dateLabel(value) { return formatDate(value); }
export function formValue(form, name) { return form.elements[name]?.value?.trim() ?? ''; }
export function formChecked(form, name) { return Boolean(form.elements[name]?.checked); }
export function parseTags(value) { return String(value || '').split(',').map(t => t.trim()).filter(Boolean); }
