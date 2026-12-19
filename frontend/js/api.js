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
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('api:slow'));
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

export const get = (path, opts) => api(path, { ...opts, method: 'GET' });
export const post = (path, body, opts) => api(path, { ...opts, method: 'POST', body, auth: true });
export const put = (path, body, opts) => api(path, { ...opts, method: 'PUT', body, auth: true });
export const del = (path, opts) => api(path, { ...opts, method: 'DELETE', auth: true });
export const postPublic = (path, body) => api(path, { method: 'POST', body });
export const upload = (path, file, field = 'file') => {
  const fd = new FormData();
  fd.append(field, file);
  return api(path, { method: 'POST', body: fd, auth: true });
};
