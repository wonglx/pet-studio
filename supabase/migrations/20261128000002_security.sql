-- =====================================================================
-- Joey's Pet Studio — step 2, file 2 of 3: SECURITY (Row Level Security)
--
-- Run this after file 1 (tables).
--
-- How Supabase security works, in short:
--   * "anon"          = anyone on the internet who is NOT signed in
--   * "authenticated" = someone signed in (our shop iPad)
--   * The Edge Functions (WhatsApp reminders) use the secret service key,
--     which skips these rules. That key never goes into the app.
--
-- With Row Level Security (RLS) on, a table answers NOBODY unless a
-- policy below allows it. So:
--   * Not signed in: nothing at all.
--   * Signed in: read and write customers, pets, bookings, payments,
--     but never DELETE them (bookings are cancelled, not deleted).
--   * Prices, rooms, settings: read only for now. Owner-only editing is
--     added in step 8, once the PIN login (step 3) knows who the owner is.
-- =====================================================================

begin;

-- 1. Turn on RLS for every table ---------------------------------------
alter table public.staff           enable row level security;
alter table public.customers       enable row level security;
alter table public.pets            enable row level security;
alter table public.room_types      enable row level security;
alter table public.rooms           enable row level security;
alter table public.services        enable row level security;
alter table public.bookings        enable row level security;
alter table public.booking_addons  enable row level security;
alter table public.invoices        enable row level security;
alter table public.invoice_lines   enable row level security;
alter table public.settings        enable row level security;
alter table public.message_log     enable row level security;

-- 2. Not-signed-in visitors get no table access at all ----------------
revoke all on all tables in schema public from anon;

-- 3. Staff: the app may see names and roles, NEVER the PIN hash -------
-- (Column-level permission: pin_hash is simply not readable by the app.
--  Checking a PIN will be done inside the database in step 3.)
revoke all on public.staff from authenticated;
grant select (id, name, role, active, created_at) on public.staff to authenticated;

create policy "Signed-in users can see staff"
  on public.staff for select to authenticated
  using (true);

-- 4. Day-to-day records: read, add, edit. No delete. ------------------
create policy "Signed-in users can read customers"
  on public.customers for select to authenticated using (true);
create policy "Signed-in users can add customers"
  on public.customers for insert to authenticated with check (true);
create policy "Signed-in users can edit customers"
  on public.customers for update to authenticated using (true) with check (true);

create policy "Signed-in users can read pets"
  on public.pets for select to authenticated using (true);
create policy "Signed-in users can add pets"
  on public.pets for insert to authenticated with check (true);
create policy "Signed-in users can edit pets"
  on public.pets for update to authenticated using (true) with check (true);

create policy "Signed-in users can read bookings"
  on public.bookings for select to authenticated using (true);
create policy "Signed-in users can add bookings"
  on public.bookings for insert to authenticated with check (true);
create policy "Signed-in users can edit bookings"
  on public.bookings for update to authenticated using (true) with check (true);

-- Add-ons can be removed while a booking is being edited
create policy "Signed-in users can read booking add-ons"
  on public.booking_addons for select to authenticated using (true);
create policy "Signed-in users can add booking add-ons"
  on public.booking_addons for insert to authenticated with check (true);
create policy "Signed-in users can remove booking add-ons"
  on public.booking_addons for delete to authenticated using (true);

-- Payments: once recorded, they are never edited or deleted from the app
create policy "Signed-in users can read invoices"
  on public.invoices for select to authenticated using (true);
create policy "Signed-in users can record invoices"
  on public.invoices for insert to authenticated with check (true);

create policy "Signed-in users can read invoice lines"
  on public.invoice_lines for select to authenticated using (true);
create policy "Signed-in users can record invoice lines"
  on public.invoice_lines for insert to authenticated with check (true);

-- 5. Shop setup: read only (owner editing comes in step 8) ------------
create policy "Signed-in users can read room types"
  on public.room_types for select to authenticated using (true);
create policy "Signed-in users can read rooms"
  on public.rooms for select to authenticated using (true);
create policy "Signed-in users can read services"
  on public.services for select to authenticated using (true);
create policy "Signed-in users can read settings"
  on public.settings for select to authenticated using (true);

-- 6. WhatsApp log: the app only reads it (Edge Functions write it) ----
create policy "Signed-in users can read the message log"
  on public.message_log for select to authenticated using (true);

commit;
