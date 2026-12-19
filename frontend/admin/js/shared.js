import { el, toast, confirmDialog, formatDate } from '/js/utils.js';

export function bindSubmit(form, handler) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const original = btn?.textContent;
    if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
    try {
      await handler(form);
      toast('Saved.');
    } catch (err) {
      toast(err.message || 'Could not save.', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = original; }
    }
  });
}

export function actionButton(label, onClick, kind = '') {
  return el('button', { class: `btn btn--sm ${kind}`, type: 'button', text: label, onclick: onClick });
}

export function removeRow(msg, fn) {
  if (confirmDialog(msg)) fn();
}

export function textRow(title, subtitle, actions = []) {
  return el('div', { class: 'list-row' },
    el('div', {}, el('strong', { text: title }), subtitle ? el('div', { class: 'muted', style: 'font-size:.82rem', text: subtitle }) : null),
    el('div', { class: 'row-actions' }, ...actions)
  );
}

export function dateLabel(value) { return formatDate(value); }
export function formValue(form, name) { return form.elements[name]?.value?.trim() ?? ''; }
export function formChecked(form, name) { return Boolean(form.elements[name]?.checked); }
export function parseTags(value) { return String(value || '').split(',').map(t => t.trim()).filter(Boolean); }
