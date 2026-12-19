-- Run this in the Supabase SQL editor for a fresh project.

create extension if not exists pgcrypto;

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

create table if not exists statuses (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('text','image','feeling')),
  text text,
  emoji text,
  bg_color text,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  excerpt text,
  content text,
  cover_url text,
  tags text[] default '{}',
  published boolean not null default false,
  read_time int,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issuer text,
  issued_on date,
  file_url text,
  file_type text,
  credential_url text,
  sort_order int default 0,
  created_at timestamptz default now()
);

create table if not exists skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  level int check (level between 0 and 100),
  icon text,
  featured boolean default false,
  sort_order int default 0
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  tech_tags text[] default '{}',
  repo_url text,
  live_url text,
  image_url text,
  sort_order int default 0,
  created_at timestamptz default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text,
  body text,
  read boolean default false,
  created_at timestamptz default now()
);

-- RLS
alter table profile enable row level security;
alter table statuses enable row level security;
alter table articles enable row level security;
alter table certificates enable row level security;
alter table skills enable row level security;
alter table projects enable row level security;
alter table messages enable row level security;

-- Public read policies
drop policy if exists "public read profile" on profile;
create policy "public read profile" on profile for select using (true);

drop policy if exists "public read active statuses" on statuses;
create policy "public read active statuses" on statuses for select using (created_at > now() - interval '24 hours');

drop policy if exists "public read published articles" on articles;
create policy "public read published articles" on articles for select using (published = true);

drop policy if exists "public read certificates" on certificates;
create policy "public read certificates" on certificates for select using (true);

drop policy if exists "public read skills" on skills;
create policy "public read skills" on skills for select using (true);

drop policy if exists "public read projects" on projects;
create policy "public read projects" on projects for select using (true);

-- messages: intentionally no public policies. Service role bypasses RLS for admin/backend writes.

-- Helpful indexes
create index if not exists statuses_created_at_idx on statuses (created_at desc);
create index if not exists articles_published_created_idx on articles (published, created_at desc);
create index if not exists articles_slug_idx on articles (slug);
create index if not exists skills_featured_sort_idx on skills (featured, sort_order, name);
create index if not exists certificates_sort_idx on certificates (sort_order, issued_on desc);

-- Single profile row
insert into profile (id, name) values (1, 'Lyavala Kevin')
on conflict (id) do nothing;
