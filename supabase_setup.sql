-- PRK Textiles: run this entire script in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.prk_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.prk_products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('Sarees','Chudithar','Kurtis','Vestie','Shirts','T-Shirts','Blouses','Readymade','Dresses')),
  description text not null default '',
  price numeric(12,2),
  stock integer,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists prk_products_created_at_idx on public.prk_products(created_at desc);
create index if not exists prk_products_category_idx on public.prk_products(category);

create or replace function public.prk_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(select 1 from public.prk_admins where user_id = auth.uid());
$$;

alter table public.prk_admins enable row level security;
alter table public.prk_products enable row level security;

drop policy if exists "Admins can read own admin record" on public.prk_admins;
create policy "Admins can read own admin record" on public.prk_admins
for select to authenticated using (user_id = auth.uid());

drop policy if exists "Anyone can view products" on public.prk_products;
create policy "Anyone can view products" on public.prk_products
for select to anon, authenticated using (true);

drop policy if exists "Admins can insert products" on public.prk_products;
create policy "Admins can insert products" on public.prk_products
for insert to authenticated with check (public.prk_is_admin());

drop policy if exists "Admins can update products" on public.prk_products;
create policy "Admins can update products" on public.prk_products
for update to authenticated using (public.prk_is_admin()) with check (public.prk_is_admin());

drop policy if exists "Admins can delete products" on public.prk_products;
create policy "Admins can delete products" on public.prk_products
for delete to authenticated using (public.prk_is_admin());

-- Create a public image bucket. Only authenticated PRK admins can upload/delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prk-product-images','prk-product-images',true,8388608,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 8388608;

drop policy if exists "Public can view PRK product images" on storage.objects;
create policy "Public can view PRK product images" on storage.objects
for select to anon, authenticated using (bucket_id = 'prk-product-images');

drop policy if exists "PRK admins can upload product images" on storage.objects;
create policy "PRK admins can upload product images" on storage.objects
for insert to authenticated with check (bucket_id = 'prk-product-images' and public.prk_is_admin());

drop policy if exists "PRK admins can update product images" on storage.objects;
create policy "PRK admins can update product images" on storage.objects
for update to authenticated using (bucket_id = 'prk-product-images' and public.prk_is_admin())
with check (bucket_id = 'prk-product-images' and public.prk_is_admin());

drop policy if exists "PRK admins can delete product images" on storage.objects;
create policy "PRK admins can delete product images" on storage.objects
for delete to authenticated using (bucket_id = 'prk-product-images' and public.prk_is_admin());

-- After creating the owner account in Supabase Authentication > Users,
-- copy that user's UUID and run:
-- insert into public.prk_admins (user_id) values ('PASTE-AUTH-USER-UUID-HERE');


-- Enable live product change notifications (safe to run more than once).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'prk_products'
  ) then
    alter publication supabase_realtime add table public.prk_products;
  end if;
end $$;
