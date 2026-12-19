import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

function loadDevVars() {
  const here = dirname(fileURLToPath(import.meta.url));
  const file = resolve(here, '../.dev.vars');
  try {
    const raw = readFileSync(file, 'utf8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      const value = trimmed.slice(idx + 1).trim();
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // .dev.vars missing; rely on process.env
  }
}

loadDevVars();

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;

if (!url || !serviceKey) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
if (!adminEmail) throw new Error('Missing ADMIN_EMAIL');
if (!adminPassword) throw new Error('Missing ADMIN_PASSWORD (set in backend/.dev.vars for seeding only)');

const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const profile = {
  id: 1,
  name: 'Lyavala Kevin',
  headline: 'Full-Stack Developer | Computer Engineering Student',
  bio: 'Full-stack developer and computer engineering student at Busitema University. I build web apps, desktop software and low-level systems, from Node.js backends to C and embedded projects.',
  location: 'Jinja, Uganda',
  email: 'lyavalakevin@gmail.com',
  github_url: 'https://github.com/Superkevin828',
  linkedin_url: '',
  whatsapp: '',
  dp_url: '',
  banner_url: '',
  cv_url: '',
  feeling_emoji: '🚀',
  feeling_text: 'Building something new'
};

const skills = [
  { name: 'HTML', category: 'Frontend', level: 95, icon: 'html', featured: true, sort_order: 1 },
  { name: 'CSS', category: 'Frontend', level: 92, icon: 'css', featured: true, sort_order: 2 },
  { name: 'JavaScript', category: 'Frontend', level: 90, icon: 'javascript', featured: true, sort_order: 3 },
  { name: 'TypeScript', category: 'Frontend', level: 78, icon: 'typescript', featured: false, sort_order: 4 },
  { name: 'React', category: 'Frontend', level: 75, icon: 'react', featured: false, sort_order: 5 },
  { name: 'Node.js', category: 'Backend', level: 88, icon: 'nodejs', featured: true, sort_order: 6 },
  { name: 'REST APIs', category: 'Backend', level: 85, icon: 'api', featured: false, sort_order: 7 },
  { name: 'MongoDB', category: 'Databases', level: 78, icon: 'mongodb', featured: false, sort_order: 8 },
  { name: 'Supabase (PostgreSQL)', category: 'Databases', level: 80, icon: 'supabase', featured: true, sort_order: 9 },
  { name: 'C', category: 'Systems/Embedded', level: 82, icon: 'c', featured: true, sort_order: 10 },
  { name: 'C++', category: 'Systems/Embedded', level: 75, icon: 'cpp', featured: false, sort_order: 11 },
  { name: 'Embedded Systems', category: 'Systems/Embedded', level: 70, icon: 'chip', featured: false, sort_order: 12 },
  { name: 'Linux', category: 'Systems/Embedded', level: 82, icon: 'linux', featured: false, sort_order: 13 },
  { name: 'Python', category: 'Desktop', level: 80, icon: 'python', featured: true, sort_order: 14 },
  { name: 'PyQt6', category: 'Desktop', level: 72, icon: 'qt', featured: false, sort_order: 15 },
  { name: 'Qt6', category: 'Desktop', level: 65, icon: 'qt', featured: false, sort_order: 16 },
  { name: 'Git/GitHub', category: 'Tools', level: 85, icon: 'git', featured: false, sort_order: 17 },
  { name: 'Cloudflare Workers', category: 'Tools', level: 78, icon: 'cloudflare', featured: false, sort_order: 18 },
  { name: 'Capacitor', category: 'Tools', level: 65, icon: 'capacitor', featured: false, sort_order: 19 }
];

const projects = [
  { title: 'BUhostels', description: 'Hostel-finder website for Busitema University students, with admin, owner and visitor roles, built on Supabase.', tech_tags: ['JavaScript', 'Supabase', 'Web'], repo_url: 'https://github.com/Superkevin828', live_url: '', image_url: '', sort_order: 1 },
  { title: 'CareerAI', description: 'Full-stack career platform with a Node/TypeScript backend, React/Vite frontend, Android app via Capacitor, and MongoDB.', tech_tags: ['Node.js', 'TypeScript', 'React', 'MongoDB', 'Capacitor'], repo_url: 'https://github.com/Superkevin828', live_url: '', image_url: '', sort_order: 2 },
  { title: 'DarkShell DE', description: 'Custom Wayland compositor/desktop environment for Kali Linux, written in C with wlroots and GTK4.', tech_tags: ['C', 'wlroots', 'GTK4', 'Wayland', 'Linux'], repo_url: 'https://github.com/Superkevin828', live_url: '', image_url: '', sort_order: 3 },
  { title: 'SKplayer', description: 'Windows desktop music player built in PyQt6, with a C++/Qt6 port in progress.', tech_tags: ['Python', 'PyQt6', 'C++', 'Qt6'], repo_url: 'https://github.com/Superkevin828', live_url: '', image_url: '', sort_order: 4 },
  { title: 'Jarvis', description: 'Voice assistant using OpenRouter for the LLM and Fish Audio for the voice.', tech_tags: ['Python', 'OpenRouter', 'Fish Audio'], repo_url: 'https://github.com/Superkevin828', live_url: '', image_url: '', sort_order: 5 },
  { title: '3D printer from scratch', description: 'Long-term build spanning software, firmware, electronics and mechanics.', tech_tags: ['Embedded', 'Firmware', 'Electronics', '3D Printing'], repo_url: 'https://github.com/Superkevin828', live_url: '', image_url: '', sort_order: 6 }
];

const now = () => new Date().toISOString();
const withIds = (items) => items.map(item => ({ id: randomUUID(), created_at: now(), ...item }));

async function ensureAdmin() {
  const { data: list, error: listErr } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listErr) throw listErr;
  const existing = (list.users || []).find(u => (u.email || '').toLowerCase() === adminEmail);
  if (existing) {
    console.log(`Admin user already exists: ${adminEmail}`);
    return;
  }
  const { error } = await supabase.auth.admin.createUser({ email: adminEmail, password: adminPassword, email_confirm: true });
  if (error) throw error;
  console.log(`Admin user created: ${adminEmail}`);
}

async function ensureProfile() {
  const { data: existing, error } = await supabase.from('profile').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;

  const existingSkills = Array.isArray(existing?.skills) ? existing.skills : [];
  const existingProjects = Array.isArray(existing?.projects) ? existing.projects : [];
  const existingArticles = Array.isArray(existing?.articles) ? existing.articles : [];
  const existingCertificates = Array.isArray(existing?.certificates) ? existing.certificates : [];
  const existingStatuses = Array.isArray(existing?.statuses) ? existing.statuses : [];

  const skillsByName = new Set(existingSkills.map(s => String(s.name || '').toLowerCase()));
  const projectsByTitle = new Set(existingProjects.map(p => String(p.title || '').toLowerCase()));

  const mergedSkills = [...existingSkills, ...withIds(skills.filter(s => !skillsByName.has(String(s.name).toLowerCase())))];
  const mergedProjects = [...existingProjects, ...withIds(projects.filter(p => !projectsByTitle.has(String(p.title).toLowerCase())))];

  const row = {
    id: 1,
    ...(existing || {}),
    ...profile,
    dp_url: existing?.dp_url || profile.dp_url,
    banner_url: existing?.banner_url || profile.banner_url,
    cv_url: existing?.cv_url || profile.cv_url,
    skills: mergedSkills,
    projects: mergedProjects,
    articles: existingArticles,
    certificates: existingCertificates,
    statuses: existingStatuses,
    updated_at: now()
  };

  const { error: upsertErr } = await supabase.from('profile').upsert(row, { onConflict: 'id' });
  if (upsertErr) throw upsertErr;
  console.log('Profile seeded into standalone public.profile row 1.');
}

async function main() {
  await ensureAdmin();
  await ensureProfile();
  console.log('Seed complete.');
}

main().catch(err => { console.error(err); process.exit(1); });
