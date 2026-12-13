-- Mollaneda Tari — Tagalog Seed Data (idempotent)

insert into public.store_settings (
  id,
  store_name,
  tagline,
  logo_path,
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
  owner_alert_email
)
values (
  1,
  'Mollaneda Tari',
  'Matibay na Pre-Cut Blade, Garol, Tari, at Custom Pagawa',
  '/images/mollaneda-tari-logo.jpg',
  'https://www.facebook.com/lyn.mollaneda.1',
  '09325744332',
  '09162983019',
  '',
  'Lunes hanggang Sabado, 8:00 AM – 6:00 PM',
  'Para sa LBC Cash on Pickup (COP), ilagay ang eksaktong LBC Branch na malapit sa iyo.',
  'Parehong LBC ang COD at COP. Hindi pa kasama ang LBC shipping fee sa total — babayaran direkta sa LBC o ia-update ng seller kapag naipadala na.',
  'Paalala: Ang mga order at padala ay para lamang sa mga lugar kung saan legal ang pagbebenta at pagmamay-ari ng tari at garol.',
  true,
  1200,
  '3–5 araw ang paggawa',
  false,
  true,
  false,
  50,
  'clintpacs17@gmail.com'
)
on conflict (id) do nothing;

insert into public.products (
  id,
  slug,
  title,
  category,
  finish_stage,
  steel_type,
  length,
  curve_style,
  ring_setup,
  unit_price,
  in_stock,
  stock_note,
  description,
  images,
  is_archived
)
values
  (
    '10000000-0000-4000-8000-000000000101',
    'rough-garol-3-molye-walang-ring',
    'Pre-Cut Blade 3" Molye (Walang Ring)',
    'pre_cut_blade',
    'Pre-Cut / Rough',
    'Molye',
    '3.0"',
    'Single Curve',
    'Walang Ring',
    180,
    true,
    'Fresh cut mula sa pandayan — puwede sa bulk order',
    'Bagong tabas na pre-cut blade gamit ang matibay na bakal na molye. Handa para sa sariling paghubog, paghasa, at pagkabit ng mananari.',
    '[]'::jsonb,
    false
  ),
  (
    '10000000-0000-4000-8000-000000000102',
    'semi-finish-garol-275-spring-steel-may-ring',
    'Semi-Finish Garol 2.75" Spring Steel (May Ring)',
    'garol',
    'Semi-Finish',
    'Spring Steel',
    '2.75"',
    'Double Slasher',
    'May Ring',
    320,
    true,
    'May nakakabit nang ring — fine finishing na lang',
    'Nakahubog at may bevel na semi-finish garol na gawa sa high-carbon spring steel. May matibay na ring na naka-kabit.',
    '[]'::jsonb,
    false
  ),
  (
    '10000000-0000-4000-8000-000000000103',
    'ready-made-tari-3-double-slasher-may-ring',
    'Ready-Made Tari 3" Double Slasher (May Ring)',
    'tari',
    'Finish',
    'Spring Steel',
    '3.0"',
    'Double Slasher',
    'May Ring',
    1450,
    true,
    'Last 3 pcs sa batch na ito',
    'Tapos nang gawin, pinakintab, at may matalas na talim. Gawa sa spring steel at handa nang gamitin.',
    '[]'::jsonb,
    false
  ),
  (
    '10000000-0000-4000-8000-000000000104',
    'ready-made-tari-25-straight-molye-sold-out',
    'Ready-Made Tari 2.5" Straight Blade (Molye)',
    'tari',
    'Finish',
    'Molye',
    '2.5"',
    'Straight / Tuwid',
    'May Ring',
    1350,
    false,
    'Sold Out muna — magpareserba sa Custom Tari',
    'Klasikong tuwid na tari na 2.5 pulgada gawa sa piling bakal na molye. Pansamantalang ubos na ang ready-made stock.',
    '[]'::jsonb,
    false
  )
on conflict (slug) do nothing;

insert into public.custom_tari_options (id, group_key, label, price_delta, is_active, sort_order)
values
  -- curve
  ('20000000-0000-4000-8000-000000000001', 'curve', 'Straight / Tuwid', 0, true, 1),
  ('20000000-0000-4000-8000-000000000002', 'curve', 'Single Curve / Katamtamang Kurba', 100, true, 2),
  ('20000000-0000-4000-8000-000000000003', 'curve', 'Double Slasher / Malalim na Kurba', 200, true, 3),
  ('20000000-0000-4000-8000-000000000004', 'curve', 'Full Moon / Bihis', 250, true, 4),
  -- length
  ('20000000-0000-4000-8000-000000000011', 'length', '2.25"', 0, true, 1),
  ('20000000-0000-4000-8000-000000000012', 'length', '2.5"', 0, true, 2),
  ('20000000-0000-4000-8000-000000000013', 'length', '2.75"', 50, true, 3),
  ('20000000-0000-4000-8000-000000000014', 'length', '3.0"', 100, true, 4),
  ('20000000-0000-4000-8000-000000000015', 'length', '3.25"', 150, true, 5),
  -- steel
  ('20000000-0000-4000-8000-000000000021', 'steel', 'Molye (Leaf Spring)', 0, true, 1),
  ('20000000-0000-4000-8000-000000000022', 'steel', 'High-Carbon Spring Steel', 150, true, 2),
  ('20000000-0000-4000-8000-000000000023', 'steel', 'Japanese Steel (Imported)', 350, true, 3),
  -- ring
  ('20000000-0000-4000-8000-000000000031', 'ring', 'Walang Ring', 0, true, 1),
  ('20000000-0000-4000-8000-000000000032', 'ring', 'May Ring — Standard Size', 100, true, 2),
  ('20000000-0000-4000-8000-000000000033', 'ring', 'May Ring — Custom Socket', 200, true, 3),
  -- finish (inactive in v2; Pagawa ng Tari is locked to Finish Garol)
  ('20000000-0000-4000-8000-000000000041', 'finish', 'Semi-Finish (Pang-Finishing ng Mananari)', 0, false, 1),
  ('20000000-0000-4000-8000-000000000042', 'finish', 'Finish / Handa na sa Laban', 200, false, 2),
  ('20000000-0000-4000-8000-000000000043', 'finish', 'Mirror Polish + Pro Edge', 400, false, 3)
on conflict (id) do nothing;
