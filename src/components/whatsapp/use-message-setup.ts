"use client"

import { useEffect, useState } from "react"

import { loadMessageSetup, type MessageSetup } from "@/lib/whatsapp"

/** The saved WhatsApp templates + shop details (null while loading). */
export function useMessageSetup(): MessageSetup | null {
  const [setup, setSetup] = useState<MessageSetup | null>(null)
  useEffect(() => {
    let cancelled = false
    loadMessageSetup()
      .then((s) => !cancelled && setSetup(s))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])
  return setup
}
