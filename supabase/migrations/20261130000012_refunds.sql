-- =====================================================================
-- Joey's Pet Studio — REFUNDS: invoice numbers + credit notes
--
-- Run this after 20261130000011_more_bath_and_room_types.sql.
--
-- The rule (also how LHDN e-Invoice works): an invoice is never changed,
-- deleted or renumbered. A refund is a separate document, a CREDIT NOTE,
-- with its own number, that points at the invoice it refunds.
--
-- What it adds:
--   * invoices.invoice_no: INV-000001, INV-000002, … Every invoice gets one
--     automatically. Old invoices are numbered in the order they were paid.
--   * credit_notes (CN-000001, …) + credit_note_lines: what was refunded,
--     how much, why, and how the money went back. Full or partial.
--   * Numbers have no gaps: a sale or refund that fails does not use a number.
--   * record_refund(): owner only. Checks you never refund more than was
--     paid (per item and in total), and can put returned products back
--     into stock.
--   * Invoices and their lines can only be made by record_payment now
--     (the app already works that way), so nobody can add lines to an old
--     invoice.
-- =====================================================================

begin;

-- 1. Running numbers without gaps ---------------------------------------------
-- One row per kind of document. Taking a number locks the row until the
-- sale / refund is saved, and a failed one gives its number back.
create table public.document_numbers (
  kind     text primary key check (kind in ('invoice', 'credit_note')),
  prefix   text not null,
  last_no  integer not null default 0 check (last_no >= 0)
);
alter table public.document_numbers enable row level security;
revoke all on public.document_numbers from anon, authenticated;
-- (No grants: only the functions below use it.)

create function public.next_document_no(p_kind text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_no     integer;
begin
  update public.document_numbers set last_no = last_no + 1
    where kind = p_kind
    returning prefix, last_no into v_prefix, v_no;
  if not found then
    raise exception 'Unknown document kind %', p_kind;
  end if;
  return v_prefix || lpad(v_no::text, 6, '0');
end
$$;
revoke execute on function public.next_document_no(text) from public, anon, authenticated;

-- 2. Invoice numbers ------------------------------------------------------------
alter table public.invoices add column invoice_no text;

-- Number the invoices that already exist, oldest first
update public.invoices i
  set invoice_no = 'INV-' || lpad(n.rn::text, 6, '0')
  from (select id, row_number() over (order by paid_at, created_at, id) as rn from public.invoices) n
  where n.id = i.id;

insert into public.document_numbers (kind, prefix, last_no)
  values ('invoice', 'INV-', (select count(*) from public.invoices)),
         ('credit_note', 'CN-', 0);

alter table public.invoices
  alter column invoice_no set not null,
  add constraint invoices_invoice_no_key unique (invoice_no);

-- Every new invoice takes the next number (whatever the app sends)
create function public.set_invoice_no()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  new.invoice_no := public.next_document_no('invoice');
  return new;
end
$$;
revoke execute on function public.set_invoice_no() from public, anon, authenticated;

create trigger invoices_set_invoice_no
  before insert on public.invoices
  for each row execute function public.set_invoice_no();

-- An invoice's number never changes
create function public.keep_invoice_no()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.invoice_no is distinct from old.invoice_no then
    raise exception 'An invoice number cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end
$$;
create trigger invoices_keep_invoice_no
  before update on public.invoices
  for each row execute function public.keep_invoice_no();

-- Invoices are made only through record_payment (security definer)
revoke insert on public.invoices, public.invoice_lines from authenticated;
drop policy "Signed-in users can record invoices" on public.invoices;
drop policy "Signed-in users can record invoice lines" on public.invoice_lines;

-- 3. Credit notes -----------------------------------------------------------------
create table public.credit_notes (
  id             uuid primary key default gen_random_uuid(),
  credit_no      text not null unique,
  invoice_id     uuid not null references public.invoices (id) on delete restrict,
  customer_id    uuid not null references public.customers (id) on delete restrict,
  amount         numeric(10, 2) not null check (amount > 0),
  refund_method  text not null check (refund_method in ('cash', 'card', 'duitnow_qr', 'tng')),
  reason         text not null check (reason in ('service_issue', 'product_return', 'overcharged', 'customer_changed_mind', 'other')),
  note           text,
  restocked      boolean not null default false,
  refunded_at    timestamptz not null default now(),
  created_by     uuid references public.staff (id) on delete restrict,
  created_at     timestamptz not null default now()
);
create index credit_notes_invoice_idx  on public.credit_notes (invoice_id);
create index credit_notes_customer_idx on public.credit_notes (customer_id);

-- What was refunded. invoice_line_id is empty for an "amount only" refund.
create table public.credit_note_lines (
  id               uuid primary key default gen_random_uuid(),
  credit_note_id   uuid not null references public.credit_notes (id) on delete cascade,
  invoice_line_id  uuid references public.invoice_lines (id) on delete restrict,
  line_no          integer not null,
  description      text not null,
  qty              numeric(10, 2) not null check (qty > 0),
  amount           numeric(10, 2) not null check (amount >= 0)
);
create index credit_note_lines_note_idx on public.credit_note_lines (credit_note_id);
create index credit_note_lines_invoice_line_idx on public.credit_note_lines (invoice_line_id);

alter table public.credit_notes      enable row level security;
alter table public.credit_note_lines enable row level security;
revoke all on public.credit_notes, public.credit_note_lines from anon, authenticated;
grant select on public.credit_notes, public.credit_note_lines to authenticated;
create policy "Unlocked staff can see credit notes" on public.credit_notes for select to authenticated
  using ((select public.current_staff_id()) is not null);
create policy "Unlocked staff can see credit note lines" on public.credit_note_lines for select to authenticated
  using ((select public.current_staff_id()) is not null);

-- Returned products go back into stock: a new kind of stock move
alter table public.stock_moves drop constraint stock_moves_reason_check;
alter table public.stock_moves add constraint stock_moves_reason_check
  check (reason in ('received', 'sold', 'expired', 'damaged', 'adjusted', 'returned'));
alter table public.stock_moves add column credit_note_id uuid references public.credit_notes (id) on delete restrict;

-- 4. Record a refund ---------------------------------------------------------------
-- p_lines: [{"invoice_line_id": "…", "qty": 1}, …]  — refund these items, or
-- p_lines empty + p_amount: refund an amount only (e.g. a goodwill refund).
-- Item amounts follow the invoice: if the customer had a member discount,
-- they get back what they actually paid for that item.
create function public.record_refund(
  p_invoice_id     uuid,
  p_lines          jsonb,
  p_amount         numeric,
  p_refund_method  text,
  p_reason         text,
  p_note           text,
  p_restock        boolean
)
returns uuid
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_staff     uuid := public.current_staff_id();
  v_invoice   public.invoices%rowtype;
  v_refunded  numeric(10, 2);
  v_left      numeric(10, 2);
  v_amount    numeric(10, 2);
  v_ratio     numeric;
  v_note      uuid;
  v_all_back  boolean;
  v_line      record;
  v_need      integer;
  v_back      integer;
  v_batch     record;
begin
  if v_staff is null then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;
  if not public.is_owner() then
    raise exception 'Only the owner can record a refund' using errcode = '42501';
  end if;

  -- Lock the invoice so two refunds at the same time can't both pass the checks
  select * into v_invoice from public.invoices where id = p_invoice_id for update;
  if not found then
    raise exception 'Invoice not found' using errcode = 'P0002';
  end if;
  if p_refund_method is null or p_refund_method not in ('cash', 'card', 'duitnow_qr', 'tng') then
    raise exception 'Choose how the money goes back' using errcode = 'P0001';
  end if;
  if p_reason is null or p_reason not in ('service_issue', 'product_return', 'overcharged', 'customer_changed_mind', 'other') then
    raise exception 'Choose a reason' using errcode = 'P0001';
  end if;

  select coalesce(sum(amount), 0) into v_refunded from public.credit_notes where invoice_id = p_invoice_id;
  v_left := v_invoice.total - v_refunded;
  if v_left <= 0 then
    raise exception 'This invoice is already fully refunded' using errcode = 'P0001';
  end if;

  -- What the customer paid per RM 1 of list price (member discount taken off)
  v_ratio := case when v_invoice.subtotal > 0 then v_invoice.total / v_invoice.subtotal else 0 end;

  -- Check the chosen items
  if to_regclass('pg_temp.refund_pick') is not null then
    drop table pg_temp.refund_pick;
  end if;
  create temporary table pg_temp.refund_pick (
    ord int, invoice_line_id uuid, line_no int, service_id uuid, description text,
    qty numeric(10, 2), line_qty numeric(10, 2), already numeric(10, 2), unit_price numeric(10, 2)
  ) on commit drop;

  if p_lines is not null and jsonb_typeof(p_lines) = 'array' and jsonb_array_length(p_lines) > 0 then
    if exists (
      select 1 from jsonb_array_elements(p_lines) l
      where coalesce((l ->> 'qty')::numeric, 0) <= 0 or (l ->> 'invoice_line_id') is null
    ) then
      raise exception 'Check the items to refund' using errcode = 'P0001';
    end if;
    if (select count(distinct l ->> 'invoice_line_id') from jsonb_array_elements(p_lines) l) <> jsonb_array_length(p_lines) then
      raise exception 'Each item can be listed only once' using errcode = 'P0001';
    end if;

    insert into pg_temp.refund_pick
      select l.ord, il.id, il.line_no, il.service_id, il.description, (l.v ->> 'qty')::numeric, il.qty,
             coalesce((select sum(cl.qty) from public.credit_note_lines cl where cl.invoice_line_id = il.id), 0),
             il.unit_price
      from jsonb_array_elements(p_lines) with ordinality as l(v, ord)
      left join public.invoice_lines il on il.id = (l.v ->> 'invoice_line_id')::uuid and il.invoice_id = p_invoice_id;

    if exists (select 1 from pg_temp.refund_pick where invoice_line_id is null) then
      raise exception 'An item is not on this invoice' using errcode = 'P0001';
    end if;
    for v_line in select * from pg_temp.refund_pick where qty > line_qty - already loop
      raise exception 'Only % of "%" can still be refunded', trim_scale(v_line.line_qty - v_line.already), v_line.description
        using errcode = 'P0001';
    end loop;

    -- Refunding everything that is left? Then give back exactly what is left (no rounding sen)
    select not exists (
      select 1 from public.invoice_lines il
      where il.invoice_id = p_invoice_id
        and il.qty > coalesce((select sum(cl.qty) from public.credit_note_lines cl where cl.invoice_line_id = il.id), 0)
                   + coalesce((select p.qty from pg_temp.refund_pick p where p.invoice_line_id = il.id), 0)
    ) into v_all_back;

    if v_all_back then
      v_amount := v_left;
    else
      select round(sum(round(qty * unit_price * v_ratio, 2)), 2) into v_amount from pg_temp.refund_pick;
    end if;
    v_amount := least(v_amount, v_left);
    if v_amount <= 0 then
      raise exception 'There is nothing to refund for these items' using errcode = 'P0001';
    end if;
  else
    -- Amount only
    v_amount := round(coalesce(p_amount, 0), 2);
    if v_amount <= 0 then
      raise exception 'Enter the amount to refund' using errcode = 'P0001';
    end if;
    if v_amount > v_left then
      raise exception 'You can refund at most RM %', to_char(v_left, 'FM999990.00') using errcode = 'P0001';
    end if;
  end if;

  insert into public.credit_notes (credit_no, invoice_id, customer_id, amount, refund_method, reason, note, restocked, created_by)
    values (public.next_document_no('credit_note'), p_invoice_id, v_invoice.customer_id, v_amount, p_refund_method, p_reason,
            nullif(trim(p_note), ''), false, v_staff)
    returning id into v_note;

  if exists (select 1 from pg_temp.refund_pick) then
    insert into public.credit_note_lines (credit_note_id, invoice_line_id, line_no, description, qty, amount)
      select v_note, invoice_line_id, row_number() over (order by line_no nulls last, ord)::integer, description, qty,
             round(qty * unit_price * v_ratio, 2)
      from pg_temp.refund_pick;
  else
    insert into public.credit_note_lines (credit_note_id, line_no, description, qty, amount)
      values (v_note, 1, coalesce(nullif(trim(p_note), ''), 'Refund'), 1, v_amount);
  end if;

  -- Put returned products back into the batches they were sold from
  if coalesce(p_restock, false) then
    for v_line in
      select p.service_id, sum(p.qty) as qty
      from pg_temp.refund_pick p join public.services s on s.id = p.service_id
      where s.kind = 'product'
      group by p.service_id
    loop
      v_need := trunc(v_line.qty)::integer;
      for v_batch in
        select m.batch_id,
               -sum(m.change) filter (where m.reason = 'sold')
               - coalesce(sum(m.change) filter (where m.reason = 'returned'), 0) as can_return
        from public.stock_moves m
        where m.invoice_id = p_invoice_id and m.service_id = v_line.service_id and m.batch_id is not null
        group by m.batch_id
        order by min(m.created_at), m.batch_id
      loop
        exit when v_need = 0;
        v_back := least(v_need, greatest(v_batch.can_return, 0));
        continue when v_back = 0;
        update public.stock_batches set qty_left = qty_left + v_back where id = v_batch.batch_id;
        insert into public.stock_moves (service_id, batch_id, change, reason, note, invoice_id, credit_note_id, created_by)
          values (v_line.service_id, v_batch.batch_id, v_back, 'returned',
                  (select credit_no from public.credit_notes where id = v_note), p_invoice_id, v_note, v_staff);
        v_need := v_need - v_back;
      end loop;
      update public.credit_notes set restocked = true where id = v_note;
    end loop;
  end if;

  return v_note;
end
$$;

revoke execute on function public.record_refund(uuid, jsonb, numeric, text, text, text, boolean) from public, anon;
grant execute on function public.record_refund(uuid, jsonb, numeric, text, text, text, boolean) to authenticated;

commit;
