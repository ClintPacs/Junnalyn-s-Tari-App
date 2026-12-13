-- Mollaneda Tari v2 Migration
-- 1. Split products.category into 3 categories ('pre_cut_blade', 'garol', 'tari')
-- 2. Add sms_number_secondary and recreate public_store_settings with security_invoker = true
-- 3. Apply real Mollaneda Tari contact details & emblem without altering custom_tari_base_price
-- 4. Deactivate legacy 'finish' options in custom_tari_options (locked to Finish Garol)

-- Step 1: Dynamically drop any existing category CHECK constraint on public.products
do $$
declare
  constraint_rec record;
begin
  for constraint_rec in
    select distinct con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    left join pg_attribute att on att.attrelid = rel.oid and att.attnum = any(con.conkey)
    where nsp.nspname = 'public'
      and rel.relname = 'products'
      and con.contype = 'c'
      and (
        con.conname = 'products_category_check'
        or att.attname = 'category'
      )
  loop
    execute format('alter table public.products drop constraint if exists %I', constraint_rec.conname);
  end loop;
end
$$;

-- Safely migrate existing rows before adding the tighter 3-category check constraint
update public.products
set category = case
  when category = 'pre_cut_garol'
    and (
      lower(finish_stage) like '%rough%'
      or lower(finish_stage) like '%pre-cut%'
      or lower(title) like '%rough%'
      or lower(title) like '%pre-cut%'
    ) then 'pre_cut_blade'
  when category = 'pre_cut_garol' then 'garol'
  when category = 'ready_made_tari' then 'tari'
  else category
end
where category in ('pre_cut_garol', 'ready_made_tari');

-- Ensure seeded sample items (when seed IDs exist) represent all 3 categories
update public.products
set category = 'pre_cut_blade'
where id = '10000000-0000-4000-8000-000000000101'
  and category <> 'pre_cut_blade';

update public.products
set category = 'garol'
where id = '10000000-0000-4000-8000-000000000102'
  and category <> 'garol';

update public.products
set category = 'tari'
where id in (
  '10000000-0000-4000-8000-000000000103',
  '10000000-0000-4000-8000-000000000104'
)
  and category <> 'tari';

alter table public.products
  add constraint products_category_check
  check (category in ('pre_cut_blade', 'garol', 'tari'));

-- Step 2: Add secondary mobile number column and recreate public_store_settings cleanly
alter table public.store_settings
  add column if not exists sms_number_secondary text not null default '';

drop view if exists public.public_store_settings;

create view public.public_store_settings
with (security_invoker = true) as
select
  id,
  store_name,
  tagline,
  logo_path,
  banner_path,
  messenger_url,
  sms_number,
  sms_number_secondary,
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

-- Least-privilege view & column-level anon grants (owner_alert_email stays strictly omitted)
revoke all on public.public_store_settings from public;
grant select on public.public_store_settings to anon, authenticated;

revoke all on public.store_settings from anon;
grant select (
  id,
  store_name,
  tagline,
  logo_path,
  banner_path,
  messenger_url,
  sms_number,
  sms_number_secondary,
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
) on public.store_settings to anon;

drop policy if exists "Anon read store_settings safe columns" on public.store_settings;
create policy "Anon read store_settings safe columns"
  on public.store_settings
  for select
  to anon
  using (id = 1);

-- Step 3: Update singleton store_settings row id = 1 (never overwrite custom_tari_base_price)
update public.store_settings
set
  store_name = 'Mollaneda Tari',
  tagline = case
    when tagline in (
      'Matibay na Pre-Cut Garol, Ready-Made, at Custom Tari',
      'Matibay na Garol at Custom Tari',
      ''
    ) then 'Matibay na Pre-Cut Blade, Garol, Tari, at Custom Pagawa'
    else tagline
  end,
  logo_path = '/images/mollaneda-tari-logo.jpg',
  messenger_url = 'https://www.facebook.com/lyn.mollaneda.1',
  sms_number = '09325744332',
  sms_number_secondary = '09162983019',
  lbc_checkout_note = 'Parehong LBC ang COD at COP. Hindi pa kasama ang LBC shipping fee sa total — babayaran direkta sa LBC o ia-update ng seller kapag naipadala na.',
  pickup_instructions = 'Para sa LBC Cash on Pickup (COP), ilagay ang eksaktong LBC Branch na malapit sa iyo.'
where id = 1;

-- Step 4: Lock Pagawa ng Tari to Finish Garol by deactivating legacy finish options
update public.custom_tari_options
set is_active = false
where group_key = 'finish'
  and is_active = true;
