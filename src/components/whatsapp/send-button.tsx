"use client"

import { MessageCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { whatsappSendLink } from "@/lib/whatsapp"
import { cn } from "@/lib/utils"

/**
 * Opens WhatsApp with this customer's chat and the message already typed.
 * Staff check it and press Send in WhatsApp. `onSent` runs when tapped.
 */
export function WhatsAppSendButton({
  phone,
  text,
  children,
  onSent,
  variant = "secondary",
  className,
}: {
  phone: string
  text: string
  children: React.ReactNode
  onSent?: () => void
  variant?: "secondary" | "default"
  className?: string
}) {
  return (
    <Button asChild variant={variant} className={cn(className)}>
      <a href={whatsappSendLink(phone, text)} target="_blank" rel="noreferrer" onClick={() => onSent?.()}>
        <MessageCircle className="size-[18px]" strokeWidth={1.75} />
        {children}
      </a>
    </Button>
  )
}
