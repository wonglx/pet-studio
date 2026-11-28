"use client"

import { ChevronLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { PinPad } from "@/components/staff/pin-pad"
import { StaffAvatar } from "@/components/staff/staff-avatar"
import { Button } from "@/components/ui/button"
import { listStaff, lockStaffSession, unlockWithPin, type Staff } from "@/lib/staff"
import { getSupabase } from "@/lib/supabase/client"

/** Where to go after unlocking: the page staff were on, or Home. */
function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next")
  return next && next.startsWith("/") && !next.startsWith("//") && next !== "/lock" ? next : "/"
}

export function LockScreen() {
  const router = useRouter()
  const [staff, setStaff] = useState<Staff[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [selected, setSelected] = useState<Staff | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [waitUntil, setWaitUntil] = useState<number | null>(null)
  // Current time for the countdown; set when a wait starts (not during page build)
  const [now, setNow] = useState(0)

  useEffect(() => {
    listStaff()
      .then(setStaff)
      .catch(() => setLoadError(true))
  }, [])

  // Countdown after too many wrong PINs
  useEffect(() => {
    if (!waitUntil) return
    const timer = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= waitUntil) {
        setWaitUntil(null)
        setMessage(null)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [waitUntil])

  function choose(person: Staff | null) {
    setSelected(person)
    setMessage(null)
    setWaitUntil(null)
  }

  async function tryPin(pin: string) {
    if (!selected) return false
    try {
      const result = await unlockWithPin(selected.id, pin)
      if (result.ok) {
        router.replace(nextPath())
        return true
      }
      if (result.reason === "wrong_pin") {
        setMessage(
          result.attempts_left === 1 ? "Wrong PIN. 1 try left." : `Wrong PIN. ${result.attempts_left} tries left.`
        )
      } else if (result.reason === "too_many_attempts") {
        setNow(Date.now())
        setWaitUntil(new Date(result.locked_until).getTime())
        setMessage("Too many wrong PINs.")
      } else {
        setMessage("This staff member can't sign in. Ask the owner.")
      }
      return false
    } catch {
      setMessage("Could not check the PIN. Check the internet connection and try again.")
      return false
    }
  }

  async function signOutIpad() {
    await lockStaffSession().catch(() => {})
    await getSupabase().auth.signOut()
    router.replace("/sign-in")
    router.refresh()
  }

  const secondsLeft = waitUntil ? Math.max(0, Math.ceil((waitUntil - now) / 1000)) : 0

  return (
    <div className="flex w-full max-w-[560px] flex-col items-center">
      {selected ? (
        <>
          <div className="flex w-full items-center">
            <Button variant="ghost" onClick={() => choose(null)} className="-ml-2 text-primary">
              <ChevronLeft className="size-5" />
              Back
            </Button>
          </div>
          <StaffAvatar name={selected.name} size={72} className="mt-2" />
          <h1 className="mt-3 text-section-title">Hi {selected.name}</h1>
          <p className="mt-1 mb-4 min-h-5 text-[14px] text-muted-foreground" role="alert">
            {waitUntil ? (
              <span className="text-danger">
                {message} Try again in {secondsLeft}s.
              </span>
            ) : message ? (
              <span className="text-danger">{message}</span>
            ) : (
              "Enter your 4-digit PIN"
            )}
          </p>
          <PinPad key={selected.id} onComplete={tryPin} disabled={Boolean(waitUntil)} />
        </>
      ) : (
        <>
          <h1 className="text-page-title">Who&apos;s working?</h1>
          <p className="mt-1 text-[14px] text-muted-foreground">Tap your name to unlock</p>

          {loadError ? (
            <p className="mt-8 rounded-lg bg-danger-soft px-4 py-3 text-[14px] text-danger">
              Could not load staff. Check the internet connection and reload.
            </p>
          ) : (
            <ul className="mt-8 flex flex-wrap justify-center gap-4">
              {(staff ?? []).map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    onClick={() => choose(person)}
                    className="flex w-[120px] flex-col items-center gap-2 rounded-xl border border-border bg-card px-3 py-5 transition-colors active:bg-muted"
                  >
                    <StaffAvatar name={person.name} size={64} />
                    <span className="text-[15px] font-semibold">{person.name}</span>
                    <span className="text-[12px] text-muted-foreground">
                      {person.role === "owner" ? "Owner" : "Staff"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Button variant="ghost" onClick={signOutIpad} className="mt-10 text-muted-foreground">
            Sign this iPad out
          </Button>
        </>
      )}
    </div>
  )
}
