import { createClient } from '@supabase/supabase-js';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob: https://*.supabase.co; font-src 'self' https://fonts.gstatic.com; style-src 'self' https://fonts.googleapis.com 'unsafe-inline'; script-src 'self'; connect-src 'self' https://*.supabase.co; frame-src https://*.supabase.co; worker-src 'self'"
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function now() { return new Date().toISOString(); }

function withSecurity(response, extra = {}) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries({ ...SECURITY_HEADERS, ...extra })) headers.set(k, v);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function getCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}


function assertCsrf(request) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    if (request.headers.get('X-Requested-With') !== 'fetch') throw new HttpError(403, 'Forbidden');
  }
}

async function readJson(request, maxBytes = 200_000) {
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, 'Request body too large');
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'Invalid JSON body'); }
}

function slugify(text = '') {
  return String(text).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100) || `article-${Date.now()}`;
}

function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (Object.prototype.hasOwnProperty.call(obj, k)) out[k] = obj[k];
  return out;
}

function nullEmpty(obj, keys) {
  for (const k of keys) if (obj[k] === '') obj[k] = null;
  return obj;
}

function asArray(v) { return Array.isArray(v) ? v : []; }
function sortByName(list) { return [...list].sort((a,b)=> (a.sort_order ?? 0)-(b.sort_order ?? 0) || String(a.name||'').localeCompare(String(b.name||''))); }
function sortByCreatedDesc(list) { return [...list].sort((a,b)=> String(b.created_at||'').localeCompare(String(a.created_at||''))); }
function sortCertificates(list) { return [...list].sort((a,b)=> (a.sort_order ?? 0)-(b.sort_order ?? 0) || String(b.issued_on||'').localeCompare(String(a.issued_on||''))); }

function getSupabase(env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(500, 'Server is not configured');
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function rateLimit(env, key, limit = 20, period = 60) {
  // Workers Rate Limiting binding (preferred). Binding name: RATE_LIMITER.
  // Configure in Cloudflare dashboard/WAF (see README). When bound, it enforces per-key limits.
  try {
    if (env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === 'function') {
      const { success } = await env.RATE_LIMITER.limit({ key });
      if (!success) throw new HttpError(429, 'Too many requests. Please try again later.');
      return;
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
  }
  // Fallback: no in-memory counters (unsafe across isolates). Production must bind RATE_LIMITER or add a WAF rule.
  void limit; void period;
}

async function getProfileRow(sb) {
  const { data, error } = await sb.from('profile').select('*').eq('id', 1).maybeSingle();
  if (error) throw new HttpError(500, 'Failed to load profile');
  return data || { id: 1, skills: [], projects: [], articles: [], certificates: [], statuses: [] };
}

async function saveProfileRow(sb, patch) {
  const payload = { ...patch, updated_at: now() };
  const { data, error } = await sb.from('profile').update(payload).eq('id', 1).select('*').maybeSingle();
  if (error) throw new HttpError(500, 'Failed to save profile');
  if (data) return data;
  const { data: created, error: cErr } = await sb.from('profile').insert({ id: 1, ...payload }).select('*').single();
  if (cErr) throw new HttpError(500, 'Failed to save profile');
  return created;
}

async function getList(sb, column) {
  const row = await getProfileRow(sb);
  return asArray(row[column]);
}
async function saveList(sb, column, list) {
  return saveProfileRow(sb, { [column]: list });
}

function makeItem(body, defaults = {}) {
  return { id: crypto.randomUUID(), created_at: now(), ...defaults, ...body };
}

const COOKIE_FLAGS = 'Path=/; HttpOnly; Secure; SameSite=Lax';
// Cookies that requireAdmin wants to (re)issue after silently refreshing an expired session.
const pendingCookies = new WeakMap();

function sessionCookies(session) {
  const list = [`sb_token=${encodeURIComponent(session.access_token)}; ${COOKIE_FLAGS}; Max-Age=604800`];
  if (session.refresh_token) list.push(`sb_refresh=${encodeURIComponent(session.refresh_token)}; ${COOKIE_FLAGS}; Max-Age=2592000`);
  return list;
}

function withCookies(response, cookies = []) {
  if (!cookies.length) return response;
  const headers = new Headers(response.headers);
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function requireAdmin(request, env, sb) {
  assertCsrf(request);
  let user = null;
  const token = getCookie(request, 'sb_token');
  if (token) {
    const { data, error } = await sb.auth.getUser(token);
    if (!error && data?.user?.email) user = data.user;
  }
  // Supabase access tokens last ~1h. Renew silently from the refresh cookie.
  // Use a separate client: refreshSession() stores the user session on the client,
  // which would downgrade `sb` from service-role to an RLS-restricted user.
  if (!user) {
    const refresh = getCookie(request, 'sb_refresh');
    if (refresh) {
      const { data, error } = await getSupabase(env).auth.refreshSession({ refresh_token: refresh });
      if (!error && data?.session?.access_token && data?.user?.email) {
        user = data.user;
        pendingCookies.set(request, sessionCookies(data.session));
      }
    }
  }
  if (!user) throw new HttpError(401, 'Not authenticated');
  const email = String(user.email).toLowerCase();
  if (email !== String(env.ADMIN_EMAIL || '').toLowerCase()) throw new HttpError(403, 'Forbidden');
  return { id: user.id, email };
}

async function handleLogin(request, env, sb) {
  await rateLimit(env, `login:${request.headers.get('CF-Connecting-IP') || 'local'}`, 10, 60);
  const body = await readJson(request);
  const email = String(body.email || '').toLowerCase().trim();
  const password = String(body.password || '');
  if (!email || email !== String(env.ADMIN_EMAIL || '').toLowerCase() || !password) throw new HttpError(401, 'Invalid credentials');
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data?.session?.access_token) throw new HttpError(401, 'Invalid credentials');
  return withCookies(json({ ok: true, user: { email } }), sessionCookies(data.session));
}

function handleLogout() {
  return withCookies(json({ ok: true }), [
    `sb_token=; ${COOKIE_FLAGS}; Max-Age=0`,
    `sb_refresh=; ${COOKIE_FLAGS}; Max-Age=0`
  ]);
}

function enforceSize(file, kind) {
  const max = kind === 'pdf' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
  if (typeof file.size === 'number' && file.size > max) {
    throw new HttpError(413, kind === 'pdf' ? 'PDF must be 10 MB or smaller' : 'Image must be 5 MB or smaller');
  }
}

// kind: 'image' | 'pdf' | 'media' (image or PDF, detected from the file's MIME type)
async function uploadToStorage(request, env, sb, folder, kind) {
  await requireAdmin(request, env, sb);
  const form = await request.formData();
  const file = form.get('file');
  if (!file || typeof file.arrayBuffer !== 'function') throw new HttpError(400, 'file is required');
  const type = file.type || 'application/octet-stream';
  let actual = kind;
  if (kind === 'media') {
    if (type === 'application/pdf') actual = 'pdf';
    else if (type.startsWith('image/')) actual = 'image';
    else throw new HttpError(400, 'File must be an image or a PDF');
  }
  if (actual === 'image' && !type.startsWith('image/')) throw new HttpError(400, 'File must be an image');
  if (actual === 'pdf' && type !== 'application/pdf') throw new HttpError(400, 'File must be a PDF');
  enforceSize(file, actual);
  const bytes = new Uint8Array(await file.arrayBuffer());
  enforceSize({ size: bytes.byteLength }, actual);
  const safeName = String(file.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const path = `${folder}/${crypto.randomUUID()}-${safeName}`;
  const { error } = await sb.storage.from('media').upload(path, bytes, { contentType: type, upsert: true });
  if (error) throw new HttpError(502, `Upload failed: ${error.message || 'storage error'}`);
  const { data } = sb.storage.from('media').getPublicUrl(path);
  return { url: data.publicUrl, type: actual === 'pdf' ? 'pdf' : 'image' };
}

async function handleProfile(request, env, sb) {
  if (request.method === 'GET') return json(await getProfileRow(sb));
  if (!['PUT','PATCH','POST'].includes(request.method)) throw new HttpError(405, 'Method not allowed');
  await requireAdmin(request, env, sb);
  const body = await readJson(request);
  const allowed = ['name','headline','bio','location','email','github_url','linkedin_url','whatsapp','dp_url','banner_url','cv_url','feeling_emoji','feeling_text'];
  const patch = nullEmpty(pick(body, allowed), ['email','github_url','linkedin_url','dp_url','banner_url','cv_url']);
  return json(await saveProfileRow(sb, patch));
}

async function handleProfileUpload(request, env, sb, field) {
  const kind = field === 'cv' ? 'pdf' : 'image';
  const up = await uploadToStorage(request, env, sb, field, kind);
  const profile = await saveProfileRow(sb, { [`${field}_url`]: up.url });
  return json({ url: up.url, profile });
}

async function handleSkills(request, env, sb, tail) {
  if (request.method === 'GET') {
    const list = sortByName(await getList(sb, 'skills'));
    if (tail[0] === 'featured') return json(list.filter(s => s.featured).slice(0, 12));
    return json(list);
  }
  await requireAdmin(request, env, sb);
  const fields = ['name','category','level','icon','featured','sort_order'];
  const list = await getList(sb, 'skills');
  if (request.method === 'POST') {
    const body = pick(await readJson(request), fields);
    if (!body.name) throw new HttpError(400, 'name is required');
    const item = makeItem(body, { sort_order: 0, featured: false });
    await saveList(sb, 'skills', [...list, item]);
    return json(item, 201);
  }
  const idx = list.findIndex(x => String(x.id) === String(tail[0]));
  if (idx === -1) throw new HttpError(404, 'Skill not found');
  if (request.method === 'PUT') {
    const body = pick(await readJson(request), fields);
    const item = { ...list[idx], ...body, id: list[idx].id, created_at: list[idx].created_at };
    const next = [...list]; next[idx] = item;
    await saveList(sb, 'skills', next);
    return json(item);
  }
  if (request.method === 'DELETE') {
    await saveList(sb, 'skills', list.filter((_, i) => i !== idx));
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

async function handleProjects(request, env, sb, tail) {
  if (request.method === 'GET') return json(sortByCreatedDesc(await getList(sb, 'projects')));
  if (request.method === 'POST' && tail[0] === 'upload') {
    const up = await uploadToStorage(request, env, sb, 'projects', 'image');
    return json({ url: up.url }, 201);
  }
  await requireAdmin(request, env, sb);
  const fields = ['title','description','tech_tags','repo_url','live_url','image_url','sort_order'];
  const list = await getList(sb, 'projects');
  if (request.method === 'POST') {
    const body = nullEmpty(pick(await readJson(request), fields), ['repo_url','live_url','image_url','description']);
    if (!body.title) throw new HttpError(400, 'title is required');
    const item = makeItem(body, { sort_order: 0, tech_tags: [] });
    await saveList(sb, 'projects', [...list, item]);
    return json(item, 201);
  }
  const idx = list.findIndex(x => String(x.id) === String(tail[0]));
  if (idx === -1) throw new HttpError(404, 'Project not found');
  if (request.method === 'PUT') {
    const body = nullEmpty(pick(await readJson(request), fields), ['repo_url','live_url','image_url','description']);
    const item = { ...list[idx], ...body, id: list[idx].id, created_at: list[idx].created_at };
    const next = [...list]; next[idx] = item;
    await saveList(sb, 'projects', next);
    return json(item);
  }
  if (request.method === 'DELETE') {
    await saveList(sb, 'projects', list.filter((_, i) => i !== idx));
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

async function handleCertificates(request, env, sb, tail) {
  if (request.method === 'GET') return json(sortCertificates(await getList(sb, 'certificates')));
  if (request.method === 'POST' && tail[0] === 'upload') {
    const up = await uploadToStorage(request, env, sb, 'certificates', 'media');
    return json({ url: up.url, type: up.type }, 201);
  }
  await requireAdmin(request, env, sb);
  const fields = ['title','issuer','issued_on','file_url','file_type','credential_url','sort_order'];
  const list = await getList(sb, 'certificates');
  if (request.method === 'POST' && tail[0] === 'reorder') {
    const body = await readJson(request);
    const order = new Map((Array.isArray(body.items) ? body.items : []).filter(i => i && i.id).map(i => [String(i.id), i.sort_order]));
    const next = list.map(item => order.has(String(item.id)) ? { ...item, sort_order: order.get(String(item.id)) } : item);
    await saveList(sb, 'certificates', next);
    return json({ ok: true });
  }
  if (request.method === 'POST') {
    const body = nullEmpty(pick(await readJson(request), fields), ['issued_on','file_url','credential_url']);
    if (!body.title) throw new HttpError(400, 'title is required');
    const item = makeItem(body, { sort_order: 0, file_type: 'image' });
    await saveList(sb, 'certificates', [...list, item]);
    return json(item, 201);
  }
  const idx = list.findIndex(x => String(x.id) === String(tail[0]));
  if (idx === -1) throw new HttpError(404, 'Certificate not found');
  if (request.method === 'PUT') {
    const body = nullEmpty(pick(await readJson(request), fields), ['issued_on','file_url','credential_url']);
    const item = { ...list[idx], ...body, id: list[idx].id, created_at: list[idx].created_at };
    const next = [...list]; next[idx] = item;
    await saveList(sb, 'certificates', next);
    return json(item);
  }
  if (request.method === 'DELETE') {
    await saveList(sb, 'certificates', list.filter((_, i) => i !== idx));
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

function articlePayload(body, existing = null) {
  const payload = { ...body };
  if (!payload.slug) payload.slug = slugify(payload.title || '');
  if (payload.cover_url === '') payload.cover_url = null;
  if (payload.excerpt === '') payload.excerpt = null;
  if (payload.content === '') payload.content = null;
  if (!payload.read_time) {
    const words = String(payload.content || existing?.content || '').trim().split(/\s+/).filter(Boolean).length;
    payload.read_time = Math.max(1, Math.round(words / 220));
  }
  payload.updated_at = now();
  return payload;
}

async function handleArticles(request, env, sb, tail, url) {
  if (request.method === 'GET' && tail[0] === 'by-slug') {
    const slug = String(url.searchParams.get('slug') || '').slice(0, 120);
    const article = (await getList(sb, 'articles')).find(item => item.slug === slug && item.published);
    if (!article) throw new HttpError(404, 'Article not found');
    return json(article);
  }
  if (request.method === 'GET') {
    const list = await getList(sb, 'articles');
    if (url.searchParams.get('all') === 'true') {
      await requireAdmin(request, env, sb);
      return json(sortByCreatedDesc(list));
    }
    return json(sortByCreatedDesc(list.filter(item => item.published)));
  }
  if (request.method === 'POST' && tail[0] === 'upload') {
    const up = await uploadToStorage(request, env, sb, 'covers', 'image');
    return json({ url: up.url }, 201);
  }
  await requireAdmin(request, env, sb);
  const fields = ['title','slug','excerpt','content','cover_url','tags','published','read_time'];
  const list = await getList(sb, 'articles');
  if (request.method === 'POST') {
    const body = pick(await readJson(request, 500_000), fields);
    if (!body.title) throw new HttpError(400, 'title is required');
    const item = makeItem(articlePayload(body), { tags: [], published: false, read_time: 1 });
    await saveList(sb, 'articles', [...list, item]);
    return json(item, 201);
  }
  const idx = list.findIndex(x => String(x.id) === String(tail[0]));
  if (idx === -1) throw new HttpError(404, 'Article not found');
  if (request.method === 'PUT') {
    const existing = list[idx];
    const body = pick(await readJson(request, 500_000), fields);
    const item = { ...existing, ...articlePayload(body, existing), id: existing.id, created_at: existing.created_at };
    const next = [...list]; next[idx] = item;
    await saveList(sb, 'articles', next);
    return json(item);
  }
  if (request.method === 'DELETE') {
    await saveList(sb, 'articles', list.filter((_, i) => i !== idx));
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

async function handleStatuses(request, env, sb, tail) {
  if (request.method === 'GET' && tail[0] === 'all') {
    await requireAdmin(request, env, sb);
    return json(sortByCreatedDesc(await getList(sb, 'statuses')));
  }
  if (request.method === 'GET') {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const list = (await getList(sb, 'statuses')).filter(item => String(item.created_at || '') > cutoff);
    return json(list.sort((a,b)=> String(a.created_at||'').localeCompare(String(b.created_at||''))));
  }
  if (request.method === 'POST' && tail[0] === 'upload') {
    const up = await uploadToStorage(request, env, sb, 'status', 'image');
    return json({ url: up.url });
  }
  if (request.method === 'POST' && tail[0] === 'cleanup') {
    await requireAdmin(request, env, sb);
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const list = await getList(sb, 'statuses');
    await saveList(sb, 'statuses', list.filter(item => String(item.created_at || '') >= cutoff));
    return json({ ok: true });
  }
  await requireAdmin(request, env, sb);
  const fields = ['type','text','emoji','bg_color','image_url'];
  const list = await getList(sb, 'statuses');
  if (request.method === 'POST') {
    const body = pick(await readJson(request), fields);
    if (!body.type) throw new HttpError(400, 'type is required');
    if (body.image_url === '') body.image_url = null;
    const item = makeItem(body);
    await saveList(sb, 'statuses', [...list, item]);
    return json(item, 201);
  }
  const idx = list.findIndex(x => String(x.id) === String(tail[0]));
  if (idx === -1) throw new HttpError(404, 'Status not found');
  if (request.method === 'DELETE') {
    await saveList(sb, 'statuses', list.filter((_, i) => i !== idx));
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

async function handleMessages(request, env, sb, tail) {
  if (request.method === 'POST') {
    await rateLimit(env, `contact:${request.headers.get('CF-Connecting-IP') || 'local'}`, 10, 60);
    const body = pick(await readJson(request), ['name','email','body']);
    const name = String(body.name || '').trim().slice(0, 120);
    const email = String(body.email || '').trim().slice(0, 200);
    const message = String(body.body || '').trim().slice(0, 5000);
    if (!name || !email || !message) throw new HttpError(400, 'name, email and body are required');
    const { data, error } = await sb.from('messages').insert({ name, email, body: message, read: false }).select('*').single();
    if (error) throw new HttpError(500, error.message?.includes('relation') ? 'Messages table is missing. Run backend/supabase/profile-only.sql in Supabase.' : 'Failed to send message');
    return json(data, 201);
  }
  await requireAdmin(request, env, sb);
  if (request.method === 'GET') {
    const { data, error } = await sb.from('messages').select('*').order('created_at', { ascending: false });
    if (error) {
      if (error.message?.includes('relation') || error.code === '42P01') return json([]);
      throw new HttpError(500, `Failed to load messages: ${error.message || 'unknown error'}`);
    }
    return json(data || []);
  }
  const id = tail[0];
  if (request.method === 'PUT' || request.method === 'PATCH') {
    const body = await readJson(request);
    const { data, error } = await sb.from('messages').update({ read: body.read !== false }).eq('id', id).select('*').single();
    if (error) throw new HttpError(500, `Failed to update message: ${error.message || 'unknown error'}`);
    return json(data);
  }
  if (request.method === 'DELETE') {
    const { error } = await sb.from('messages').delete().eq('id', id);
    if (error) throw new HttpError(500, `Failed to delete message: ${error.message || 'unknown error'}`);
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

async function routeApi(request, env, url) {
  const path = url.pathname.replace(/^\/api\/?/, '/');
  const method = request.method;

  // Health must work even when Supabase is not configured, so it can diagnose that.
  if (path === '/health' && method === 'GET') {
    return json({ ok: true, configured: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY), adminEmail: Boolean(env.ADMIN_EMAIL), time: now() });
  }

  const sb = getSupabase(env);

  if (path === '/auth/login' && method === 'POST') return handleLogin(request, env, sb);
  if (path === '/auth/logout' && method === 'POST') { assertCsrf(request); return handleLogout(); }
  if (path === '/auth/me' && method === 'GET') return json({ ok: true, user: await requireAdmin(request, env, sb) });

  const parts = path.split('/').filter(Boolean);
  const section = parts[0];
  const tail = parts.slice(1);

  if (section === 'profile' && tail[0] === 'upload' && method === 'POST') return handleProfileUpload(request, env, sb, tail[1]);
  if (section === 'profile') return handleProfile(request, env, sb);
  if (section === 'skills') return handleSkills(request, env, sb, tail);
  if (section === 'projects') return handleProjects(request, env, sb, tail);
  if (section === 'certificates') return handleCertificates(request, env, sb, tail);
  if (section === 'articles') return handleArticles(request, env, sb, tail, url);
  if (section === 'statuses') return handleStatuses(request, env, sb, tail);
  if (section === 'messages') return handleMessages(request, env, sb, tail);

  throw new HttpError(404, 'Not found');
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function absoluteUrl(env, request, pathOrUrl) {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = (env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
  return base + (pathOrUrl.startsWith('/') ? pathOrUrl : '/' + pathOrUrl);
}

class MetaRewriter {
  constructor(data) { this.data = data; this.seen = new Set(); }
  element(el) {
    const prop = el.getAttribute('property') || el.getAttribute('name');
    const key = prop && this.data.meta[prop];
    if (key !== undefined) { el.setAttribute('content', key); this.seen.add(prop); }
    if (el.tagName === 'link' && el.getAttribute('rel') === 'canonical' && this.data.canonical) {
      el.setAttribute('href', this.data.canonical); this.seen.add('canonical');
    }
    if (el.tagName === 'title' && this.data.title) { this.seen.add('title'); }
  }
}

class HeadInjector {
  constructor(data, seenRef) { this.data = data; this.seenRef = seenRef; }
  element(el) {
    // handled via onEndTag
  }
}

// Build a clean request for the assets binding. Never forward the browser's conditional
// headers (If-None-Match / If-Modified-Since): assets would answer 304 with an empty body and
// we would wrap that into a blank 200 page.
function assetRequest(request, path) {
  return new Request(new URL(path, request.url).toString(), { method: 'GET', headers: { Accept: 'text/html' } });
}

async function renderHomePage(request, env) {
  const url = new URL(request.url);
  const assetResp = await env.ASSETS.fetch(assetRequest(request, '/'));
  let profile = null;
  try {
    const sb = getSupabase(env);
    profile = await getProfileRow(sb);
  } catch {
    return new Response(assetResp.body, { status: 200, headers: assetResp.headers });
  }

  const name = (profile.name || 'Lyavala Kevin').trim() || 'Lyavala Kevin';
  const headline = (profile.headline || 'Full-Stack Developer | Computer Engineering Student').trim();
  const title = `${name} — ${headline}`;
  const description = (profile.bio || 'Portfolio of Lyavala Kevin (Superkevin), full-stack developer and computer engineering student.').trim().slice(0, 200);
  const pageUrl = absoluteUrl(env, request, '/');
  const image = absoluteUrl(env, request, profile.banner_url || profile.dp_url || '/assets/og-image.png');
  const data = {
    'description': description,
    'og:type': 'website',
    'og:title': title,
    'og:description': description,
    'og:url': pageUrl,
    'og:image': image,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image
  };

  const seen = new Set();
  const rewriter = new HTMLRewriter()
    .on('title', { element(el) { seen.add('title'); el.setInnerContent(title); } })
    .on('meta', { element(el) {
      const key = el.getAttribute('property') || el.getAttribute('name');
      if (key && Object.prototype.hasOwnProperty.call(data, key)) { el.setAttribute('content', data[key]); seen.add(key); }
    }})
    .on('link[rel="canonical"]', { element(el) { el.setAttribute('href', pageUrl); seen.add('canonical'); } })
    .on('head', { element(el) {
      const missing = [];
      if (!seen.has('canonical')) missing.push(`<link rel="canonical" href="${escapeHtml(pageUrl)}" />`);
      for (const [k, v] of Object.entries(data)) {
        if (seen.has(k)) continue;
        const attr = k.startsWith('og:') ? 'property' : 'name';
        missing.push(`<meta ${attr}="${escapeHtml(k)}" content="${escapeHtml(v)}" />`);
      }
      if (missing.length) el.append(missing.join('\n'), { html: true });
    }});

  const headers = new Headers(assetResp.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.delete('ETag');
  return rewriter.transform(new Response(assetResp.body, { status: 200, headers }));
}

async function renderArticlePage(request, env) {
  const url = new URL(request.url);
  const slug = String(url.searchParams.get('slug') || '').slice(0, 120);
  const assetResp = await env.ASSETS.fetch(assetRequest(request, '/article.html'));
  if (!slug) return new Response(assetResp.body, { status: 200, headers: assetResp.headers });

  let article = null;
  try {
    const sb = getSupabase(env);
    article = (await getList(sb, 'articles')).find(item => item.slug === slug && item.published) || null;
  } catch {
    return new Response(assetResp.body, { status: 200, headers: assetResp.headers });
  }
  if (!article) return new Response(assetResp.body, { status: 200, headers: assetResp.headers });

  const title = `${article.title} — Lyavala Kevin`;
  const description = (article.excerpt || '').trim().slice(0, 200) || 'Article by Lyavala Kevin (Superkevin).';
  const pageUrl = absoluteUrl(env, request, `/article?slug=${encodeURIComponent(slug)}`);
  const image = absoluteUrl(env, request, article.cover_url || '/assets/og-image.png');
  const data = {
    title,
    canonical: pageUrl,
    meta: {
      'description': description,
      'og:type': 'article',
      'og:title': title,
      'og:description': description,
      'og:url': pageUrl,
      'og:image': image,
      'twitter:card': 'summary_large_image',
      'twitter:title': title,
      'twitter:description': description,
      'twitter:image': image
    }
  };

  const seen = new Set();
  const rewriter = new HTMLRewriter()
    .on('title', {
      element(el) { seen.add('title'); el.setInnerContent(title); }
    })
    .on('meta', {
      element(el) {
        const key = el.getAttribute('property') || el.getAttribute('name');
        if (key && Object.prototype.hasOwnProperty.call(data.meta, key)) {
          el.setAttribute('content', data.meta[key]);
          seen.add(key);
        }
      }
    })
    .on('link[rel="canonical"]', {
      element(el) { el.setAttribute('href', pageUrl); seen.add('canonical'); }
    })
    .on('head', {
      element(el) {
        // append missing tags
        const missing = [];
        if (!seen.has('canonical')) missing.push(`<link rel="canonical" href="${escapeHtml(pageUrl)}" />`);
        for (const [k, v] of Object.entries(data.meta)) {
          if (seen.has(k)) continue;
          const attr = k.startsWith('og:') ? 'property' : 'name';
          missing.push(`<meta ${attr}="${escapeHtml(k)}" content="${escapeHtml(v)}" />`);
        }
        if (missing.length) el.append(missing.join('\n'), { html: true });
      }
    });

  const headers = new Headers(assetResp.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.delete('ETag');
  return rewriter.transform(new Response(assetResp.body, { status: 200, headers }));
}

async function renderSitemap(request, env) {
  const base = (env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
  const staticUrls = ['/', '/articles', '/skills', '/projects', '/certificates'];
  let articleUrls = [];
  try {
    const sb = getSupabase(env);
    const articles = (await getList(sb, 'articles')).filter(a => a.published && a.slug);
    articleUrls = articles.map(a => `${base}/article?slug=${encodeURIComponent(a.slug)}`);
  } catch {
    // static-only fallback
  }
  const urls = [...staticUrls.map(p => base + p), ...articleUrls];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${escapeHtml(u)}</loc></url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

function assetHeaders(request, pathname) {
  const h = {};
  if (pathname.startsWith('/admin/') || pathname === '/admin') {
    h['Cache-Control'] = 'no-store';
    h['X-Robots-Tag'] = 'noindex, nofollow';
  }
  return h;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    try {
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        if (request.method === 'OPTIONS') {
          return new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, 'Cache-Control': 'no-store' } });
        }
        const response = withCookies(await routeApi(request, env, url), pendingCookies.get(request));
        const headers = new Headers(response.headers);
        for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
        headers.set('Cache-Control', 'no-store');
        return new Response(response.body, { status: response.status, headers });
      }

      if (pathname === '/admin' || pathname === '/admin/') {
        return Response.redirect(new URL('/admin/login', url), 302);
      }

      if (pathname === '/sitemap.xml' && request.method === 'GET') {
        return withSecurity(await renderSitemap(request, env));
      }

      if (pathname === '/article' && request.method === 'GET') {
        return withSecurity(await renderArticlePage(request, env), assetHeaders(request, pathname));
      }

      if ((pathname === '/' || pathname === '/index.html') && request.method === 'GET') {
        return withSecurity(await renderHomePage(request, env), assetHeaders(request, pathname));
      }

      if (!env.ASSETS) return new Response('Not found', { status: 404 });

      const assetResp = await env.ASSETS.fetch(request);
      return withSecurity(assetResp, assetHeaders(request, pathname));
    } catch (err) {
      if (!(pathname === '/api' || pathname.startsWith('/api/'))) {
        return withSecurity(new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
      }
      const status = err instanceof HttpError ? err.status : 500;
      const message = err instanceof HttpError ? err.message : 'Internal server error';
      if (!(err instanceof HttpError)) console.error(err);
      return withCookies(withSecurity(json({ error: message }, status)), pendingCookies.get(request));
    }
  }
};