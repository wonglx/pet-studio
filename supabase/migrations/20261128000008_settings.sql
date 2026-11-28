-- =====================================================================
-- Joey's Pet Studio — step 8: SETTINGS (owner only)
--
-- Run this after 20261128000007_checkout.sql.
--
-- Lets the OWNER change: shop details, opening hours, prices, rooms,
-- staff and PINs, WhatsApp reminder time, payment methods, receipts.
-- The database itself checks it is the owner (not only the screen).
--
-- PIN rules (the PIN alone decides who is unlocked):
--   * PINs are 4 digits, stored only as a hash
--   * no two active staff may have the same PIN
--   * the last active owner can never be switched off or made "staff"
-- =====================================================================

begin;

-- 1. Owner may add and change settings, prices and rooms --------------
grant insert, update on public.settings, public.services, public.rooms to authenticated;
grant update on public.room_types to authenticated;

create policy "Owner can add settings"    on public.settings for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can change settings" on public.settings for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy "Owner can add services"    on public.services for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can change services" on public.services for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy "Owner can add rooms"    on public.rooms for insert to authenticated with check ((select public.is_owner()));
create policy "Owner can change rooms" on public.rooms for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy "Owner can change room prices" on public.room_types for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

-- 2. Staff & PIN helpers -------------------------------------------------

-- Is this PIN already used by another active staff member?
create function public.pin_in_use(p_pin text, p_except uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.active and s.id is distinct from p_except
      and s.pin_hash = extensions.crypt(p_pin, s.pin_hash)
  )
$$;

-- Anyone unlocked can change their OWN PIN (they must type the current one)
create function public.change_my_pin(p_current text, p_new text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_staff public.staff%rowtype;
begin
  select * into v_staff from public.staff where id = public.current_staff_id();
  if not found then
    raise exception 'The iPad is locked' using errcode = '42501';
  end if;
  if v_staff.pin_hash <> extensions.crypt(coalesce(p_current, ''), v_staff.pin_hash) then
    raise exception 'The current PIN is wrong' using errcode = 'P0001';
  end if;
  if p_new !~ '^[0-9]{4}$' then
    raise exception 'The new PIN must be 4 digits' using errcode = 'P0001';
  end if;
  if public.pin_in_use(p_new, v_staff.id) then
    raise exception 'Someone else already uses this PIN. Choose another one' using errcode = 'P0001';
  end if;
  update public.staff set pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf')) where id = v_staff.id;
end
$$;

-- Owner: add a staff member with their own PIN
create function public.add_staff(p_name text, p_role text, p_pin text)
returns uuid
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Enter a name' using errcode = 'P0001';
  end if;
  if p_pin !~ '^[0-9]{4}$' then
    raise exception 'The PIN must be 4 digits' using errcode = 'P0001';
  end if;
  if public.pin_in_use(p_pin, null) then
    raise exception 'Someone else already uses this PIN. Choose another one' using errcode = 'P0001';
  end if;
  insert into public.staff (name, role, pin_hash)
    values (trim(p_name), p_role, extensions.crypt(p_pin, extensions.gen_salt('bf')))
    returning id into v_id;
  return v_id;
end
$$;

-- Owner: change a staff member's name, role, or switch them on/off
create function public.update_staff(p_id uuid, p_name text, p_role text, p_active boolean)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_owners_left integer;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Enter a name' using errcode = 'P0001';
  end if;

  -- Never leave the shop without an active owner
  select count(*) into v_owners_left from public.staff
    where active and role = 'owner' and id <> p_id;
  if v_owners_left = 0 and (p_role <> 'owner' or not p_active) then
    raise exception 'The shop needs at least one active owner' using errcode = 'P0001';
  end if;

  -- Switching someone back on needs a new PIN (reset_staff_pin), so it can be
  -- checked against everyone else's. (PINs are stored only as a hash.)
  if p_active and exists (select 1 from public.staff where id = p_id and not active) then
    raise exception 'Give them a new PIN to switch them back on' using errcode = 'P0001';
  end if;

  update public.staff set name = trim(p_name), role = p_role, active = p_active where id = p_id;

  -- Switched off: lock any iPad they had unlocked
  if not p_active then
    delete from public.staff_sessions where staff_id = p_id;
  end if;
end
$$;

-- Owner: give a staff member a new PIN (e.g. they forgot theirs).
-- This also switches them back on if they were off.
create function public.reset_staff_pin(p_id uuid, p_pin text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
  if p_pin !~ '^[0-9]{4}$' then
    raise exception 'The PIN must be 4 digits' using errcode = 'P0001';
  end if;
  if public.pin_in_use(p_pin, p_id) then
    raise exception 'Someone else already uses this PIN. Choose another one' using errcode = 'P0001';
  end if;
  update public.staff
    set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')), active = true
    where id = p_id;
end
$$;

-- 3. WhatsApp: owner can send a failed message again (step 9 sends it) --
create function public.retry_message(p_id uuid)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
  update public.message_log set status = 'queued', error = null where id = p_id and status = 'failed';
end
$$;

-- 4. Owner can see every staff member, including switched-off ones ---------
-- (The staff list for everyone else is unchanged: names and roles only.)
create function public.list_staff()
returns table (id uuid, name text, role text, active boolean, created_at timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
  return query select s.id, s.name, s.role, s.active, s.created_at from public.staff s order by s.active desc, s.role, s.name;
end
$$;

revoke execute on function
  public.pin_in_use(text, uuid),
  public.change_my_pin(text, text),
  public.add_staff(text, text, text),
  public.update_staff(uuid, text, text, boolean),
  public.reset_staff_pin(uuid, text),
  public.retry_message(uuid),
  public.list_staff()
  from public, anon;
-- pin_in_use is only used inside the functions above, never by the app
grant execute on function
  public.change_my_pin(text, text),
  public.add_staff(text, text, text),
  public.update_staff(uuid, text, text, boolean),
  public.reset_staff_pin(uuid, text),
  public.retry_message(uuid),
  public.list_staff()
  to authenticated;

-- 5. New settings with their defaults (kept if they already exist) ----------
insert into public.settings (key, value) values
  ('payment_methods', '{"cash": true, "card": true, "duitnow_qr": true, "tng": true}'),
  ('receipt', '{"footer": "Thank you! See you and your pet again soon."}')
on conflict (key) do nothing;

commit;
