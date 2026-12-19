import { api, ApiError } from '/js/api.js';

export async function login(email, password) {
  return api('/auth/login', { method: 'POST', body: { email, password }, auth: true });
}

export async function checkSession() {
  try {
    await api('/auth/me');
    return true;
  } catch (err) {
    if (err instanceof ApiError && [401, 403].includes(err.status)) return false;
    throw err;
  }
}

export async function logout() {
  await api('/auth/logout', { method: 'POST', auth: true });
}

export async function requireAuth() {
  const ok = await checkSession().catch(() => false);
  if (!ok) {
    location.replace('/admin/login');
    return false;
  }
  return true;
}
