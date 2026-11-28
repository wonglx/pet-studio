"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { PinPad } from "@/components/staff/pin-pad"
import { Button } from "@/components/ui/button"
import { lockStaffSession, unlockWithPin } from "@/lib/staff"
import { getSupabase } from "@/lib/supabase/client"

/** Where to go after unlocking: the page staff were on, or Home. */
function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next")
  return next && next.startsWith("/") && !next.startsWith("//") && next !== "/lock" ? next : "/"
}

/** Just the PIN pad: the PIN alone decides who is unlocked. */
export function LockScreen() {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [waitUntil, setWaitUntil] = useState<number | null>(null)
  // Current time for the countdown; set when a wait starts (not during page build)
  const [now, setNow] = useState(0)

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

  async function tryPin(pin: string) {
    try {
      const result = await unlockWithPin(pin)
      if (result.ok) {
        setMessage(null)
        router.replace(nextPath())
        return true
      }
      if (result.reason === "wrong_pin") {
        setMessage(
          result.attempts_left === 1 ? "Wrong PIN. 1 try left." : `Wrong PIN. ${result.attempts_left} tries left.`
        )
      } else {
        setNow(Date.now())
        setWaitUntil(new Date(result.locked_until).getTime())
        setMessage("Too many wrong PINs.")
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
      <h1 className="text-page-title">Joey&apos;s Pet Studio</h1>
      <p className="mt-1 mb-6 min-h-5 text-[14px] text-muted-foreground" role="alert">
        {waitUntil ? (
          <span className="text-danger">
            {message} Try again in {secondsLeft}s.
          </span>
        ) : message ? (
          <span className="text-danger">{message}</span>
        ) : (
          "Enter your PIN"
        )}
      </p>

      <PinPad onComplete={tryPin} disabled={Boolean(waitUntil)} />

      <Button variant="ghost" onClick={signOutIpad} className="mt-8 text-muted-foreground">
        Sign this iPad out
      </Button>
    </div>
  )
}
