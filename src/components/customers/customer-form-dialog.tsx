"use client"

import { useState } from "react"

import { Field, FormError } from "@/components/common/field"
import { SegmentedControl } from "@/components/common/segmented-control"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  MEMBER_LABEL,
  createCustomer,
  saveErrorMessage,
  updateCustomer,
  type Customer,
  type MemberLevel,
} from "@/lib/customers"
import { formatPhone, toE164 } from "@/lib/phone"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Edit this customer; leave empty to add a new one. */
  customer?: Customer | null
  onSaved: (customer: Customer) => void
}

/** Add or edit a customer (name, phone, member level, notes). */
export function CustomerFormDialog({ open, onOpenChange, customer, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* key: start with fresh fields each time the dialog opens */}
        {open ? <CustomerForm key={customer?.id ?? "new"} customer={customer} onSaved={onSaved} onCancel={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function CustomerForm({
  customer,
  onSaved,
  onCancel,
}: {
  customer?: Customer | null
  onSaved: (customer: Customer) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(customer?.name ?? "")
  const [phone, setPhone] = useState(customer ? formatPhone(customer.phone_e164) : "")
  const [level, setLevel] = useState<MemberLevel>(customer?.member_level ?? "none")
  const [notes, setNotes] = useState(customer?.notes ?? "")
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const phoneE164 = toE164(phone)
    if (!phoneE164) {
      setPhoneError("Enter a phone number like 012-345 6789.")
      return
    }
    setPhoneError(null)
    setBusy(true)
    setError(null)
    const input = { name: name.trim(), phone_e164: phoneE164, member_level: level, notes: notes.trim() || null }
    try {
      if (customer) {
        await updateCustomer(customer.id, input)
        onSaved({ ...customer, ...input })
      } else {
        onSaved(await createCustomer(input))
      }
    } catch (err) {
      setError(saveErrorMessage(err as { code?: string }))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{customer ? "Edit customer" : "New customer"}</DialogTitle>
        <DialogDescription className="sr-only">Customer name, phone and member level</DialogDescription>
      </DialogHeader>

      <Field label="Name" htmlFor="customer-name">
        <Input id="customer-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ms Tan" />
      </Field>
      <Field label="Phone" htmlFor="customer-phone" error={phoneError} hint="Malaysian numbers can be typed as 012-345 6789.">
        <Input
          id="customer-phone"
          type="tel"
          inputMode="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          aria-invalid={Boolean(phoneError)}
        />
      </Field>
      <Field label="Member level">
        <SegmentedControl
          label="Member level"
          value={level}
          onChange={setLevel}
          options={(Object.keys(MEMBER_LABEL) as MemberLevel[]).map((v) => ({ value: v, label: MEMBER_LABEL[v] }))}
        />
      </Field>
      <Field label="Notes" htmlFor="customer-notes">
        <Textarea id="customer-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>

      <FormError message={error} />

      <DialogFooter>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || !name.trim()}>
          {busy ? "Saving…" : customer ? "Save" : "Add customer"}
        </Button>
      </DialogFooter>
    </form>
  )
}
