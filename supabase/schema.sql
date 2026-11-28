-- Aavya storefront schema. Idempotent: safe to re-run.
-- All tables have RLS enabled and NO public policies: only server code using
-- the secret key (which bypasses RLS) can read/write. Browsers never talk to the DB.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sku text not null unique,
  category text not null,
  sub_brand text not null default 'everyday',
  collections text[] not null default '{}',
  occasion text[] not null default '{}',
  fabric text not null default '',
  technique text not null default '',
  price integer not null check (price > 0),
  compare_at_price integer check (compare_at_price is null or compare_at_price > 0),
  colors jsonb not null default '[]',          -- [{name, hex}]
  description text not null default '',
  details text[] not null default '{}',
  care text[] not null default '{}',
  tags text[] not null default '{}',           -- 'new', 'bestseller'
  popularity integer not null default 0,
  status text not null default 'active' check (status in ('active','draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  path text,                                   -- storage object path (for deletes)
  alt text not null check (length(trim(alt)) > 0),   -- alt text is mandatory (WCAG 1.1.1)
  position integer not null default 0
);
create index if not exists product_images_product_idx on public.product_images(product_id, position);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  stock integer not null default 0 check (stock >= 0),
  position integer not null default 0,
  unique (product_id, size)
);

create table if not exists public.orders (
  id text primary key,
  created_at timestamptz not null default now(),
  email text not null,
  phone text not null,
  address jsonb not null,
  delivery jsonb not null,
  payment jsonb not null,
  lines jsonb not null,
  subtotal integer not null,
  discount integer not null default 0,
  coupon text,
  gift_wrap boolean not null default false,
  total integer not null,
  status text not null default 'Placed' check (status in ('Placed','Packed','Shipped','Out for delivery','Delivered','Cancelled')),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders(created_at desc);

create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.admin_users enable row level security;

-- Atomic stock decrement used at order time; never goes below zero.
create or replace function public.decrement_stock(p_product uuid, p_size text, p_qty integer)
returns integer language sql security definer set search_path = public as $$
  update public.product_variants set stock = greatest(stock - p_qty, 0)
  where product_id = p_product and size = p_size
  returning stock;
$$;
revoke all on function public.decrement_stock(uuid, text, integer) from public, anon, authenticated;

-- Public bucket for product images (read is public; writes need the secret key).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp','image/jpeg','image/png','image/avif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Homepage hero banners, managed from /admin/banners. Idempotent.
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  position integer not null default 0,
  active boolean not null default true,
  eyebrow text not null default '',
  title text not null check (length(trim(title)) > 0),
  body text not null default '',
  cta_label text not null default 'Shop now',
  cta_href text not null default '/collections/new-arrivals',
  desktop_url text not null,
  desktop_path text,
  mobile_url text not null,
  mobile_path text,
  alt text not null check (length(trim(alt)) > 0),   -- WCAG 1.1.1
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists banners_position_idx on public.banners(position);
alter table public.banners enable row level security;

-- Seed the three demo slides once (only when the table is empty).
insert into public.banners (position, eyebrow, title, body, cta_label, cta_href, desktop_url, mobile_url, alt)
select * from (values
  (0, 'New Season', 'The Festive Edit', 'Zari, mirror work and rich silks, made for the season of celebrations.', 'Shop the Edit', '/collections/festive', '/placeholder/hero-1-desktop.webp', '/placeholder/hero-1-mobile.webp', 'Model in a rust block-printed kurta set against arched doorways'),
  (1, 'Aavya Everyday', 'Made for Every Day', 'Breathable cottons and linens with quiet, handcrafted detail.', 'Shop Everyday', '/collections/everyday', '/placeholder/hero-2-desktop.webp', '/placeholder/hero-2-mobile.webp', 'Teal linen co-ord set in soft morning light'),
  (2, 'Bridal & Festive', 'Heirlooms in the Making', 'Lehengas and sarees, hand-finished over hundreds of hours.', 'Explore Bridal', '/collections/bridal-festive', '/placeholder/hero-3-desktop.webp', '/placeholder/hero-3-mobile.webp', 'Maroon embroidered lehenga in a heritage courtyard')
) as v(position, eyebrow, title, body, cta_label, cta_href, desktop_url, mobile_url, alt)
where not exists (select 1 from public.banners);
