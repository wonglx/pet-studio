-- =====================================================================
-- Joey's Pet Studio — step 3: STAFF PIN LOGIN
--
-- Run this after the step 2 files (tables, security, seed).
--
-- How login works:
--   1. The shop iPad signs in ONCE with the shop's Supabase account.
--   2. A staff member taps their name and types their 4-digit PIN.
--   3. unlock_with_pin() checks the PIN here in the database (the app
--      never sees PINs or PIN hashes) and remembers who unlocked this
--      iPad, in staff_sessions.
--   4. After 10 minutes with no activity the unlock expires (auto-lock).
--
-- Customer, pet, booking and payment data can only be read or changed
-- while a staff member is unlocked (the policies are tightened at the end).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Wrong-PIN protection: after 5 wrong PINs, that person must wait
--    1 minute. (Not readable by the app: no column permission.)
-- ---------------------------------------------------------------------
alter table public.staff
  add column failed_pin_attempts integer not null default 0,
  add column pin_locked_until timestamptz;

-- ---------------------------------------------------------------------
-- 2. Who is unlocked on which signed-in device.
--    session_id is the Supabase sign-in session of that iPad.
--    Only the functions below touch this table (no policies = no access).
-- ---------------------------------------------------------------------
create table public.staff_sessions (
  session_id      uuid primary key,
  staff_id        uuid not null references public.staff (id) on delete cascade,
  unlocked_at     timestamptz not null default now(),
  last_active_at  timestamptz not null default now()
);

alter table public.staff_sessions enable row level security;
revoke all on public.staff_sessions from anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Helper functions
--    "security definer" = runs with the database owner's rights, so it can
--    read pin_hash and staff_sessions even though the app cannot.
--    "set search_path = ''" is a standard safety setting for such functions.
-- ---------------------------------------------------------------------

-- This device's sign-in session id (from the Supabase login token)
create function public.current_session_id()
returns uuid
language sql stable
set search_path = ''
as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid
$$;

-- Auto-lock time, from settings (default 10 minutes)
create function public.auto_lock_interval()
returns interval
language sql stable security definer
set search_path = ''
as $$
  select make_interval(mins => coalesce(
    (select (s.value #>> '{}')::integer from public.settings s where s.key = 'auto_lock_minutes'),
    10
  ))
$$;

-- The staff member unlocked on this device right now (or null)
create function public.current_staff_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select ss.staff_id
  from public.staff_sessions ss
  join public.staff s on s.id = ss.staff_id
  where ss.session_id = public.current_session_id()
    and s.active
    and ss.last_active_at > now() - public.auto_lock_interval()
$$;

-- Is the unlocked staff member the owner? (used for Settings in step 8)
create function public.is_owner()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.id = public.current_staff_id() and s.role = 'owner'
  )
$$;

-- ---------------------------------------------------------------------
-- 4. Functions the app calls
-- ---------------------------------------------------------------------

-- Check a PIN and unlock this device.
-- Returns JSON, for example:
--   {"ok": true,  "staff": {"id": "...", "name": "Joey", "role": "owner"}}
--   {"ok": false, "reason": "wrong_pin", "attempts_left": 3}
--   {"ok": false, "reason": "too_many_attempts", "locked_until": "..."}
create function public.unlock_with_pin(p_staff_id uuid, p_pin text)
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_session uuid := public.current_session_id();
  v_staff   public.staff%rowtype;
  v_max_attempts constant integer := 5;
begin
  if v_session is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select * into v_staff from public.staff where id = p_staff_id and active for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'unknown_staff');
  end if;

  if v_staff.pin_locked_until is not null and v_staff.pin_locked_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'too_many_attempts',
                              'locked_until', v_staff.pin_locked_until);
  end if;

  if p_pin ~ '^[0-9]{4}$' and v_staff.pin_hash = extensions.crypt(p_pin, v_staff.pin_hash) then
    update public.staff
      set failed_pin_attempts = 0, pin_locked_until = null
      where id = v_staff.id;

    insert into public.staff_sessions (session_id, staff_id)
      values (v_session, v_staff.id)
      on conflict (session_id) do update
        set staff_id = excluded.staff_id, unlocked_at = now(), last_active_at = now();

    -- Tidy up unlocks from old sign-ins
    delete from public.staff_sessions where last_active_at < now() - interval '7 days';

    return jsonb_build_object('ok', true, 'staff',
      jsonb_build_object('id', v_staff.id, 'name', v_staff.name, 'role', v_staff.role));
  end if;

  -- Wrong PIN
  if v_staff.failed_pin_attempts + 1 >= v_max_attempts then
    update public.staff
      set failed_pin_attempts = 0, pin_locked_until = now() + interval '1 minute'
      where id = v_staff.id;
    return jsonb_build_object('ok', false, 'reason', 'too_many_attempts',
                              'locked_until', now() + interval '1 minute');
  end if;

  update public.staff
    set failed_pin_attempts = failed_pin_attempts + 1
    where id = v_staff.id;
  return jsonb_build_object('ok', false, 'reason', 'wrong_pin',
                            'attempts_left', v_max_attempts - v_staff.failed_pin_attempts - 1);
end
$$;

-- Who is unlocked on this device? (empty if nobody / auto-locked)
create function public.get_current_staff()
returns table (id uuid, name text, role text)
language sql stable security definer
set search_path = ''
as $$
  select s.id, s.name, s.role
  from public.staff s
  where s.id = public.current_staff_id()
$$;

-- "Still here": called by the app while staff are using it.
-- Returns false if the device has already auto-locked.
create function public.touch_staff_session()
returns boolean
language sql volatile security definer
set search_path = ''
as $$
  update public.staff_sessions
    set last_active_at = now()
    where session_id = public.current_session_id()
      and last_active_at > now() - public.auto_lock_interval()
  returning true
$$;

-- Lock this device (the Lock button, or auto-lock)
create function public.lock_staff_session()
returns void
language sql volatile security definer
set search_path = ''
as $$
  delete from public.staff_sessions where session_id = public.current_session_id()
$$;

-- Only signed-in devices may call these; never anonymous visitors.
revoke execute on function
  public.current_session_id(), public.auto_lock_interval(), public.current_staff_id(),
  public.is_owner(), public.unlock_with_pin(uuid, text), public.get_current_staff(),
  public.touch_staff_session(), public.lock_staff_session()
  from public, anon;
grant execute on function
  public.current_session_id(), public.auto_lock_interval(), public.current_staff_id(),
  public.is_owner(), public.unlock_with_pin(uuid, text), public.get_current_staff(),
  public.touch_staff_session(), public.lock_staff_session()
  to authenticated;

-- ---------------------------------------------------------------------
-- 5. Tighten the step 2 policies: signed in is not enough any more,
--    a staff member must also be unlocked with their PIN.
--    (Staff names stay readable, so the PIN screen can list them.)
--    "(select ...)" makes Postgres run the check once per query, not per row.
-- ---------------------------------------------------------------------
alter policy "Signed-in users can read customers" on public.customers
  using ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can add customers" on public.customers
  with check ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can edit customers" on public.customers
  using ((select public.current_staff_id()) is not null)
  with check ((select public.current_staff_id()) is not null);

alter policy "Signed-in users can read pets" on public.pets
  using ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can add pets" on public.pets
  with check ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can edit pets" on public.pets
  using ((select public.current_staff_id()) is not null)
  with check ((select public.current_staff_id()) is not null);

alter policy "Signed-in users can read bookings" on public.bookings
  using ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can add bookings" on public.bookings
  with check ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can edit bookings" on public.bookings
  using ((select public.current_staff_id()) is not null)
  with check ((select public.current_staff_id()) is not null);

alter policy "Signed-in users can read booking add-ons" on public.booking_addons
  using ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can add booking add-ons" on public.booking_addons
  with check ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can remove booking add-ons" on public.booking_addons
  using ((select public.current_staff_id()) is not null);

alter policy "Signed-in users can read invoices" on public.invoices
  using ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can record invoices" on public.invoices
  with check ((select public.current_staff_id()) is not null);

alter policy "Signed-in users can read invoice lines" on public.invoice_lines
  using ((select public.current_staff_id()) is not null);
alter policy "Signed-in users can record invoice lines" on public.invoice_lines
  with check ((select public.current_staff_id()) is not null);

alter policy "Signed-in users can read the message log" on public.message_log
  using ((select public.current_staff_id()) is not null);

commit;
