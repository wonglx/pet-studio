-- =====================================================================
-- Joey's Pet Studio — step 2, file 3 of 3: SAMPLE DATA
--
-- Run this after files 1 and 2.
-- Safe to run more than once: rows that already exist are skipped.
--
-- !! PRICES ARE EXAMPLES. Change them to Joey's real prices (Settings,
--    step 8, or edit the numbers here before running).
-- !! SAMPLE PINS: Joey 1234, Mei 2222, Aina 3333. Change them before
--    the shop starts using the app.
-- !! Customers and phone numbers below are made up, for testing.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Staff. crypt(...) turns the PIN into a hash; the PIN itself is not saved.
-- ---------------------------------------------------------------------
insert into public.staff (name, role, pin_hash)
select v.name, v.role, extensions.crypt(v.pin, extensions.gen_salt('bf'))
from (values
  ('Joey', 'owner', '1234'),
  ('Mei',  'staff', '2222'),
  ('Aina', 'staff', '3333')
) as v(name, role, pin)
where not exists (select 1 from public.staff s where s.name = v.name);

-- ---------------------------------------------------------------------
-- Hotel room types (price per night, RM) and the 8 rooms
-- ---------------------------------------------------------------------
insert into public.room_types (code, label, price_per_night) values
  ('small',  'Small dog room',  50.00),
  ('medium', 'Medium dog room', 65.00),
  ('large',  'Large dog room',  80.00),
  ('cat',    'Cat room',        45.00)
on conflict (code) do nothing;

insert into public.rooms (code, room_type_id, sort_order)
select v.code, rt.id, v.sort_order
from (values
  ('A1', 'small',  1),
  ('A2', 'small',  2),
  ('A3', 'small',  3),
  ('B1', 'medium', 4),
  ('B2', 'medium', 5),
  ('C1', 'large',  6),
  ('K1', 'cat',    7),
  ('K2', 'cat',    8)
) as v(code, type_code, sort_order)
join public.room_types rt on rt.code = v.type_code
on conflict (code) do nothing;

-- ---------------------------------------------------------------------
-- Services: bath by size (with duration), add-ons, products
-- ---------------------------------------------------------------------
insert into public.services (kind, name, size, price, duration_min)
select v.kind, v.name, v.size, v.price, v.duration_min
from (values
  ('bath',    'Bath · Small (0–10 kg)',    'small',  40.00, 60),
  ('bath',    'Bath · Medium (10–25 kg)',  'medium', 56.00, 90),
  ('bath',    'Bath · Large (25 kg+)',     'large',  80.00, 120),
  ('bath',    'Bath · Cat',                'cat',    60.00, 90),
  ('addon',   'Nail trim',                 null,     10.00, null),
  ('addon',   'Ear cleaning',              null,     10.00, null),
  ('addon',   'Teeth brushing',            null,     15.00, null),
  ('addon',   'Paw & sanitary trim',       null,     15.00, null),
  ('addon',   'Flea & tick treatment',     null,     25.00, null),
  ('product', 'Shampoo (bottle)',          null,     35.00, null),
  ('product', 'Dog treats',                null,     12.00, null)
) as v(kind, name, size, price, duration_min)
where not exists (
  select 1 from public.services s where s.kind = v.kind and s.name = v.name
);

-- ---------------------------------------------------------------------
-- Settings
-- Times are Malaysia time (Asia/Kuala_Lumpur). Days: mon ... sun.
-- Member discounts are percentages.
-- ---------------------------------------------------------------------
insert into public.settings (key, value) values
  ('shop', '{
     "name": "Joey''s Pet Studio",
     "tagline": "Pet Boarding · Bath",
     "phone_e164": "",
     "address": "",
     "timezone": "Asia/Kuala_Lumpur",
     "currency": "MYR"
   }'),
  ('opening_hours', '{
     "mon": {"open": "10:00", "close": "18:00"},
     "tue": {"open": "10:00", "close": "18:00"},
     "wed": {"open": "10:00", "close": "18:00"},
     "thu": {"open": "10:00", "close": "18:00"},
     "fri": {"open": "10:00", "close": "18:00"},
     "sat": {"open": "10:00", "close": "18:00"},
     "sun": {"open": "10:00", "close": "18:00"}
   }'),
  ('hotel_times',      '{"check_in": "15:00", "check_out": "12:00"}'),
  ('whatsapp',         '{"reminder_send_time": "10:00", "reminder_days_before": 1}'),
  ('member_discounts', '{"vip": 5, "vvip": 10}'),
  ('auto_lock_minutes', '10')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Sample customers and pets (made up, for testing)
-- ---------------------------------------------------------------------
insert into public.customers (name, phone_e164, member_level, points) values
  ('Ms Tan',   '+60123456789', 'vip',  320),
  ('Mr Lee',   '+60167778888', 'none', 0),
  ('陈小姐',    '+60198765432', 'vvip', 1250),
  ('Ms Aisha', '+60112223333', 'none', 40)
on conflict (phone_e164) do nothing;

insert into public.pets (
  customer_id, name, species, breed, sex, birth_date, weight_kg, size,
  neutered, allergies, behaviour_notes, care_notes, avatar_icon, avatar_color, tag_color
)
select c.id, v.name, v.species, v.breed, v.sex, v.birth_date::date, v.weight_kg, v.size,
       v.neutered, v.allergies, v.behaviour_notes, v.care_notes::jsonb,
       v.avatar_icon, v.avatar_color, v.tag_color
from (values
  ('+60123456789', 'Mochi',  'dog', 'Toy Poodle',       'female', '2021-03-14',  4.20, 'small',
     true,  'Oatmeal shampoo', null,
     '{"bath": "Gentle dryer, low heat", "shampoo": "Hypoallergenic only", "hotel": "Likes a blanket", "food": "Own kibble, twice a day"}',
     'dog', 'pink', 'pink'),
  ('+60123456789', 'Kopi',   'dog', 'Shiba Inu',        'male',   '2019-08-02', 11.50, 'medium',
     true,  null, 'Nervous with nail trims',
     '{"bath": "", "shampoo": "", "hotel": "Walk at 8am and 6pm", "food": "1 cup, twice a day"}',
     'dog', 'peach', 'peach'),
  ('+60167778888', 'Bobo',   'dog', 'Golden Retriever', 'male',   '2018-11-20', 31.00, 'large',
     false, null, null,
     '{}',
     'dog', 'yellow', 'yellow'),
  ('+60198765432', '豆豆',    'cat', 'British Shorthair', 'female', '2022-01-09',  4.80, 'cat',
     true,  null, 'Scratches when scared',
     '{"hotel": "Quiet room, away from dogs", "food": "Wet food at night"}',
     'cat', 'lavender', 'lavender'),
  ('+60112223333', 'Milo',   'cat', 'Domestic Short Hair', 'male', '2020-06-30',  5.10, 'cat',
     true,  'Chicken', null,
     '{"food": "Fish-based food only"}',
     'cat', 'mint', 'mint')
) as v(phone, name, species, breed, sex, birth_date, weight_kg, size,
       neutered, allergies, behaviour_notes, care_notes, avatar_icon, avatar_color, tag_color)
join public.customers c on c.phone_e164 = v.phone
where not exists (
  select 1 from public.pets p where p.customer_id = c.id and p.name = v.name
);

commit;

-- ---------------------------------------------------------------------
-- Check: this table should appear under "Results" after you press Run.
-- Expected: staff 3, room_types 4, rooms 8, services 11, settings 6,
--           customers 4, pets 5
-- ---------------------------------------------------------------------
select 'staff' as "table", count(*) from public.staff
union all select 'room_types', count(*) from public.room_types
union all select 'rooms',      count(*) from public.rooms
union all select 'services',   count(*) from public.services
union all select 'settings',   count(*) from public.settings
union all select 'customers',  count(*) from public.customers
union all select 'pets',       count(*) from public.pets;
