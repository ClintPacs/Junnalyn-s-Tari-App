-- Gaff & Garol Store — Initial Schema, RLS Policies, Public View, Indexes, & Storage Buckets

-- Updated-at trigger helper with fixed search_path
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. store_settings (singleton config row; owner_alert_email kept private from anon)
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'Gaff & Garol Store',
  tagline text not null default 'Matibay na Garol at Custom Tari',
  logo_path text,
  banner_path text,
  messenger_url text not null default '',
  sms_number text not null default '',
  pickup_address text not null default '',
  pickup_hours text not null default '',
  pickup_instructions text not null default '',
  lbc_checkout_note text not null default 'Hindi pa kasama ang shipping/LBC fee sa total. Puwedeng bayaran direkta sa courier o ia-update ng seller kapag naipadala na sa LBC.',
  compliance_notice text not null default 'Paalala: Ang mga order at padala ay para lamang sa mga lugar kung saan legal ang pagbebenta at pagmamay-ari ng tari at garol.',
  custom_tari_enabled boolean not null default true,
  custom_tari_base_price numeric(10,2) not null default 1200 check (custom_tari_base_price >= 0),
  custom_tari_lead_time text not null default '3–5 araw ang paggawa',
  custom_tari_quote_only boolean not null default false,
  deposit_option_enabled boolean not null default true,
  deposit_required_for_custom boolean not null default false,
  deposit_percent integer not null default 50 check (deposit_percent >= 10 and deposit_percent <= 90),
  owner_alert_email text,
  updated_at timestamptz not null default now()
);

drop trigger if exists set_store_settings_updated_at on public.store_settings;
create trigger set_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- 2. payment_qr_codes
create table if not exists public.payment_qr_codes (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  account_name text not null,
  account_number text not null,
  image_path text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category text not null check (category in ('pre_cut_garol', 'ready_made_tari')),
  finish_stage text not null,
  steel_type text not null,
  length text not null,
  curve_style text not null,
  ring_setup text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  in_stock boolean not null default true,
  stock_note text,
  description text not null default '',
  images jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array'),
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. custom_tari_options
create table if not exists public.custom_tari_options (
  id uuid primary key default gen_random_uuid(),
  group_key text not null check (group_key in ('curve', 'length', 'steel', 'ring', 'finish')),
  label text not null,
  price_delta numeric(10,2) not null default 0,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 5. orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null,
  buyer_name text not null,
  buyer_phone text not null,
  buyer_phone_last4 text not null check (buyer_phone_last4 ~ '^[0-9]{4}$'),
  buyer_messenger text,
  fulfillment_method text not null check (fulfillment_method in ('cod', 'cop')),
  delivery_address text,
  pickup_note text,
  shipping_payer text not null default 'buyer_direct' check (shipping_payer in ('buyer_direct', 'seller_paid_lbc')),
  delivery_fee numeric(10,2) check (delivery_fee is null or delivery_fee >= 0),
  tracking_number text,
  payment_mode text not null check (
    payment_mode in (
      'cod_full',
      'cop_full',
      'qr_deposit_plus_cod',
      'qr_deposit_plus_cop',
      'qr_full',
      'for_quote_pending'
    )
  ),
  payment_status text not null check (
    payment_status in (
      'unpaid',
      'pending_qr_verification',
      'deposit_verified',
      'paid',
      'reupload_requested'
    )
  ),
  qr_code_label text,
  receipt_image_path text,
  payment_reference text,
  items_subtotal numeric(10,2) check (items_subtotal is null or items_subtotal >= 0),
  deposit_required numeric(10,2) check (deposit_required is null or deposit_required >= 0),
  amount_paid numeric(10,2) not null default 0 check (amount_paid >= 0),
  final_total numeric(10,2) check (final_total is null or final_total >= 0),
  balance_due numeric(10,2) check (balance_due is null or balance_due >= 0),
  status text not null default 'new' check (
    status in (
      'new',
      'confirmed',
      'crafting',
      'ready_for_pickup',
      'shipped',
      'completed',
      'cancelled'
    )
  ),
  seller_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- 6. order_items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_type text not null check (item_type in ('catalog', 'custom_tari')),
  product_id uuid references public.products(id) on delete set null,
  title_snapshot text not null,
  unit_price_snapshot numeric(10,2) check (unit_price_snapshot is null or unit_price_snapshot >= 0),
  quantity integer not null check (quantity > 0),
  custom_specs_json jsonb,
  reference_image_path text,
  is_for_quote boolean not null default false,
  created_at timestamptz not null default now()
);

-- Indexes on foreign keys and hot filters
create unique index if not exists orders_order_code_idx on public.orders (order_code);
create index if not exists orders_status_created_at_idx on public.orders (status, created_at desc);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_product_id_idx on public.order_items (product_id);
create index if not exists products_catalog_filter_idx on public.products (is_archived, category, in_stock);
create index if not exists custom_tari_options_active_sort_idx on public.custom_tari_options (group_key, is_active, sort_order);
create index if not exists payment_qr_codes_active_sort_idx on public.payment_qr_codes (is_active, sort_order);

-- Public-safe view for storefront settings (omits owner_alert_email)
create or replace view public.public_store_settings as
select
  id,
  store_name,
  tagline,
  logo_path,
  banner_path,
  messenger_url,
  sms_number,
  pickup_address,
  pickup_hours,
  pickup_instructions,
  lbc_checkout_note,
  compliance_notice,
  custom_tari_enabled,
  custom_tari_base_price,
  custom_tari_lead_time,
  custom_tari_quote_only,
  deposit_option_enabled,
  deposit_required_for_custom,
  deposit_percent,
  updated_at
from public.store_settings;

-- Explicit table and view grants (least privilege)
revoke all on public.store_settings from public;
revoke all on public.store_settings from anon;
revoke all on public.orders from public;
revoke all on public.orders from anon;
revoke all on public.order_items from public;
revoke all on public.order_items from anon;

grant select on public.products to anon;
grant select on public.custom_tari_options to anon;
grant select on public.payment_qr_codes to anon;

revoke all on public.public_store_settings from public;
grant select on public.public_store_settings to anon, authenticated;

grant select, insert, update, delete on public.store_settings to authenticated;
grant select, insert, update, delete on public.payment_qr_codes to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.custom_tari_options to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select, insert, update, delete on public.order_items to authenticated;

-- Enable Row Level Security on all core tables
alter table public.store_settings enable row level security;
alter table public.payment_qr_codes enable row level security;
alter table public.products enable row level security;
alter table public.custom_tari_options enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- RLS Policies (using initPlan caching via (select auth.role()) = 'authenticated')

-- store_settings: authenticated owner only (anon reads via public_store_settings view)
drop policy if exists "Authenticated manage store_settings" on public.store_settings;
create policy "Authenticated manage store_settings"
  on public.store_settings
  for all
  to authenticated
  using ((select auth.role()) = 'authenticated')
  with check ((select auth.role()) = 'authenticated');

-- payment_qr_codes: anon reads active rows, authenticated manages all
drop policy if exists "Anon read active payment_qr_codes" on public.payment_qr_codes;
create policy "Anon read active payment_qr_codes"
  on public.payment_qr_codes
  for select
  to anon
  using (is_active = true);

drop policy if exists "Authenticated manage payment_qr_codes" on public.payment_qr_codes;
create policy "Authenticated manage payment_qr_codes"
  on public.payment_qr_codes
  for all
  to authenticated
  using ((select auth.role()) = 'authenticated')
  with check ((select auth.role()) = 'authenticated');

-- products: anon reads non-archived products, authenticated manages all
drop policy if exists "Anon read active products" on public.products;
create policy "Anon read active products"
  on public.products
  for select
  to anon
  using (is_archived = false);

drop policy if exists "Authenticated manage products" on public.products;
create policy "Authenticated manage products"
  on public.products
  for all
  to authenticated
  using ((select auth.role()) = 'authenticated')
  with check ((select auth.role()) = 'authenticated');

-- custom_tari_options: anon reads active options, authenticated manages all
drop policy if exists "Anon read active custom_tari_options" on public.custom_tari_options;
create policy "Anon read active custom_tari_options"
  on public.custom_tari_options
  for select
  to anon
  using (is_active = true);

drop policy if exists "Authenticated manage custom_tari_options" on public.custom_tari_options;
create policy "Authenticated manage custom_tari_options"
  on public.custom_tari_options
  for all
  to authenticated
  using ((select auth.role()) = 'authenticated')
  with check ((select auth.role()) = 'authenticated');

-- orders: NO anon access (public routes use server-side service role)
drop policy if exists "Authenticated manage orders" on public.orders;
create policy "Authenticated manage orders"
  on public.orders
  for all
  to authenticated
  using ((select auth.role()) = 'authenticated')
  with check ((select auth.role()) = 'authenticated');

-- order_items: NO anon access (public routes use server-side service role)
drop policy if exists "Authenticated manage order_items" on public.order_items;
create policy "Authenticated manage order_items"
  on public.order_items
  for all
  to authenticated
  using ((select auth.role()) = 'authenticated')
  with check ((select auth.role()) = 'authenticated');

-- Storage Buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-assets', 'public-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('order-uploads', 'order-uploads', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage Object Policies
drop policy if exists "Public read access for public-assets" on storage.objects;
create policy "Public read access for public-assets"
  on storage.objects
  for select
  to public
  using (bucket_id = 'public-assets');

drop policy if exists "Authenticated insert for public-assets" on storage.objects;
create policy "Authenticated insert for public-assets"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'public-assets' and (select auth.role()) = 'authenticated');

drop policy if exists "Authenticated update for public-assets" on storage.objects;
create policy "Authenticated update for public-assets"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'public-assets' and (select auth.role()) = 'authenticated')
  with check (bucket_id = 'public-assets' and (select auth.role()) = 'authenticated');

drop policy if exists "Authenticated delete for public-assets" on storage.objects;
create policy "Authenticated delete for public-assets"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'public-assets' and (select auth.role()) = 'authenticated');

drop policy if exists "Authenticated select for order-uploads" on storage.objects;
create policy "Authenticated select for order-uploads"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'order-uploads' and (select auth.role()) = 'authenticated');

drop policy if exists "Authenticated delete for order-uploads" on storage.objects;
create policy "Authenticated delete for order-uploads"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'order-uploads' and (select auth.role()) = 'authenticated');
