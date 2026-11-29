-- =====================================================================
-- Joey's Pet Studio — STOCK (products the shop sells) + receipt order
--
-- Run this after 20261129000009_other_services.sql.
--
-- What it adds:
--   * stock_batches: each delivery of a product, with its expiry date.
--   * stock_moves: history of every change (received, sold, written off).
--   * services.min_stock: warn when a product falls below this number.
--   * Selling a product at Checkout takes it from the batch that expires
--     first. Expired batches cannot be sold. You cannot sell more than
--     you have in stock.
--   * invoice_lines.line_no: receipt lines are numbered in order
--     (services first, then products).
-- =====================================================================

begin;

-- 1. Tables -----------------------------------------------------------------
alter table public.services add column min_stock integer not null default 0 check (min_stock >= 0);

create table public.stock_batches (
  id            uuid primary key default gen_random_uuid(),
  service_id    uuid not null references public.services (id) on delete restrict,
  qty_received  integer not null check (qty_received > 0),
  qty_left      integer not null check (qty_left >= 0),
  expiry_date   date,                         -- empty = does not expire
  received_at   timestamptz not null default now(),
  note          text,
  created_by    uuid references public.staff (id) on delete restrict,
  constraint stock_batches_left_le_received check (qty_left <= qty_received)
);
create index stock_batches_service_idx on public.stock_batches (service_id);

create table public.stock_moves (
  id          uuid primary key default gen_random_uuid(),
  service_id  uuid not null references public.services (id) on delete restrict,
  batch_id    uuid references public.stock_batches (id) on delete restrict,
  change      integer not null check (change <> 0),   -- + received, - sold / written off
  reason      text not null check (reason in ('received', 'sold', 'expired', 'damaged', 'adjusted')),
  note        text,
  invoice_id  uuid references public.invoices (id) on delete restrict,
  created_by  uuid references public.staff (id) on delete restrict,
  created_at  timestamptz not null default now()
);
create index stock_moves_service_idx on public.stock_moves (service_id, created_at desc);

alter table public.invoice_lines
  add column line_no integer,
  add column service_id uuid references public.services (id) on delete restrict;

-- 2. Security: everyone unlocked can SEE stock (Checkout shows it);
--    changes only through the functions below ---------------------------
alter table public.stock_batches enable row level security;
alter table public.stock_moves   enable row level security;
revoke all on public.stock_batches, public.stock_moves from anon, authenticated;
grant select on public.stock_batches, public.stock_moves to authenticated;
create policy "Unlocked staff can see stock batches" on public.stock_batches for select to authenticated
  using ((select public.current_staff_id()) is not null);
create policy "Unlocked staff can see stock history" on public.stock_moves for select to authenticated
  using ((select public.current_staff_id()) is not null);

-- Today's date in Malaysia (expiry dates are Malaysian dates)
create function public.kl_today()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Kuala_Lumpur')::date $$;

-- 3. Owner: record a delivery ---------------------------------------------------
create function public.receive_stock(p_service_id uuid, p_qty integer, p_expiry date, p_note text)
returns uuid
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_batch uuid;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
  if not exists (select 1 from public.services where id = p_service_id and kind = 'product') then
    raise exception 'Stock is only kept for products' using errcode = 'P0001';
  end if;
  if coalesce(p_qty, 0) <= 0 then
    raise exception 'Enter how many arrived' using errcode = 'P0001';
  end if;
  insert into public.stock_batches (service_id, qty_received, qty_left, expiry_date, note, created_by)
    values (p_service_id, p_qty, p_qty, p_expiry, nullif(trim(p_note), ''), public.current_staff_id())
    returning id into v_batch;
  insert into public.stock_moves (service_id, batch_id, change, reason, note, created_by)
    values (p_service_id, v_batch, p_qty, 'received', nullif(trim(p_note), ''), public.current_staff_id());
  return v_batch;
end
$$;

-- 4. Owner: correct a batch (write off expired / damaged, or a count fix) --------
create function public.adjust_stock(p_batch_id uuid, p_new_left integer, p_reason text, p_note text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_batch public.stock_batches%rowtype;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
  if p_reason not in ('expired', 'damaged', 'adjusted') then
    raise exception 'Choose a reason' using errcode = 'P0001';
  end if;
  select * into v_batch from public.stock_batches where id = p_batch_id for update;
  if not found then
    raise exception 'Batch not found' using errcode = 'P0002';
  end if;
  if p_new_left is null or p_new_left < 0 or p_new_left > v_batch.qty_received then
    raise exception 'The new count must be between 0 and %', v_batch.qty_received using errcode = 'P0001';
  end if;
  if p_new_left = v_batch.qty_left then
    return;
  end if;
  update public.stock_batches set qty_left = p_new_left where id = p_batch_id;
  insert into public.stock_moves (service_id, batch_id, change, reason, note, created_by)
    values (v_batch.service_id, p_batch_id, p_new_left - v_batch.qty_left, p_reason, nullif(trim(p_note), ''), public.current_staff_id());
end
$$;

-- 5. Checkout: same as before, plus numbered lines and stock taken off ---------
-- Lines may now carry "service_id"; product lines take stock from the batch
-- that expires first (expired batches are never sold).
create or replace function public.record_payment(
  p_booking_id     uuid,
  p_customer_id    uuid,
  p_lines          jsonb,
  p_payment_method text,
  p_send_receipt   boolean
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
  v_invoice   uuid;
  v_line      record;
  v_need      integer;
  v_have      integer;
  v_take      integer;
  v_batch     record;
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

  insert into public.invoices (booking_id, customer_id, subtotal, discount, total, payment_method, created_by)
    values (p_booking_id, v_customer.id, v_subtotal, v_discount, v_subtotal - v_discount, p_payment_method, v_staff)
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

  if coalesce(p_send_receipt, false) then
    insert into public.message_log (booking_id, invoice_id, to_phone, template, status)
      values (p_booking_id, v_invoice, v_customer.phone_e164, 'receipt', 'queued');
  end if;

  return v_invoice;
end
$$;

revoke execute on function
  public.kl_today(), public.receive_stock(uuid, integer, date, text), public.adjust_stock(uuid, integer, text, text)
  from public, anon;
grant execute on function
  public.kl_today(), public.receive_stock(uuid, integer, date, text), public.adjust_stock(uuid, integer, text, text)
  to authenticated;

commit;
