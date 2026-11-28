"use client"

import { usePathname, useRouter } from "next/navigation"
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"

import {
  getAutoLockMinutes,
  getCurrentStaff,
  lockStaffSession,
  touchStaffSession,
  type Staff,
} from "@/lib/staff"

type StaffContextValue = {
  staff: Staff
  isOwner: boolean
  /** Lock the iPad now and go back to the PIN screen. */
  lock: () => Promise<void>
}

const StaffContext = createContext<StaffContextValue | null>(null)

/** The staff member who unlocked the iPad. Only usable inside the app screens. */
export function useStaff() {
  const value = useContext(StaffContext)
  if (!value) throw new Error("useStaff() must be used inside <StaffProvider>")
  return value
}

/** Tell the database "still here" at most this often while staff are active. */
const TOUCH_EVERY_MS = 30_000
/** How often to check whether the idle time is up. */
const CHECK_EVERY_MS = 10_000

/**
 * Wraps the app screens:
 *  - asks the database who is unlocked; if nobody, goes to the PIN screen
 *  - locks after N minutes with no taps (auto-lock, from Settings)
 */
export function StaffProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [staff, setStaff] = useState<Staff | null>(null)
  const pathRef = useRef(pathname)
  useEffect(() => {
    pathRef.current = pathname
  }, [pathname])

  const goToLockScreen = useCallback(() => {
    setStaff(null)
    router.replace(`/lock?next=${encodeURIComponent(pathRef.current)}`)
  }, [router])

  const lock = useCallback(async () => {
    await lockStaffSession().catch(() => {})
    goToLockScreen()
  }, [goToLockScreen])

  // 1. Who is unlocked?
  useEffect(() => {
    let cancelled = false
    getCurrentStaff()
      .then((current) => {
        if (cancelled) return
        if (current) setStaff(current)
        else goToLockScreen()
      })
      .catch(() => !cancelled && goToLockScreen())
    return () => {
      cancelled = true
    }
  }, [goToLockScreen])

  // 2. Auto-lock after N idle minutes
  useEffect(() => {
    if (!staff) return
    let lockAfterMs = 10 * 60_000
    getAutoLockMinutes().then((m) => (lockAfterMs = m * 60_000))

    let lastActivity = Date.now()
    let lastTouch = Date.now()
    let locking = false

    const lockNow = () => {
      if (locking) return
      locking = true
      lock()
    }

    const onActivity = () => {
      const now = Date.now()
      // The iPad may have slept: if the idle time already passed, lock instead.
      if (now - lastActivity > lockAfterMs) return lockNow()
      lastActivity = now
      if (now - lastTouch > TOUCH_EVERY_MS) {
        lastTouch = now
        touchStaffSession()
          .then((stillUnlocked) => !stillUnlocked && lockNow())
          .catch(() => {})
      }
    }

    const check = () => {
      if (Date.now() - lastActivity > lockAfterMs) lockNow()
    }
    const onVisible = () => document.visibilityState === "visible" && check()

    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }))
    document.addEventListener("visibilitychange", onVisible)
    const timer = setInterval(check, CHECK_EVERY_MS)

    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity))
      document.removeEventListener("visibilitychange", onVisible)
      clearInterval(timer)
    }
  }, [staff, lock])

  // Show nothing until we know someone is unlocked (no flash of the app).
  if (!staff) return null

  return (
    <StaffContext.Provider value={{ staff, isOwner: staff.role === "owner", lock }}>
      {children}
    </StaffContext.Provider>
  )
}
