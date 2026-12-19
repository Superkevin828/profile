-- =====================================================================
-- Superkevin Profile Site: Supabase schema
-- Run in: Supabase Dashboard > SQL Editor > New query > paste > Run
-- Safe to re-run (uses IF NOT EXISTS / ON CONFLICT where possible).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- helper: auto-update updated_at ----------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ---------- TABLES ----------

-- Single-row profile (id is always 1)
create table if not exists profile (
  id int primary key default 1 check (id = 1),
  name text,
  headline text,
  bio text,
  location text,
  email text,
  github_url text,
  linkedin_url text,
  whatsapp text,
  dp_url text,
  banner_url text,
  cv_url text,
  feeling_emoji text,
  feeling_text text,
  updated_at timestamptz default now()
);

-- WhatsApp-style statuses (API shows only those newer than 24h)
create table if not exists statuses (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('text','image','feeling')),
  text text,
  emoji text,
  bg_color text,
  image_url text,
  created_at timestamptz not null default now()
);
create index if not exists statuses_created_at_idx on statuses (created_at desc);

create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  excerpt text,
  content text,
  cover_url text,
  tags text[] not null default '{}',
  published boolean not null default false,
  read_time int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists articles_published_created_idx on articles (published, created_at desc);

create table if not exists certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issuer text,
  issued_on date,
  file_url text,
  file_type text,
  credential_url text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists skills (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text,
  level int check (level between 0 and 100),
  icon text,
  featured boolean not null default false,
  sort_order int not null default 0
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  tech_tags text[] not null default '{}',
  repo_url text,
  live_url text,
  image_url text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text,
  body text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- TRIGGERS ----------
drop trigger if exists profile_updated_at on profile;
create trigger profile_updated_at before update on profile
  for each row execute function set_updated_at();

drop trigger if exists articles_updated_at on articles;
create trigger articles_updated_at before update on articles
  for each row execute function set_updated_at();

-- ---------- ROW LEVEL SECURITY ----------
alter table profile      enable row level security;
alter table statuses     enable row level security;
alter table articles     enable row level security;
alter table certificates enable row level security;
alter table skills       enable row level security;
alter table projects     enable row level security;
alter table messages     enable row level security;

-- Public READ policies only. All writes go through the backend (service role bypasses RLS).
drop policy if exists "public read profile" on profile;
create policy "public read profile" on profile for select using (true);

drop policy if exists "public read active statuses" on statuses;
create policy "public read active statuses" on statuses
  for select using (created_at > now() - interval '24 hours');

drop policy if exists "public read published articles" on articles;
create policy "public read published articles" on articles
  for select using (published = true);

drop policy if exists "public read certificates" on certificates;
create policy "public read certificates" on certificates for select using (true);

drop policy if exists "public read skills" on skills;
create policy "public read skills" on skills for select using (true);

drop policy if exists "public read projects" on projects;
create policy "public read projects" on projects for select using (true);

-- messages: intentionally NO public policies (private inbox, backend only)

-- ---------- STORAGE BUCKET ----------
-- Public bucket "media": folders dp/, banner/, certificates/, covers/, status/, cv/
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media', 'media', true, 10485760,
  array['image/jpeg','image/png','image/webp','image/gif','application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public read media" on storage.objects;
create policy "public read media" on storage.objects
  for select using (bucket_id = 'media');
-- Uploads/deletes happen via the backend service role (no public write policies).

-- ---------- OPTIONAL SEED DATA (edit freely) ----------
insert into profile (id, name, headline, bio, location, email, github_url, feeling_emoji, feeling_text)
values (
  1,
  'Lyavala Kevin (Superkevin)',
  'Full-Stack Developer | Computer Engineering Student',
  'Full-stack developer and computer engineering student at Busitema University. I build web apps, desktop software and low-level systems, from Node.js backends to C and embedded projects.',
  'Jinja, Uganda',
  'lyavalakevin@gmail.com',
  'https://github.com/Superkevin828',
  '🔥',
  'Building something new'
)
on conflict (id) do nothing;

insert into skills (name, category, level, featured, sort_order) values
  ('HTML',            'Frontend',         90, true,  1),
  ('CSS',             'Frontend',         88, true,  2),
  ('JavaScript',      'Frontend',         88, true,  3),
  ('TypeScript',      'Frontend',         75, false, 4),
  ('React',           'Frontend',         75, false, 5),
  ('Node.js',         'Backend',          88, true,  6),
  ('Express',         'Backend',          85, true,  7),
  ('REST APIs',       'Backend',          85, false, 8),
  ('MongoDB',         'Databases',        80, true,  9),
  ('Supabase',        'Databases',        75, true, 10),
  ('C',               'Systems/Embedded', 75, true, 11),
  ('C++',             'Systems/Embedded', 70, false,12),
  ('Embedded Systems','Systems/Embedded', 70, true, 13),
  ('Linux',           'Systems/Embedded', 75, false,14),
  ('Python',          'Desktop',          80, true, 15),
  ('PyQt6',           'Desktop',          75, false,16),
  ('Git/GitHub',      'Tools',            85, true, 17)
on conflict (name) do nothing;

insert into projects (title, description, tech_tags, repo_url, sort_order) values
  ('BUhostels', 'Hostel-finder website for Busitema University students with admin, owner and visitor roles.', array['Supabase','JavaScript'], 'https://github.com/Superkevin828', 1),
  ('CareerAI', 'Full-stack career platform with a web app and an Android build.', array['Node.js','Express','TypeScript','React','Vite','Capacitor','MongoDB'], 'https://github.com/Superkevin828', 2),
  ('DarkShell DE', 'Custom Wayland compositor and desktop environment for Kali Linux.', array['C','wlroots','GTK4'], 'https://github.com/Superkevin828', 3),
  ('SKplayer', 'Windows desktop music player with a C++/Qt6 port in progress.', array['Python','PyQt6','C++','Qt6'], 'https://github.com/Superkevin828', 4),
  ('Jarvis', 'Voice assistant using OpenRouter for the LLM and Fish Audio for the voice.', array['Python','OpenRouter','Fish Audio'], 'https://github.com/Superkevin828', 5)
on conflict do nothing;

-- ---------- ADMIN USER ----------
-- Create it in: Dashboard > Authentication > Users > Add user (email + password),
-- or let backend/scripts/seed.js create it with supabase.auth.admin.createUser.
-- Then: Authentication > Providers/Settings > turn OFF "Allow new users to sign up".
