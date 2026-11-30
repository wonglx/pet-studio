-- =====================================================================
-- Joey's Pet Studio — more Bath types and Hotel room types
--
-- Run this after 20261129000010_stock.sql.
--
-- What it adds:
--   * Bath: more than one bath per size (e.g. "Bath + Haircut · Small").
--     Each has its own name, price and minutes, and can be switched on/off.
--     A bath booking remembers WHICH bath was chosen (bath_service_id).
--   * Hotel: the owner can add new room types (e.g. "Deluxe · Medium"),
--     rename them, change the price and switch them on/off.
--     "code" now means "for which pet size" and no longer has to be unique.
--   * Old bookings keep their saved price; nothing is deleted.
-- =====================================================================

begin;

-- 1. Bath: allow several baths per size --------------------------------
drop index if exists public.services_one_bath_per_size;

alter table public.bookings
  add column bath_service_id uuid references public.services (id) on delete restrict;

-- Old bath bookings: remember the bath for the pet's size
update public.bookings b set bath_service_id = (
  select s.id from public.services s
  join public.pets p on p.id = b.pet_id
  where s.kind = 'bath' and s.size = p.size
  order by s.active desc, s.price
  limit 1
)
where b.kind = 'bath' and b.bath_service_id is null;

-- 2. Hotel: more room types ---------------------------------------------
alter table public.room_types drop constraint if exists room_types_code_key;
alter table public.room_types add column active boolean not null default true;

grant insert on public.room_types to authenticated;
create policy "Owner can add room types" on public.room_types for insert to authenticated
  with check ((select public.is_owner()));

-- 3. Price helper now knows which bath ------------------------------------
drop function public.create_booking(uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean);
drop function public.update_booking(uuid, uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean);
drop function public.booking_base_price(text, text, uuid, integer);

-- Which bath to use: the one chosen, or else the cheapest active bath for the size
create function public.pick_bath(p_bath_service_id uuid, p_pet_size text)
returns uuid
language sql stable
set search_path = ''
as $$
  select coalesce(
    (select s.id from public.services s where s.id = p_bath_service_id and s.kind = 'bath'),
    (select s.id from public.services s
      where s.kind = 'bath' and s.active and s.size = p_pet_size
      order by s.price limit 1))
$$;

create function public.booking_base_price(p_kind text, p_bath_service_id uuid, p_room_id uuid, p_nights integer)
returns numeric
language sql stable
set search_path = ''
as $$
  select coalesce(
    case
      when p_kind = 'bath' then
        (select s.price from public.services s where s.id = p_bath_service_id)
      else
        (select rt.price_per_night * greatest(coalesce(p_nights, 1), 1)
          from public.rooms r join public.room_types rt on rt.id = r.room_type_id
          where r.id = p_room_id)
    end, 0)
$$;

-- 4. Create a booking (now with the chosen bath) ---------------------------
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
  p_whatsapp_reminder boolean,
  p_bath_service_id   uuid default null
)
returns uuid
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  v_staff uuid := public.current_staff_id();
  v_pet   public.pets%rowtype;
  v_bath  uuid;
  v_id    uuid;
begin
  if v_staff is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;

  select * into v_pet from public.pets where id = p_pet_id;
  if not found then
    raise exception 'Pet not found' using errcode = 'P0002';
  end if;

  if p_kind = 'bath' then
    if p_bath_service_id is not null and not exists (
      select 1 from public.services s where s.id = p_bath_service_id and s.kind = 'bath' and s.active
    ) then
      raise exception 'That bath is switched off. Choose another bath' using errcode = 'P0001';
    end if;
    v_bath := public.pick_bath(p_bath_service_id, v_pet.size);
    if v_bath is null then
      raise exception 'There is no bath price for this pet size. Add one in Settings' using errcode = 'P0001';
    end if;
  end if;

  insert into public.bookings (
    pet_id, customer_id, kind, staff_id, room_id, start_at, end_at, status,
    tag_color, notes, whatsapp_reminder, created_by, base_price, nights, bath_service_id
  ) values (
    v_pet.id, v_pet.customer_id, p_kind, p_staff_id,
    case when p_kind = 'hotel' then p_room_id end,
    p_start_at, p_end_at, 'confirmed',
    p_tag_color::public.tag_color, nullif(trim(p_notes), ''), coalesce(p_whatsapp_reminder, true), v_staff,
    public.booking_base_price(p_kind, v_bath, p_room_id, p_nights),
    case when p_kind = 'hotel' then greatest(coalesce(p_nights, 1), 1) end,
    v_bath
  )
  returning id into v_id;

  insert into public.booking_addons (booking_id, service_id, price)
    select v_id, s.id, s.price
    from public.services s
    where s.id = any (coalesce(p_addon_ids, '{}')) and s.kind = 'addon' and s.active;

  return v_id;
end
$$;

-- 5. Edit a booking -------------------------------------------------------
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
  p_whatsapp_reminder boolean,
  p_bath_service_id   uuid default null
)
returns uuid
language plpgsql volatile security invoker
set search_path = ''
as $$
declare
  v_old  public.bookings%rowtype;
  v_pet  public.pets%rowtype;
  v_bath uuid;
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

  if p_kind = 'bath' then
    -- A bath that is switched off may stay on a booking that already had it
    if p_bath_service_id is not null and p_bath_service_id is distinct from v_old.bath_service_id and not exists (
      select 1 from public.services s where s.id = p_bath_service_id and s.kind = 'bath' and s.active
    ) then
      raise exception 'That bath is switched off. Choose another bath' using errcode = 'P0001';
    end if;
    v_bath := public.pick_bath(p_bath_service_id, v_pet.size);
    if v_bath is null then
      raise exception 'There is no bath price for this pet size. Add one in Settings' using errcode = 'P0001';
    end if;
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
    base_price        = public.booking_base_price(p_kind, v_bath, p_room_id, p_nights),
    nights            = case when p_kind = 'hotel' then greatest(coalesce(p_nights, 1), 1) end,
    bath_service_id   = v_bath
  where id = p_id;

  delete from public.booking_addons where booking_id = p_id;
  insert into public.booking_addons (booking_id, service_id, price)
    select p_id, s.id, s.price
    from public.services s
    where s.id = any (coalesce(p_addon_ids, '{}')) and s.kind = 'addon' and s.active;

  return p_id;
end
$$;

-- 6. Who may call these: signed-in app only ----------------------------------
revoke execute on function
  public.pick_bath(uuid, text),
  public.booking_base_price(text, uuid, uuid, integer),
  public.create_booking(uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean, uuid),
  public.update_booking(uuid, uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean, uuid)
  from public, anon;
grant execute on function
  public.pick_bath(uuid, text),
  public.booking_base_price(text, uuid, uuid, integer),
  public.create_booking(uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean, uuid),
  public.update_booking(uuid, uuid, text, uuid, uuid, timestamptz, timestamptz, integer, uuid[], text, text, boolean, uuid)
  to authenticated;

-- Tell the API about the new column and functions straight away
notify pgrst, 'reload schema';

commit;
