-- Prices the server charges. They match the shop pages (apps/web/lib/shop/products.ts);
-- test/catalog.test.ts fails if the two ever differ.
insert into products (slug, name, sku, price, category, install_included) values
  ('basic-gps-tracker',     'Basic GPS Tracker',     'PT-PKG-BASIC',    6999,  'vehicle',    true),
  ('standard-gps-tracker',  'Standard GPS Tracker',  'PT-PKG-STANDARD', 8999,  'vehicle',    true),
  ('premium-gps-tracker',   'Premium GPS Tracker',   'PT-PKG-PREMIUM',  12000, 'vehicle',    true),
  ('motorbike-gps-tracker', 'Motorbike GPS Tracker', 'PT-MOTO',         6999,  'motorcycle', false),
  ('vehicle-alarm-system',  'Vehicle Alarm System',  'PT-ALARM',        5000,  'alarm',      false);

insert into product_options (product_slug, option_id, label, price_delta) values
  ('vehicle-alarm-system', 'no-cutoff', 'Without cut-off', 0),
  ('vehicle-alarm-system', 'cutoff',    'With engine cut-off', 500);
