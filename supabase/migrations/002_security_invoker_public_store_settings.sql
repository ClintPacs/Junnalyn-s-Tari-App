-- Switch public_store_settings view to security_invoker = true using least-privilege
-- column-level SELECT grants on public.store_settings (omitting owner_alert_email).

revoke all on public.store_settings from anon;

grant select (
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
) on public.store_settings to anon;

drop policy if exists "Anon read store_settings safe columns" on public.store_settings;
create policy "Anon read store_settings safe columns"
  on public.store_settings
  for select
  to anon
  using (id = 1);

alter view public.public_store_settings set (security_invoker = true);
