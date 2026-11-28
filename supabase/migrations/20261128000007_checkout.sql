-- =====================================================================
-- Joey's Pet Studio — step 7: CHECKOUT (record a payment)
--
-- Run this after 20261128000006_bookings.sql.
--
-- Phase 1: staff confirm the customer paid (cash, card, DuitNow QR or
-- Touch 'n Go); the app records it. No payment gateway yet.
--
-- record_payment saves the invoice and its lines in one go:
--   * works out the subtotal from the lines, and the member discount
--     from Settings (VIP / VVIP %), so the app cannot send a wrong total
--   * a booking can be paid only once, and never when it is cancelled
--   * marks the booking done (bath) or checked out (hotel)
--   * can queue a WhatsApp receipt (sent once WhatsApp is set up, step 9)
-- =====================================================================

begin;

-- One invoice per booking (walk-in sales without a booking are not limited)
create unique index invoices_one_per_booking on public.invoices (booking_id) where booking_id is not null;

-- Receipts in the WhatsApp log point at their invoice
alter table public.message_log add column invoice_id uuid references public.invoices (id) on delete restrict;

create function public.record_payment(
  p_booking_id     uuid,
  p_customer_id    uuid,
  p_lines          jsonb,     -- [{"description": "Bath · Small", "qty": 1, "unit_price": 40}, ...]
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

  -- Check the lines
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

  -- Member discount % from Settings, e.g. {"vip": 5, "vvip": 10}
  select coalesce((s.value ->> v_customer.member_level)::numeric, 0)
    into v_percent
    from public.settings s where s.key = 'member_discounts';
  v_discount := round(v_subtotal * coalesce(v_percent, 0) / 100, 2);

  insert into public.invoices (booking_id, customer_id, subtotal, discount, total, payment_method, created_by)
    values (p_booking_id, v_customer.id, v_subtotal, v_discount, v_subtotal - v_discount, p_payment_method, v_staff)
    returning id into v_invoice;

  insert into public.invoice_lines (invoice_id, description, qty, unit_price, amount)
    select v_invoice, trim(l ->> 'description'), (l ->> 'qty')::numeric, (l ->> 'unit_price')::numeric,
           round((l ->> 'qty')::numeric * (l ->> 'unit_price')::numeric, 2)
    from jsonb_array_elements(p_lines) l;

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

revoke execute on function public.record_payment(uuid, uuid, jsonb, text, boolean) from public, anon;
grant execute on function public.record_payment(uuid, uuid, jsonb, text, boolean) to authenticated;

commit;
