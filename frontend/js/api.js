export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function api(path, options = {}) {
  const { body, method = 'GET', headers = {}, auth = false, ...rest } = options;
  const isForm = body instanceof FormData;
  const slowTimer = setTimeout(() => {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('api:slow', { detail: { path } }));
  }, 3000);

  try {
    const res = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(auth ? { 'X-Requested-With': 'fetch' } : {}),
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...headers
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      ...rest
    });

    let data = null;
    const text = await res.text();
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }

    if (!res.ok) {
      const message = (data && data.error) || `Request failed (${res.status})`;
      throw new ApiError(message, res.status, data?.details);
    }
    return data;
  } finally {
    clearTimeout(slowTimer);
  }
}

export function uploadWithProgress(path, file, { field = 'file', onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append(field, file);
    let lastLoaded = 0;
    let lastTime = performance.now();

    const cleanup = () => {
      if (signal) signal.removeEventListener('abort', onAbort);
    };
    const onAbort = () => { try { xhr.abort(); } catch {} };
    if (signal) {
      if (signal.aborted) return reject(new ApiError('Upload cancelled.', 0, null));
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.open('POST', `/api${path}`);
    xhr.withCredentials = true;
    xhr.timeout = 120000;
    xhr.setRequestHeader('X-Requested-With', 'fetch');

    xhr.upload.onprogress = (e) => {
      if (!onProgress) return;
      const now = performance.now();
      const dt = Math.max(0.001, (now - lastTime) / 1000);
      const dBytes = e.loaded - lastLoaded;
      const speedBps = dBytes / dt;
      lastLoaded = e.loaded;
      lastTime = now;
      const total = e.lengthComputable ? e.total : (file?.size || 0);
      const percent = total ? Math.min(100, Math.round((e.loaded / total) * 100)) : 0;
      const etaSec = speedBps > 0 && total ? Math.max(0, Math.round((total - e.loaded) / speedBps)) : null;
      onProgress({ loaded: e.loaded, total, percent, speedBps, etaSec });
    };

    xhr.onload = () => {
      cleanup();
      let data = null;
      const text = xhr.responseText || '';
      if (text) { try { data = JSON.parse(text); } catch { data = text; } }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
      const message = (data && data.error) || `Request failed (${xhr.status})`;
      reject(new ApiError(message, xhr.status, data?.details));
    };
    xhr.onerror = () => { cleanup(); reject(new ApiError('Network error during upload.', 0, null)); };
    xhr.ontimeout = () => { cleanup(); reject(new ApiError('Upload timed out. Please try again.', 0, null)); };
    xhr.onabort = () => { cleanup(); reject(new ApiError('Upload cancelled.', 0, null)); };
    xhr.send(form);
  });
}

export const get = (path, opts) => api(path, { ...opts, method: 'GET' });
export const post = (path, body, opts) => api(path, { ...opts, method: 'POST', body, auth: true });
export const put = (path, body, opts) => api(path, { ...opts, method: 'PUT', body, auth: true });
export const del = (path, opts) => api(path, { ...opts, method: 'DELETE', auth: true });
export const postPublic = (path, body) => api(path, { method: 'POST', body });
export const upload = (path, file, field = 'file') => uploadWithProgress(path, file, { field });
