import { getSupabase } from "@/lib/supabase/client"

export type StaffRole = "owner" | "staff"

export type Staff = {
  id: string
  name: string
  role: StaffRole
}

export type UnlockResult =
  | { ok: true; staff: Staff }
  | { ok: false; reason: "wrong_pin"; attempts_left: number }
  | { ok: false; reason: "too_many_attempts"; locked_until: string }
  | { ok: false; reason: "unknown_staff" }

/** Active staff for the PIN screen (names only; PINs never leave the database). */
export async function listStaff(): Promise<Staff[]> {
  const { data, error } = await getSupabase()
    .from("staff")
    .select("id, name, role")
    .eq("active", true)
    .order("role") // owner first
    .order("name")
  if (error) throw error
  return (data ?? []) as Staff[]
}

/** Check a PIN in the database and unlock this iPad. */
export async function unlockWithPin(staffId: string, pin: string): Promise<UnlockResult> {
  const { data, error } = await getSupabase().rpc("unlock_with_pin", {
    p_staff_id: staffId,
    p_pin: pin,
  })
  if (error) throw error
  return data as UnlockResult
}

/** Who is unlocked on this iPad right now (null = locked). */
export async function getCurrentStaff(): Promise<Staff | null> {
  const { data, error } = await getSupabase().rpc("get_current_staff")
  if (error) throw error
  const rows = (data ?? []) as Staff[]
  return rows[0] ?? null
}

/** Tell the database staff are still using the iPad. False = already auto-locked. */
export async function touchStaffSession(): Promise<boolean> {
  const { data, error } = await getSupabase().rpc("touch_staff_session")
  if (error) throw error
  return data === true
}

export async function lockStaffSession(): Promise<void> {
  const { error } = await getSupabase().rpc("lock_staff_session")
  if (error) throw error
}

/** Minutes of no activity before the iPad locks (Settings, default 10). */
export async function getAutoLockMinutes(): Promise<number> {
  const { data } = await getSupabase()
    .from("settings")
    .select("value")
    .eq("key", "auto_lock_minutes")
    .maybeSingle()
  const minutes = Number(data?.value)
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 10
}
