-- =====================================================================
-- Joey's Pet Studio: change or extend a hotel stay at any time,
-- also after it was paid / checked out.
--
-- Run this after 20261130000015_checkout_discount.sql.
--
-- What it adds:
--   * bookings.paid_nights: how many nights of a hotel stay are paid.
--   * change_booking_time: hotel stays can now be changed after they are
--     paid (status "Checked out"). The check-out date AND time can change;
--     the check-in can change until the pet is checked in. If a paid stay
--     gets longer, it goes back to "Checked in" and the extra nights are
--     paid at Checkout on a second receipt. The first receipt never changes.
--     The room still can't overlap another pet's stay.
--   * record_payment: a hotel stay that is already paid can be paid again,
--     but only for the extra nights (nights > paid_nights).
-- =====================================================================

begin;

-- 1. Paid nights ------------------------------------------------------------
alter table public.bookings add column paid_nights integer check (paid_nights >= 0);

-- Stays paid before today: all their nights were paid
update public.bookings b set paid_nights = b.nights
  where b.kind = 'hotel' and exists (select 1 from public.invoices i where i.booking_id = b.id);

-- A stay can now have more than one receipt (the extra nights)
drop index if exists public.invoices_one_per_booking;

-- 2. Change the time ---------------------------------------------------------
create or replace function public.change_booking_time(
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
  v_staff  uuid := public.current_staff_id();
  v_old    public.bookings%rowtype;
  v_paid   boolean;
  v_nights integer;
  v_status text;
begin
  if v_staff is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;

  select * into v_old from public.bookings where id = p_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  v_paid := exists (select 1 from public.invoices where booking_id = p_id);

  if v_old.kind = 'hotel' then
    if v_old.status not in ('pending', 'confirmed', 'in_progress', 'checked_out') then
      raise exception 'This stay is cancelled' using errcode = 'P0001';
    end if;
    -- Once the pet has arrived (checked in, or paid), only the check-out can change
    if (v_old.status in ('in_progress', 'checked_out') or v_paid) and p_start_at <> v_old.start_at then
      raise exception 'The pet is already checked in, so only the check-out can change' using errcode = 'P0001';
    end if;
  else
    if v_old.status not in ('pending', 'confirmed', 'in_progress') then
      raise exception 'Only bookings that are not finished can be moved' using errcode = 'P0001';
    end if;
    if v_paid then
      raise exception 'This booking is already paid' using errcode = 'P0001';
    end if;
  end if;
  if p_end_at <= p_start_at then
    raise exception 'The end must be after the start' using errcode = 'P0001';
  end if;
  if p_reason is not null and p_reason not in ('customer_late', 'customer_asked', 'shop', 'other') then
    raise exception 'Unknown reason' using errcode = 'P0001';
  end if;

  v_nights := case when v_old.kind = 'hotel' then greatest(coalesce(p_nights, v_old.nights, 1), 1) end;

  -- Status after the change
  v_status := case
    -- A bath that was started goes back to "confirmed" until it starts again
    when v_old.kind = 'bath' and v_old.status = 'in_progress' then 'confirmed'
    -- A paid stay that gets longer: the pet is staying, so it is checked in again
    when v_old.kind = 'hotel' and v_old.status = 'checked_out' and p_end_at > v_old.end_at then 'in_progress'
    else v_old.status
  end;

  -- No double booking in the room. (Checked-out stays are not covered by
  -- the room rule in the table, so check here too.)
  if v_old.kind = 'hotel' and v_old.room_id is not null and exists (
    select 1 from public.bookings o
    where o.room_id = v_old.room_id and o.id <> p_id
      and o.status in ('pending', 'confirmed', 'in_progress')
      and tstzrange(o.start_at, o.end_at, '[)') && tstzrange(p_start_at, p_end_at, '[)')
  ) then
    raise exception 'That room is booked by another pet then. Choose an earlier check-out' using errcode = 'P0001';
  end if;

  update public.bookings set
    start_at          = p_start_at,
    end_at            = p_end_at,
    original_start_at = coalesce(v_old.original_start_at, v_old.start_at),
    original_end_at   = coalesce(v_old.original_end_at, v_old.end_at),
    moved_at          = now(),
    moved_by          = v_staff,
    move_reason       = coalesce(p_reason, 'other'),
    status            = v_status,
    reminder_sent_at  = case when p_start_at = v_old.start_at then v_old.reminder_sent_at end,
    nights            = v_nights,
    base_price        = case
                          when v_old.kind = 'hotel' then public.booking_base_price('hotel', null, v_old.room_id, v_nights)
                          else v_old.base_price
                        end
  where id = p_id;
end
$$;

-- 3. Pay: the extra nights of a stay that is already paid --------------------
create or replace function public.record_payment(
  p_booking_id     uuid,
  p_customer_id    uuid,
  p_lines          jsonb,
  p_payment_method text,
  p_send_receipt   boolean,
  p_walkin_name    text default null,
  p_walkin_phone   text default null,
  p_extra_percent  numeric default null,
  p_extra_amount   numeric default null
)
returns uuid
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_staff     uuid := public.current_staff_id();
  v_booking   public.bookings%rowtype;
  v_customer  public.customers%rowtype;
  v_customer_id uuid := p_customer_id;
  v_subtotal  numeric(10, 2);
  v_percent   numeric;
  v_discount  numeric(10, 2);
  v_extra     numeric(10, 2) := 0;
  v_extra_label text;
  v_invoice   uuid;
  v_line      record;
  v_need      integer;
  v_have      integer;
  v_take      integer;
  v_batch     record;
  v_walkin_name text;
  v_phone     text := nullif(trim(coalesce(p_walkin_phone, '')), '');
begin
  if v_staff is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;

  if p_booking_id is not null then
    select * into v_booking from public.bookings where id = p_booking_id for update;
    if not found then
      raise exception 'Booking not found' using errcode = 'P0002';
    end if;
    if v_booking.status = 'cancelled' then
      raise exception 'This booking is cancelled' using errcode = 'P0001';
    end if;
    -- Already paid: only the extra nights of a longer hotel stay
    if exists (select 1 from public.invoices where booking_id = p_booking_id)
       and not (v_booking.kind = 'hotel' and coalesce(v_booking.nights, 0) > coalesce(v_booking.paid_nights, v_booking.nights, 0)) then
      raise exception 'This booking is already paid' using errcode = 'P0001';
    end if;
    v_customer_id := v_booking.customer_id;
  end if;

  -- Walk-in (no booking, no customer chosen)
  if p_booking_id is null and v_customer_id is null then
    if v_phone is not null then
      -- A phone was given: use that customer, or save a new one
      if v_phone !~ '^\+[1-9][0-9]{7,14}$' then
        raise exception 'Check the phone number' using errcode = 'P0001';
      end if;
      select id into v_customer_id from public.customers where phone_e164 = v_phone;
      if not found then
        insert into public.customers (name, phone_e164)
          values (coalesce(nullif(trim(p_walkin_name), ''), 'Walk-in customer'), v_phone)
          returning id into v_customer_id;
      end if;
    else
      -- No phone: the shared "Walk-in" customer; the typed name goes on the invoice
      select id into v_customer_id from public.customers where is_walkin;
      v_walkin_name := nullif(trim(p_walkin_name), '');
    end if;
  end if;

  select * into v_customer from public.customers where id = v_customer_id;
  if not found then
    raise exception 'Customer not found' using errcode = 'P0002';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one item' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_lines) l
    where coalesce(trim(l ->> 'description'), '') = ''
       or coalesce((l ->> 'qty')::numeric, 0) <= 0
       or coalesce((l ->> 'unit_price')::numeric, -1) < 0
  ) then
    raise exception 'Check the items on the bill' using errcode = 'P0001';
  end if;

  select round(sum(round((l ->> 'qty')::numeric * (l ->> 'unit_price')::numeric, 2)), 2)
    into v_subtotal
    from jsonb_array_elements(p_lines) l;

  select coalesce((s.value ->> v_customer.member_level)::numeric, 0)
    into v_percent
    from public.settings s where s.key = 'member_discounts';
  v_discount := round(v_subtotal * coalesce(v_percent, 0) / 100, 2);

  -- Extra discount given at the counter: a % of what is left after the
  -- member discount, or a ringgit amount (never more than the bill)
  if p_extra_percent is not null and p_extra_amount is not null then
    raise exception 'Choose a %% or a ringgit discount, not both' using errcode = 'P0001';
  end if;
  if p_extra_percent is not null then
    if p_extra_percent <= 0 or p_extra_percent > 100 then
      raise exception 'The discount must be more than 0 and at most 100 %%' using errcode = 'P0001';
    end if;
    v_extra := round((v_subtotal - v_discount) * p_extra_percent / 100, 2);
    v_extra_label := trim_scale(p_extra_percent)::text || '%';
  elsif p_extra_amount is not null then
    if p_extra_amount <= 0 then
      raise exception 'The discount must be more than RM 0' using errcode = 'P0001';
    end if;
    if round(p_extra_amount, 2) > v_subtotal - v_discount then
      raise exception 'The discount is more than the bill' using errcode = 'P0001';
    end if;
    v_extra := round(p_extra_amount, 2);
  end if;

  insert into public.invoices (booking_id, customer_id, walkin_name, subtotal, discount, extra_discount, extra_discount_label,
                               total, payment_method, created_by)
    values (p_booking_id, v_customer.id, v_walkin_name, v_subtotal, v_discount + v_extra, v_extra, v_extra_label,
            v_subtotal - v_discount - v_extra, p_payment_method, v_staff)
    returning id into v_invoice;

  -- Lines are numbered in the order the app sends them (services first, then products)
  insert into public.invoice_lines (invoice_id, line_no, service_id, description, qty, unit_price, amount)
    select v_invoice, l.ord::integer, nullif(l.v ->> 'service_id', '')::uuid, trim(l.v ->> 'description'),
           (l.v ->> 'qty')::numeric, (l.v ->> 'unit_price')::numeric,
           round((l.v ->> 'qty')::numeric * (l.v ->> 'unit_price')::numeric, 2)
    from jsonb_array_elements(p_lines) with ordinality as l(v, ord);

  -- Take products out of stock, earliest expiry first
  for v_line in
    select il.service_id, s.name, sum(il.qty) as qty
    from public.invoice_lines il join public.services s on s.id = il.service_id
    where il.invoice_id = v_invoice and s.kind = 'product'
    group by il.service_id, s.name
  loop
    if v_line.qty <> trunc(v_line.qty) then
      raise exception 'Products are sold in whole numbers' using errcode = 'P0001';
    end if;
    v_need := v_line.qty::integer;
    select coalesce(sum(qty_left), 0) into v_have from public.stock_batches
      where service_id = v_line.service_id and qty_left > 0
        and (expiry_date is null or expiry_date >= public.kl_today());
    if v_have < v_need then
      raise exception 'Only % "%" in stock', v_have, v_line.name using errcode = 'P0001';
    end if;
    for v_batch in
      select id, qty_left from public.stock_batches
      where service_id = v_line.service_id and qty_left > 0
        and (expiry_date is null or expiry_date >= public.kl_today())
      order by expiry_date nulls last, received_at
      for update
    loop
      exit when v_need = 0;
      v_take := least(v_need, v_batch.qty_left);
      update public.stock_batches set qty_left = qty_left - v_take where id = v_batch.id;
      insert into public.stock_moves (service_id, batch_id, change, reason, invoice_id, created_by)
        values (v_line.service_id, v_batch.id, -v_take, 'sold', v_invoice, v_staff);
      v_need := v_need - v_take;
    end loop;
  end loop;

  if p_booking_id is not null then
    update public.bookings
      set status      = case when kind = 'hotel' then 'checked_out' else 'done' end,
          paid_nights = case when kind = 'hotel' then greatest(coalesce(nights, 1), coalesce(paid_nights, 0)) end
      where id = p_booking_id;
  end if;

  if coalesce(p_send_receipt, false) and v_customer.phone_e164 is not null then
    insert into public.message_log (booking_id, invoice_id, to_phone, template, status)
      values (p_booking_id, v_invoice, v_customer.phone_e164, 'receipt', 'queued');
  end if;

  return v_invoice;
end
$$;

revoke execute on function public.change_booking_time(uuid, timestamptz, timestamptz, integer, text) from public, anon;
grant execute on function public.change_booking_time(uuid, timestamptz, timestamptz, integer, text) to authenticated;
revoke execute on function public.record_payment(uuid, uuid, jsonb, text, boolean, text, text, numeric, numeric) from public, anon;
grant execute on function public.record_payment(uuid, uuid, jsonb, text, boolean, text, text, numeric, numeric) to authenticated;

notify pgrst, 'reload schema';

commit;
