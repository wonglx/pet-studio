-- =====================================================================
-- Joey's Pet Studio — TABLE PERMISSIONS for the signed-in app
--
-- Run this after the PIN-only file (20261128000004_pin_only.sql).
--
-- Why: newer Supabase projects do not automatically let signed-in users
-- use new tables. The PIN worked (its functions had permission), but
-- reading customers failed with "permission denied for table customers".
--
-- This file says exactly what the signed-in app may do with each table.
-- The row rules from before still apply on top (a PIN must be unlocked),
-- and visitors who are not signed in still get nothing.
-- =====================================================================

begin;

grant usage on schema public to authenticated;
grant usage on type public.tag_color to authenticated;

-- Start clean, then grant only what the app needs
revoke all on all tables in schema public from anon, authenticated;

-- Day-to-day records: read, add, edit (never delete; bookings are cancelled instead)
grant select, insert, update on public.customers, public.pets, public.bookings to authenticated;

-- Add-ons on a booking can be removed while editing it
grant select, insert, delete on public.booking_addons to authenticated;

-- Payments: once recorded, never edited or deleted from the app
grant select, insert on public.invoices, public.invoice_lines to authenticated;

-- Shop setup and the WhatsApp log: read only for now (owner editing comes in step 8)
grant select on public.room_types, public.rooms, public.services, public.settings, public.message_log
  to authenticated;

-- Staff: names and roles only, never the PIN hash
grant select (id, name, role, active, created_at) on public.staff to authenticated;

-- staff_sessions and pin_attempts: no access at all (only the PIN functions use them)

commit;

-- ---------------------------------------------------------------------
-- Check: this table should appear under "Results" after you press Run.
-- Expected (11 rows):
--   booking_addons  DELETE, INSERT, SELECT
--   bookings        INSERT, SELECT, UPDATE
--   customers       INSERT, SELECT, UPDATE
--   invoice_lines   INSERT, SELECT
--   invoices        INSERT, SELECT
--   message_log     SELECT
--   pets            INSERT, SELECT, UPDATE
--   room_types      SELECT
--   rooms           SELECT
--   services        SELECT
--   settings        SELECT
-- (staff is not listed here: it has column-level permission only)
-- ---------------------------------------------------------------------
select table_name, string_agg(privilege_type, ', ' order by privilege_type) as signed_in_app_can
from information_schema.role_table_grants
where grantee = 'authenticated' and table_schema = 'public'
group by table_name
order by table_name;
