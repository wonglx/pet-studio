"use client"

import { useEffect } from "react"

/**
 * iPhone / iPad Safari only shows the "pressed" look (:active) when the page
 * listens for touches. This empty listener switches that on for the whole app.
 */
export function PressFeedback() {
  useEffect(() => {
    const noop = () => {}
    document.addEventListener("touchstart", noop, { passive: true })
    return () => document.removeEventListener("touchstart", noop)
  }, [])
  return null
}
