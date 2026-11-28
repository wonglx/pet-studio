-- =====================================================================
-- Joey's Pet Studio — PIN ONLY (no "choose your name" step)
--
-- Run this after the step 3 file (staff PIN login).
--
-- What changes:
--   * The app opens straight to the PIN pad. The PIN alone decides who
--     is unlocked (owner first if two people ever share a PIN).
--   * Wrong-PIN protection now counts per iPad: after 5 wrong PINs on
--     an iPad, that iPad must wait 1 minute.
--   * One user is enough: the sample staff Mei and Aina are switched
--     off (active = false). They are NOT deleted.
-- =====================================================================

begin;

-- 1. Wrong-PIN counter per signed-in iPad ------------------------------
create table public.pin_attempts (
  session_id    uuid primary key,
  failed        integer not null default 0,
  locked_until  timestamptz
);

alter table public.pin_attempts enable row level security;
revoke all on public.pin_attempts from anon, authenticated;

-- The per-person counters from step 3 are no longer used (they only held counts)
alter table public.staff
  drop column failed_pin_attempts,
  drop column pin_locked_until;

-- 2. New unlock: PIN only ------------------------------------------------
drop function public.unlock_with_pin(uuid, text);

-- Returns JSON, for example:
--   {"ok": true,  "staff": {"id": "...", "name": "Joey", "role": "owner"}}
--   {"ok": false, "reason": "wrong_pin", "attempts_left": 3}
--   {"ok": false, "reason": "too_many_attempts", "locked_until": "..."}
create function public.unlock_with_pin(p_pin text)
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_session  uuid := public.current_session_id();
  v_staff    public.staff%rowtype;
  v_locked   timestamptz;
  v_failed   integer;
  v_max_attempts constant integer := 5;
begin
  if v_session is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select locked_until into v_locked from public.pin_attempts where session_id = v_session;
  if v_locked is not null and v_locked > now() then
    return jsonb_build_object('ok', false, 'reason', 'too_many_attempts', 'locked_until', v_locked);
  end if;

  if p_pin ~ '^[0-9]{4}$' then
    select * into v_staff
      from public.staff s
      where s.active and s.pin_hash = extensions.crypt(p_pin, s.pin_hash)
      order by (s.role = 'owner') desc, s.created_at
      limit 1;
  end if;

  if v_staff.id is not null then
    delete from public.pin_attempts where session_id = v_session;

    insert into public.staff_sessions (session_id, staff_id)
      values (v_session, v_staff.id)
      on conflict (session_id) do update
        set staff_id = excluded.staff_id, unlocked_at = now(), last_active_at = now();

    -- Tidy up old rows
    delete from public.staff_sessions where last_active_at < now() - interval '7 days';
    delete from public.pin_attempts where locked_until < now() - interval '7 days';

    return jsonb_build_object('ok', true, 'staff',
      jsonb_build_object('id', v_staff.id, 'name', v_staff.name, 'role', v_staff.role));
  end if;

  -- Wrong PIN: count it for this iPad
  insert into public.pin_attempts (session_id, failed) values (v_session, 1)
    on conflict (session_id) do update
      set failed = public.pin_attempts.failed + 1, locked_until = null
    returning failed into v_failed;

  if v_failed >= v_max_attempts then
    update public.pin_attempts
      set failed = 0, locked_until = now() + interval '1 minute'
      where session_id = v_session
      returning locked_until into v_locked;
    return jsonb_build_object('ok', false, 'reason', 'too_many_attempts', 'locked_until', v_locked);
  end if;

  return jsonb_build_object('ok', false, 'reason', 'wrong_pin',
                            'attempts_left', v_max_attempts - v_failed);
end
$$;

revoke execute on function public.unlock_with_pin(text) from public, anon;
grant execute on function public.unlock_with_pin(text) to authenticated;

-- 3. One user is enough: switch off the sample staff (not deleted) -----
update public.staff
  set active = false
  where role = 'staff' and name in ('Mei', 'Aina');

-- Anyone they had unlocked is locked again
delete from public.staff_sessions ss
  using public.staff s
  where s.id = ss.staff_id and not s.active;

commit;
