create extension if not exists pgcrypto;

create table if not exists public.profile (
  id int primary key default 1,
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
  skills jsonb,
  projects jsonb,
  articles jsonb,
  certificates jsonb,
  statuses jsonb,
  updated_at timestamptz default now()
);

alter table public.profile add column if not exists name text;
alter table public.profile add column if not exists headline text;
alter table public.profile add column if not exists bio text;
alter table public.profile add column if not exists location text;
alter table public.profile add column if not exists email text;
alter table public.profile add column if not exists github_url text;
alter table public.profile add column if not exists linkedin_url text;
alter table public.profile add column if not exists whatsapp text;
alter table public.profile add column if not exists dp_url text;
alter table public.profile add column if not exists banner_url text;
alter table public.profile add column if not exists cv_url text;
alter table public.profile add column if not exists feeling_emoji text;
alter table public.profile add column if not exists feeling_text text;
alter table public.profile add column if not exists skills jsonb;
alter table public.profile add column if not exists projects jsonb;
alter table public.profile add column if not exists articles jsonb;
alter table public.profile add column if not exists certificates jsonb;
alter table public.profile add column if not exists statuses jsonb;
alter table public.profile add column if not exists updated_at timestamptz default now();

update public.profile set skills = '[]'::jsonb where skills is null;
update public.profile set projects = '[]'::jsonb where projects is null;
update public.profile set articles = '[]'::jsonb where articles is null;
update public.profile set certificates = '[]'::jsonb where certificates is null;
update public.profile set statuses = '[]'::jsonb where statuses is null;

alter table public.profile alter column skills set default '[]'::jsonb;
alter table public.profile alter column projects set default '[]'::jsonb;
alter table public.profile alter column articles set default '[]'::jsonb;
alter table public.profile alter column certificates set default '[]'::jsonb;
alter table public.profile alter column statuses set default '[]'::jsonb;
alter table public.profile alter column skills set not null;
alter table public.profile alter column projects set not null;
alter table public.profile alter column articles set not null;
alter table public.profile alter column certificates set not null;
alter table public.profile alter column statuses set not null;

insert into public.profile (id, name) values (1, 'Lyavala Kevin')
on conflict (id) do nothing;

alter table public.profile enable row level security;

drop policy if exists "public read profile" on public.profile;
create policy "public read profile" on public.profile for select using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media', 'media', true, 10485760,
  array['image/jpeg','image/png','image/webp','image/gif','application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "public read profile media" on storage.objects;
create policy "public read profile media" on storage.objects
  for select using (bucket_id = 'media');

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text,
  email text,
  body text,
  read boolean default false,
  created_at timestamptz default now()
);
alter table public.messages enable row level security;
