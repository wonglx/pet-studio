-- =====================================================================
-- Joey's Pet Studio — step 2, file 1 of 3: TABLES
--
-- Paste this whole file into Supabase > SQL Editor and press "Run".
-- Run the files in order: 1 tables, 2 security, 3 seed.
--
-- Everything is inside begin ... commit: if any line fails, nothing is
-- saved, so you never end up with half the tables.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Extensions (add-ons for Postgres that Supabase already has available)
--   btree_gist: needed for the "no double booking" rule on hotel rooms
--   pgcrypto:   used to hash (scramble) staff PINs
-- ---------------------------------------------------------------------
create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- The 7 colour tags (CLAUDE.md section 3). A "domain" is a reusable type
-- with a rule, so every colour column only accepts these names.
create domain public.tag_color as text
  check (value in ('pink', 'peach', 'yellow', 'mint', 'sky', 'lavender', 'grey'));

-- ---------------------------------------------------------------------
-- staff: Joey and the staff. Each person signs in with a 4-digit PIN.
-- The PIN is never stored, only a hash of it (see pin_hash).
-- ---------------------------------------------------------------------
create table public.staff (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  role        text not null default 'staff' check (role in ('owner', 'staff')),
  pin_hash    text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- customers: pet owners. Phone is stored like +60123456789 (E.164).
-- ---------------------------------------------------------------------
create table public.customers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  phone_e164    text not null unique check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  member_level  text not null default 'none' check (member_level in ('none', 'vip', 'vvip')),
  points        integer not null default 0 check (points >= 0),
  notes         text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- pets: each pet belongs to one customer.
-- care_notes holds bath / shampoo / hotel / food notes, for example:
--   {"bath": "...", "shampoo": "...", "hotel": "...", "food": "..."}
-- ---------------------------------------------------------------------
create table public.pets (
  id               uuid primary key default gen_random_uuid(),
  customer_id      uuid not null references public.customers (id) on delete restrict,
  name             text not null,
  species          text not null check (species in ('dog', 'cat')),
  breed            text,
  sex              text check (sex in ('male', 'female')),
  birth_date       date,
  weight_kg        numeric(5, 2) check (weight_kg > 0),
  size             text not null check (size in ('small', 'medium', 'large', 'cat')),
  neutered         boolean not null default false,
  allergies        text,
  behaviour_notes  text,
  care_notes       jsonb not null default '{}'::jsonb,
  avatar_icon      text not null default 'initial' check (avatar_icon in ('dog', 'cat', 'initial')),
  avatar_color     public.tag_color not null default 'sky',
  tag_color        public.tag_color,
  created_at       timestamptz not null default now(),
  -- Cats always use the "cat" size (bath price and hotel room type)
  constraint pets_cat_size check ((species = 'cat') = (size = 'cat'))
);

create index pets_customer_id_idx on public.pets (customer_id);

-- ---------------------------------------------------------------------
-- room_types and rooms: the pet hotel.
-- ---------------------------------------------------------------------
create table public.room_types (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique check (code in ('small', 'medium', 'large', 'cat')),
  label            text not null,
  price_per_night  numeric(10, 2) not null check (price_per_night >= 0)
);

create table public.rooms (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,               -- e.g. 'A1'
  room_type_id  uuid not null references public.room_types (id) on delete restrict,
  active        boolean not null default true,
  sort_order    integer not null default 0
);

-- ---------------------------------------------------------------------
-- services: bath prices (one per size), add-ons and products.
-- ---------------------------------------------------------------------
create table public.services (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('bath', 'addon', 'product')),
  name          text not null,
  size          text check (size in ('small', 'medium', 'large', 'cat')),
  price         numeric(10, 2) not null check (price >= 0),
  duration_min  integer check (duration_min > 0),
  active        boolean not null default true,
  -- A bath must say which size it is for, and how long it takes
  constraint services_bath_fields check (
    kind <> 'bath' or (size is not null and duration_min is not null)
  )
);

-- Only one active bath price per size
create unique index services_one_bath_per_size
  on public.services (size) where kind = 'bath' and active;

-- ---------------------------------------------------------------------
-- bookings: baths and hotel stays. Rows are never deleted: cancelling
-- sets status = 'cancelled' and fills in the cancel_* columns.
-- All times are stored in UTC; the app shows them in Malaysia time.
-- ---------------------------------------------------------------------
create table public.bookings (
  id                 uuid primary key default gen_random_uuid(),
  pet_id             uuid not null references public.pets (id) on delete restrict,
  customer_id        uuid not null references public.customers (id) on delete restrict,
  kind               text not null check (kind in ('bath', 'hotel')),
  staff_id           uuid references public.staff (id) on delete restrict,
  room_id            uuid references public.rooms (id) on delete restrict,
  start_at           timestamptz not null,
  end_at             timestamptz not null,
  status             text not null default 'confirmed' check (
                       status in ('pending', 'confirmed', 'in_progress', 'done', 'checked_out', 'cancelled')
                     ),
  tag_color          public.tag_color,
  notes              text,
  whatsapp_reminder  boolean not null default true,
  reminder_sent_at   timestamptz,
  created_by         uuid references public.staff (id) on delete restrict,
  created_at         timestamptz not null default now(),
  cancelled_at       timestamptz,
  cancelled_by       uuid references public.staff (id) on delete restrict,
  cancel_reason      text check (
                       cancel_reason in ('customer_asked', 'no_show', 'pet_unwell', 'shop_closed', 'other')
                     ),
  cancel_note        text,

  constraint bookings_end_after_start check (end_at > start_at),
  -- Hotel stays need a room; baths never have one
  constraint bookings_room_matches_kind check (
    (kind = 'hotel' and room_id is not null) or (kind = 'bath' and room_id is null)
  ),
  -- A cancelled booking must say when and why; other bookings must not.
  -- (Restoring a booking clears these again.)
  constraint bookings_cancel_fields check (
    (status = 'cancelled' and cancelled_at is not null and cancel_reason is not null)
    or (status <> 'cancelled' and cancelled_at is null and cancelled_by is null
        and cancel_reason is null and cancel_note is null)
  ),
  -- NO DOUBLE BOOKING: two active hotel stays in the same room may not
  -- overlap in time. '[)' means a stay ending at 12:00 and the next one
  -- starting at 12:00 do not clash. Cancelled and checked-out stays are
  -- left out, so the room is free again straight away.
  constraint bookings_no_room_overlap exclude using gist (
    room_id with =,
    tstzrange(start_at, end_at, '[)') with &&
  ) where (room_id is not null and status in ('pending', 'confirmed', 'in_progress'))
);

create index bookings_start_at_idx     on public.bookings (start_at);
create index bookings_pet_id_idx       on public.bookings (pet_id);
create index bookings_customer_id_idx  on public.bookings (customer_id);
create index bookings_staff_start_idx  on public.bookings (staff_id, start_at);
-- Helps the hourly WhatsApp reminder job find bookings still to remind
create index bookings_reminder_due_idx on public.bookings (start_at)
  where whatsapp_reminder and reminder_sent_at is null and status in ('pending', 'confirmed');

-- ---------------------------------------------------------------------
-- booking_addons: extras on a booking (price copied at booking time,
-- so later price changes do not change old bookings).
-- ---------------------------------------------------------------------
create table public.booking_addons (
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  service_id  uuid not null references public.services (id) on delete restrict,
  price       numeric(10, 2) not null check (price >= 0),
  primary key (booking_id, service_id)
);

-- ---------------------------------------------------------------------
-- invoices and invoice_lines: what the customer paid at checkout.
-- ---------------------------------------------------------------------
create table public.invoices (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid references public.bookings (id) on delete restrict,
  customer_id     uuid not null references public.customers (id) on delete restrict,
  subtotal        numeric(10, 2) not null check (subtotal >= 0),
  discount        numeric(10, 2) not null default 0 check (discount >= 0),
  total           numeric(10, 2) not null check (total >= 0),
  payment_method  text not null check (payment_method in ('cash', 'card', 'duitnow_qr', 'tng')),
  paid_at         timestamptz not null default now(),
  created_by      uuid references public.staff (id) on delete restrict,
  created_at      timestamptz not null default now(),
  constraint invoices_total_adds_up check (total = subtotal - discount)
);

create index invoices_customer_id_idx on public.invoices (customer_id);
create index invoices_booking_id_idx  on public.invoices (booking_id);

create table public.invoice_lines (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices (id) on delete cascade,
  description  text not null,
  qty          numeric(10, 2) not null default 1 check (qty > 0),
  unit_price   numeric(10, 2) not null check (unit_price >= 0),
  amount       numeric(10, 2) not null check (amount >= 0)
);

create index invoice_lines_invoice_id_idx on public.invoice_lines (invoice_id);

-- ---------------------------------------------------------------------
-- settings: shop details, opening hours, check-in/out times, etc.
-- One row per setting, the value is JSON.
-- ---------------------------------------------------------------------
create table public.settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- message_log: every WhatsApp message the app tries to send.
-- ---------------------------------------------------------------------
create table public.message_log (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid references public.bookings (id) on delete restrict,
  to_phone    text not null,
  template    text not null,
  status      text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  error       text,
  sent_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index message_log_booking_id_idx on public.message_log (booking_id);
create index message_log_failed_idx     on public.message_log (created_at) where status = 'failed';

commit;
