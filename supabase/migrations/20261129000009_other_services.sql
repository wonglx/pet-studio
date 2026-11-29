-- =====================================================================
-- Joey's Pet Studio — OTHER SERVICES
--
-- Run this after 20261128000008_settings.sql.
--
-- Adds a new kind of service, "other", for extra services that are not a
-- bath, add-on or product. The owner adds them in Settings > Services &
-- Prices > Other services, and staff pick them in Checkout under
-- "Other services". Nothing existing is changed or deleted.
-- =====================================================================

begin;

alter table public.services drop constraint services_kind_check;
alter table public.services add constraint services_kind_check
  check (kind in ('bath', 'addon', 'product', 'other'));

commit;
