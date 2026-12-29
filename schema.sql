-- 1. Tables
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 150),
  category text not null check (category in ('love','life','heartbreak','blog')),
  body text not null check (char_length(body) between 1 and 20000),
  author uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- 2. Access for the website (this was the missing part)
grant usage on schema public to anon, authenticated;
grant select on public.posts to anon, authenticated;
grant insert, update, delete on public.posts to authenticated;
grant select on public.admins to authenticated;

-- 3. Security rules
alter table public.posts  enable row level security;
alter table public.admins enable row level security;

drop policy if exists "read posts" on public.posts;
create policy "read posts" on public.posts for select using (true);

drop policy if exists "admin insert" on public.posts;
create policy "admin insert" on public.posts for insert
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

drop policy if exists "admin update" on public.posts;
create policy "admin update" on public.posts for update
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));

drop policy if exists "admin delete" on public.posts;
create policy "admin delete" on public.posts for delete
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));

drop policy if exists "see own admin row" on public.admins;
create policy "see own admin row" on public.admins for select using (user_id = auth.uid());

-- 4. Make Lizzie the admin
insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('lizziemakanja@gmail.com')
on conflict do nothing;

-- 5. Check: her row should show confirmed = true and is_admin = true
select u.email, u.email_confirmed_at is not null as confirmed, (a.user_id is not null) as is_admin
from auth.users u left join public.admins a on a.user_id = u.id;