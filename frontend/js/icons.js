const base = (body, cls = '') => `<svg class="icon${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

export const icons = {
  menu: () => base('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: () => base('<path d="M6 6l12 12M18 6 6 18"/>'),
  sunMoon: () => base('<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8"/>'),
  arrowRight: () => base('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
  upload: () => base('<path d="M12 16V4"/><path d="m8 8 4-4 4 4"/><path d="M4 20h16"/>'),
  file: () => base('<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5"/>'),
  image: () => base('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="9.5" r="1.2"/><path d="m21 16-5.2-5.2a1 1 0 0 0-1.4 0L5 20"/>'),
  check: () => base('<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>'),
  alert: () => base('<path d="M12 8v5"/><circle cx="12" cy="16" r=".8" fill="currentColor" stroke="none"/><path d="M10.3 4.5 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3l-7.9-13.5a2 2 0 0 0-3.4 0Z"/>'),
  spinner: () => base('<circle cx="12" cy="12" r="8" stroke-opacity=".25"/><path d="M12 4a8 8 0 0 1 8 8" />', 'icon--spin'),
  trash: () => base('<path d="M5 7h14"/><path d="M9 7V5h6v2"/><path d="M7 7l1 12h8l1-12"/>'),
  edit: () => base('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z"/>'),
  home: () => base('<path d="m3 10.5 9-7 9 7"/><path d="M5 9.5V21h14V9.5"/>'),
  folder: () => base('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'),
  article: () => base('<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5M9 13h6M9 17h6"/>'),
  cert: () => base('<circle cx="12" cy="8" r="4"/><path d="M8 12v9l4-2 4 2v-9"/>'),
  skill: () => base('<path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5L2.6 9.8l6.5-.9Z"/>'),
  mail: () => base('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  user: () => base('<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/>'),
  status: () => base('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>'),
  logout: () => base('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>'),
  external: () => base('<path d="M14 5h5v5"/><path d="M10 14 19 5"/><path d="M19 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4"/>'),
  copy: () => base('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  send: () => base('<path d="m22 2-7 20-4-9-9-4Z"/>')
};

export function icon(name, cls = '') {
  const fn = icons[name];
  if (!fn) return '';
  return cls ? fn().replace('class="icon', `class="icon ${cls}`) : fn();
}
