-- =====================================================================
-- Joey's Pet Studio — step 5: BOOKINGS (create, edit, cancel, restore)
--
-- Run this after 20261128000005_table_permissions.sql.
--
-- What it adds:
--   * bookings.base_price and bookings.nights: the price is worked out and
--     saved when the booking is made, so later price changes in Settings
--     do not change old bookings.
--   * create_booking / update_booking: save a booking and its add-ons in
--     one go (all or nothing). The database works out the price itself
--     from the price list, so it always matches.
--   * cancel_booking: never deletes. Saves who, when and why. The room is
--     free again at once. Can queue a "booking cancelled" WhatsApp message
--     (sent once WhatsApp is set up, step 9).
--   * restore_booking: owner only, and only if the room is still free.
-- =====================================================================

begin;

-- 1. Price saved on each booking ----------------------------------------
alter table public.bookings
  add column base_price numeric(10, 2) not null default 0 check (base_price >= 0),
  add column nights integer check (nights > 0);   -- hotel only: nights charged

-- 2. Price helper ----------------------------------------------------------
-- Bath: price for the pet's size. Hotel: room type price x nights.
create function public.booking_base_price(p_kind text, p_pet_size text, p_room_id uuid, p_nights integer)
returns numeric
language sql stable
set search_path = ''
as $$
  select coalesce(
    case
      when p_kind = 'bath' then
        (select s.price from public.services s
          where s.kind = 'bath' and s.active and s.size = p_pet_size limit 1)
      else
        (select rt.price_per_night * greatest(coalesce(p_nights, 1), 1)
          from public.rooms r join public.room_types rt on rt.id = r.room_type_id
          where r.id = p_room_id)
    end, 0)
$$;

-- 3. Create a booking ------------------------------------------------------
-- Runs with the app's own permissions ("security invoker"), so all the
-- normal rules apply (PIN unlocked, no double booking, etc.).
create function public.create_booking(
  p_pet_id            uuid,
  p_kind              text,
  p_staff_id          uuid,
  p_room_id           uuid,
  p_start_at          timestamptz,
  p_end_at            timestamptz,
  p_nights            integer,
  p_addon_ids         uuid[],
  p_tag_color         text,
  p_notes             text,
  p_whatsapp_reminder boolean
)
returns uuid
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  v_staff uuid := public.current_staff_id();
  v_pet   public.pets%rowtype;
  v_id    uuid;
begin
  if v_staff is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;

  select * into v_pet from public.pets where id = p_pet_id;
  if not found then
    raise exception 'Pet not found' using errcode = 'P0002';
  end if;

  insert into public.bookings (
    pet_id, customer_id, kind, staff_id, room_id, start_at, end_at, status,
    tag_color, notes, whatsapp_reminder, created_by, base_price, nights
  ) values (
    v_pet.id, v_pet.customer_id, p_kind, p_staff_id,
    case when p_kind = 'hotel' then p_room_id end,
    p_start_at, p_end_at, 'confirmed',
    p_tag_color::public.tag_color, nullif(trim(p_notes), ''), coalesce(p_whatsapp_reminder, true), v_staff,
    public.booking_base_price(p_kind, v_pet.size, p_room_id, p_nights),
    case when p_kind = 'hotel' then greatest(coalesce(p_nights, 1), 1) end
  )
  returning id into v_id;

  insert into public.booking_addons (booking_id, service_id, price)
    select v_id, s.id, s.price
    from public.services s
    where s.id = any (coalesce(p_addon_ids, '{}')) and s.kind = 'addon' and s.active;

  return v_id;
end
$$;

-- 4. Edit a booking ----------------------------------------------------------
-- Same fields as create. Moving the booking to a new time resets the
-- WhatsApp reminder so a new one is sent.
create function public.update_booking(
  p_id                uuid,
  p_pet_id            uuid,
  p_kind              text,
  p_staff_id          uuid,
  p_room_id           uuid,
  p_start_at          timestamptz,
  p_end_at            timestamptz,
  p_nights            integer,
  p_addon_ids         uuid[],
  p_tag_color         text,
  p_notes             text,
  p_whatsapp_reminder boolean
)
returns uuid
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  v_old public.bookings%rowtype;
  v_pet public.pets%rowtype;
begin
  if public.current_staff_id() is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;

  select * into v_old from public.bookings where id = p_id;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if v_old.status in ('cancelled', 'checked_out') then
    raise exception 'This booking can no longer be changed' using errcode = 'P0001';
  end if;

  select * into v_pet from public.pets where id = p_pet_id;
  if not found then
    raise exception 'Pet not found' using errcode = 'P0002';
  end if;

  update public.bookings set
    pet_id            = v_pet.id,
    customer_id       = v_pet.customer_id,
    kind              = p_kind,
    staff_id          = p_staff_id,
    room_id           = case when p_kind = 'hotel' then p_room_id end,
    start_at          = p_start_at,
    end_at            = p_end_at,
    tag_color         = p_tag_color::public.tag_color,
    notes             = nullif(trim(p_notes), ''),
    whatsapp_reminder = coalesce(p_whatsapp_reminder, true),
    reminder_sent_at  = case when p_start_at = v_old.start_at then v_old.reminder_sent_at end,
    base_price        = public.booking_base_price(p_kind, v_pet.size, p_room_id, p_nights),
    nights            = case when p_kind = 'hotel' then greatest(coalesce(p_nights, 1), 1) end
  where id = p_id;

  delete from public.booking_addons where booking_id = p_id;
  insert into public.booking_addons (booking_id, service_id, price)
    select p_id, s.id, s.price
    from public.services s
    where s.id = any (coalesce(p_addon_ids, '{}')) and s.kind = 'addon' and s.active;

  return p_id;
end
$$;

-- 5. Cancel a booking (never deletes) ---------------------------------------
-- "security definer" so it can also queue the WhatsApp message (the app
-- itself cannot write to message_log); it checks the PIN itself.
create function public.cancel_booking(p_id uuid, p_reason text, p_note text, p_notify boolean)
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
  if v_booking.status not in ('pending', 'confirmed', 'in_progress') then
    raise exception 'Only bookings that are not finished can be cancelled' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.invoices where booking_id = p_id) then
    raise exception 'This booking is already paid' using errcode = 'P0001';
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

-- 6. Restore a cancelled booking (owner only) --------------------------------
-- If the room has been booked by someone else meanwhile, the "no double
-- booking" rule refuses it.
create function public.restore_booking(p_id uuid)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the owner can restore a booking' using errcode = '42501';
  end if;

  update public.bookings set
    status        = 'confirmed',
    cancelled_at  = null,
    cancelled_by  = null,
    cancel_reason = null,
    cancel_note   = null
  where id = p_id and status = 'cancelled';

  if not found then
    raise exception 'This booking is not cancelled' using errcode = 'P0001';
  end if;
end
$$;

-- 7. Who may call these: signed-in app only ----------------------------------
revoke execute on function
  public.booking_base_price(text, text, uuid, integer),
  public.create_booking(uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean),
  public.update_booking(uuid, uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean),
  public.cancel_booking(uuid, text, text, boolean),
  public.restore_booking(uuid)
  from public, anon;
grant execute on function
  public.booking_base_price(text, text, uuid, integer),
  public.create_booking(uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean),
  public.update_booking(uuid, uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean),
  public.cancel_booking(uuid, text, text, boolean),
  public.restore_booking(uuid)
  to authenticated;

commit;
