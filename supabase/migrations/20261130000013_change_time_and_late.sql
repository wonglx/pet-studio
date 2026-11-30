-- =====================================================================
-- Joey's Pet Studio: change the time of a booking that already started,
-- and "Customer late".
--
-- Run this after 20261130000012_refunds.sql.
--
-- What it adds:
--   * New cancel reason 'customer_late'.
--   * bookings.original_start_at / original_end_at: the time the booking
--     had before it was first moved (so staff see "Moved from 14:00").
--     moved_at, moved_by, move_reason: last move, who and why.
--   * change_booking_time: move a bath (keeps its length) or change a
--     hotel stay's dates. A started bath goes back to 'confirmed'. A stay
--     that is checked in keeps its check-in time; the nights and price are
--     worked out again. The "no double booking" rule still applies.
--   * cancel_booking: a bath marked Done but not paid can now be cancelled
--     too (paid bookings still can't; use a refund).
-- =====================================================================

begin;

-- 1. Reasons and "moved" columns ----------------------------------------
alter table public.bookings drop constraint if exists bookings_cancel_reason_check;
alter table public.bookings add constraint bookings_cancel_reason_check check (
  cancel_reason in ('customer_late', 'customer_asked', 'no_show', 'pet_unwell', 'shop_closed', 'other')
);

alter table public.bookings
  add column original_start_at timestamptz,
  add column original_end_at   timestamptz,
  add column moved_at          timestamptz,
  add column moved_by          uuid references public.staff (id) on delete restrict,
  add column move_reason       text check (move_reason in ('customer_late', 'customer_asked', 'shop', 'other'));

-- 2. Change the time ---------------------------------------------------------
-- "security invoker": the normal table rules apply (PIN unlocked, RLS,
-- no double booking in a room).
create function public.change_booking_time(
  p_id       uuid,
  p_start_at timestamptz,
  p_end_at   timestamptz,
  p_nights   integer,
  p_reason   text
)
returns void
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  v_staff uuid := public.current_staff_id();
  v_old   public.bookings%rowtype;
begin
  if v_staff is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;

  select * into v_old from public.bookings where id = p_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if v_old.status not in ('pending', 'confirmed', 'in_progress') then
    raise exception 'Only bookings that are not finished can be moved' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.invoices where booking_id = p_id) then
    raise exception 'This booking is already paid' using errcode = 'P0001';
  end if;
  if p_end_at <= p_start_at then
    raise exception 'The end must be after the start' using errcode = 'P0001';
  end if;
  if v_old.kind = 'hotel' and v_old.status = 'in_progress' and p_start_at <> v_old.start_at then
    raise exception 'The pet is already checked in, so only the check-out can change' using errcode = 'P0001';
  end if;
  if p_reason is not null and p_reason not in ('customer_late', 'customer_asked', 'shop', 'other') then
    raise exception 'Unknown reason' using errcode = 'P0001';
  end if;

  update public.bookings set
    start_at          = p_start_at,
    end_at            = p_end_at,
    original_start_at = coalesce(v_old.original_start_at, v_old.start_at),
    original_end_at   = coalesce(v_old.original_end_at, v_old.end_at),
    moved_at          = now(),
    moved_by          = v_staff,
    move_reason       = coalesce(p_reason, 'other'),
    -- A bath that was started goes back to "confirmed" until it starts again
    status            = case when v_old.kind = 'bath' and v_old.status = 'in_progress' then 'confirmed' else v_old.status end,
    reminder_sent_at  = case when p_start_at = v_old.start_at then v_old.reminder_sent_at end,
    nights            = case when v_old.kind = 'hotel' then greatest(coalesce(p_nights, v_old.nights, 1), 1) end,
    base_price        = case
                          when v_old.kind = 'hotel' then
                            public.booking_base_price('hotel', null, v_old.room_id, greatest(coalesce(p_nights, v_old.nights, 1), 1))
                          else v_old.base_price
                        end
  where id = p_id;
end
$$;

-- 3. Cancel: also a bath that is Done but not paid --------------------------
create or replace function public.cancel_booking(p_id uuid, p_reason text, p_note text, p_notify boolean)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_staff   uuid := public.current_staff_id();
  v_booking public.bookings%rowtype;
  v_phone   text;
begin
  if v_staff is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;

  select * into v_booking from public.bookings where id = p_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if v_booking.status not in ('pending', 'confirmed', 'in_progress', 'done') then
    raise exception 'Only bookings that are not finished can be cancelled' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.invoices where booking_id = p_id) then
    raise exception 'This booking is already paid. Use a refund instead' using errcode = 'P0001';
  end if;

  update public.bookings set
    status        = 'cancelled',
    cancelled_at  = now(),
    cancelled_by  = v_staff,
    cancel_reason = p_reason,
    cancel_note   = nullif(trim(p_note), '')
  where id = p_id;

  if coalesce(p_notify, false) then
    select c.phone_e164 into v_phone from public.customers c where c.id = v_booking.customer_id;
    insert into public.message_log (booking_id, to_phone, template, status)
      values (p_id, v_phone, 'booking_cancelled', 'queued');
  end if;
end
$$;

-- 4. Who may call it: signed-in app only ------------------------------------
revoke execute on function public.change_booking_time(uuid, timestamptz, timestamptz, integer, text) from public, anon;
grant execute on function public.change_booking_time(uuid, timestamptz, timestamptz, integer, text) to authenticated;
revoke execute on function public.cancel_booking(uuid, text, text, boolean) from public, anon;
grant execute on function public.cancel_booking(uuid, text, text, boolean) to authenticated;

notify pgrst, 'reload schema';

commit;
