-- Extra discount at Checkout (added on request).
--
--   * Staff can give a discount on any bill: 10 %, 20 %, another %, or a
--     ringgit amount. It comes on top of the member discount (the % is taken
--     from what is left after the member discount).
--   * invoices.discount stays the WHOLE discount (member + extra), so totals
--     and refunds work as before. invoices.extra_discount is the counter part
--     of it, and extra_discount_label says how it was given (e.g. "10%"; empty
--     for a ringgit amount).
--   * record_payment takes p_extra_percent or p_extra_amount.

begin;

alter table public.invoices
  add column extra_discount numeric(10, 2) not null default 0 check (extra_discount >= 0),
  add column extra_discount_label text;

drop function public.record_payment(uuid, uuid, jsonb, text, boolean, text, text);

create function public.record_payment(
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
    if exists (select 1 from public.invoices where booking_id = p_booking_id) then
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
      set status = case when kind = 'hotel' then 'checked_out' else 'done' end
      where id = p_booking_id;
  end if;

  if coalesce(p_send_receipt, false) and v_customer.phone_e164 is not null then
    insert into public.message_log (booking_id, invoice_id, to_phone, template, status)
      values (p_booking_id, v_invoice, v_customer.phone_e164, 'receipt', 'queued');
  end if;

  return v_invoice;
end
$$;

revoke execute on function public.record_payment(uuid, uuid, jsonb, text, boolean, text, text, numeric, numeric) from public, anon;
grant execute on function public.record_payment(uuid, uuid, jsonb, text, boolean, text, text, numeric, numeric) to authenticated;

notify pgrst, 'reload schema';

commit;
