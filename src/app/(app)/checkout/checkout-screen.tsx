"use client"

import { ReceiptText, Undo2, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

import { PetPicker } from "@/components/bookings/new-booking/pet-picker"
import { BillCard, WALK_IN_ID, type BillCustomer } from "@/components/checkout/bill-card"
import { FormError } from "@/components/common/field"
import { ItemCatalog, type CatalogItem, type CheckoutSize } from "@/components/checkout/item-catalog"
import { CreditNoteView } from "@/components/checkout/credit-note-view"
import { PastReceiptsDialog } from "@/components/checkout/past-receipts-dialog"
import { ReceiptView } from "@/components/checkout/receipt-view"
import { ReceiptPrintShare } from "@/components/checkout/receipt-print-share"
import { RefundDialog } from "@/components/checkout/refund-dialog"
import { useStaff } from "@/components/staff/staff-provider"
import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  extraNightsOwed,
  getBooking,
  getBookingSetup,
  listPickPets,
  type Booking,
  type BookingSetup,
  type PickPet,
} from "@/lib/bookings"
import {
  PAYMENT_LABEL,
  billTotals,
  type ExtraDiscount,
  orderLines,
  getBookingInvoice,
  getInvoice,
  getMemberDiscounts,
  paymentErrorMessage,
  recordPayment,
  type BillLine,
  type Invoice,
  type PaymentMethod,
} from "@/lib/checkout"
import type { MemberLevel } from "@/lib/customers"
import { ALL_METHODS_ON, DEFAULT_RECEIPT, getSetting, type PaymentMethodSettings, type ReceiptPaper, type ReceiptSettings } from "@/lib/settings"
import { listAvailable } from "@/lib/stock"
import { refundLeft } from "@/lib/refunds"
import { creditNoteValues, fillTemplate, receiptValues } from "@/lib/whatsapp"
import { WhatsAppSendButton } from "@/components/whatsapp/send-button"
import { useMessageSetup } from "@/components/whatsapp/use-message-setup"
import { klDate } from "@/lib/time"
import { formatMoney } from "@/lib/format"
import { toE164 } from "@/lib/phone"
import type { PetSize } from "@/lib/pets"

/** Cats have no size of their own in Checkout: show "Other services". */
const checkoutSize = (size: PetSize): CheckoutSize => (size === "cat" ? "other" : size)

/** The bill lines for a booking, at the prices saved on the booking. */
function linesFromBooking(b: Booking, setup: BookingSetup): BillLine[] {
  const lines: BillLine[] = []
  if (b.kind === "bath") {
    const svc = b.bath ?? setup.services.find((s) => s.kind === "bath" && s.size === b.pet.size)
    lines.push({ key: svc ? `svc:${svc.id}` : "booking:base", description: svc?.name ?? "Bath", qty: 1, unit_price: Number(b.base_price), kind: "service", service_id: svc?.id ?? null })
  } else {
    const nights = b.nights ?? 1
    const room = setup.rooms.find((r) => r.code === b.room?.code)
    lines.push({
      key: room ? `room:${room.room_type.id}` : "booking:base",
      description: `Hotel · ${b.room?.code ?? ""}${room ? ` · ${room.room_type.label}` : ""} (per night)`,
      qty: nights,
      unit_price: Math.round((Number(b.base_price) / nights) * 100) / 100,
      kind: "service",
    })
  }
  for (const a of b.booking_addons) {
    lines.push({ key: `svc:${a.service.id}`, description: a.service.name, qty: 1, unit_price: Number(a.price), kind: "service", service_id: a.service.id })
  }
  return lines
}

/** A paid hotel stay that got longer: one line for the nights not paid yet. */
function extraNightLines(b: Booking, owed: number, setup: BookingSetup): BillLine[] {
  const nights = b.nights ?? 1
  const room = setup.rooms.find((r) => r.code === b.room?.code)
  return [
    {
      key: room ? `room:${room.room_type.id}` : "booking:base",
      description: `Hotel · ${b.room?.code ?? ""}${room ? ` · ${room.room_type.label}` : ""} · extra night (per night)`,
      qty: owed,
      unit_price: Math.round((Number(b.base_price) / nights) * 100) / 100,
      kind: "service",
    },
  ]
}

function customerFromPet(p: PickPet): BillCustomer {
  return {
    id: p.customer.id,
    name: p.customer.name,
    phone_e164: p.customer.phone_e164,
    member_level: p.customer.member_level,
    petName: p.name,
    allergies: p.allergies,
    behaviour: p.behaviour_notes,
  }
}

export function CheckoutScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const bookingId = params.get("booking")
  const petId = params.get("pet")

  const [setup, setSetup] = useState<BookingSetup | null>(null)
  const [discounts, setDiscounts] = useState<Record<MemberLevel, number>>({ none: 0, vip: 0, vvip: 0 })
  const [pets, setPets] = useState<PickPet[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [enabledMethods, setEnabledMethods] = useState<PaymentMethodSettings>(ALL_METHODS_ON)
  const [receiptFooter, setReceiptFooter] = useState("")
  const [receiptPaper, setReceiptPaper] = useState<ReceiptPaper>(DEFAULT_RECEIPT.paper)
  // Products in stock (sellable, not expired), refreshed after each payment
  const [stock, setStock] = useState<Map<string, number>>(new Map())
  const [stockVersion, setStockVersion] = useState(0)
  useEffect(() => {
    listAvailable(klDate())
      .then(setStock)
      .catch(() => setStock(new Map()))
  }, [stockVersion])

  const [booking, setBooking] = useState<Booking | null>(null)
  const [customer, setCustomer] = useState<BillCustomer | null>(null)
  const [size, setSize] = useState<CheckoutSize>("small")
  // Has staff tapped the size row themselves? (Then their choice wins over the pet's size.)
  const [sizeChosen, setSizeChosen] = useState(false)
  const [lines, setLines] = useState<BillLine[]>([])
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const [choosing, setChoosing] = useState(false)
  // Walk-in: optional name and phone (a phone saves them as a customer)
  const [walkInOpen, setWalkInOpen] = useState(false)
  // Discount given at the counter (on top of the member discount)
  const [extra, setExtra] = useState<ExtraDiscount | null>(null)
  const [walkInForm, setWalkInForm] = useState({ name: "", phone: "" })
  const [walkInError, setWalkInError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<{ invoice: Invoice; justPaid: boolean; pet: string } | null>(null)
  const messages = useMessageSetup()
  const { isOwner } = useStaff()
  const [pastOpen, setPastOpen] = useState(false)
  const [refunding, setRefunding] = useState(false)
  // A credit note of the receipt being shown
  const [creditNoteId, setCreditNoteId] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      getBookingSetup(),
      getMemberDiscounts(),
      listPickPets(),
      getSetting<PaymentMethodSettings>("payment_methods", ALL_METHODS_ON),
      getSetting<ReceiptSettings>("receipt", DEFAULT_RECEIPT),
    ])
      .then(([s, d, p, m, r]) => {
        setSetup(s)
        setDiscounts(d)
        setPets(p)
        setEnabledMethods(m)
        setReceiptFooter(r.footer)
        setReceiptPaper(r.paper)
      })
      .catch((e: { message?: string }) => setLoadError(e?.message ?? "unknown error"))
  }, [])

  // Opened from a booking: fill the bill (or show the receipt if it is already paid)
  useEffect(() => {
    if (!bookingId || !setup) return
    let cancelled = false
    Promise.all([getBooking(bookingId), getBookingInvoice(bookingId)])
      .then(([b, paid]) => {
        if (cancelled || !b) return
        const owed = extraNightsOwed(b)
        if (paid && owed === 0) {
          setCreditNoteId(null)
          return setReceipt({ invoice: paid, justPaid: false, pet: b.pet.name })
        }
        setBooking(b)
        setSize(checkoutSize(b.pet.size))
        // Paid stay made longer: only the extra nights (add-ons were on the first receipt)
        setLines(paid ? extraNightLines(b, owed, setup) : linesFromBooking(b, setup))
        setCustomer({
          id: b.customer.id,
          name: b.customer.name,
          phone_e164: b.customer.phone_e164,
          member_level: b.customer.member_level,
          petName: b.pet.name,
          allergies: b.pet.allergies,
          behaviour: b.pet.behaviour_notes,
        })
      })
      .catch((e: { message?: string }) => !cancelled && setLoadError(e?.message ?? "unknown error"))
    return () => {
      cancelled = true
    }
  }, [bookingId, setup])

  // Opened from a pet profile: that pet's owner
  const fromPet = !bookingId && petId ? pets?.find((p) => p.id === petId) : undefined
  const shownCustomer = customer ?? (fromPet ? customerFromPet(fromPet) : null)
  const shownSize = customer || !fromPet || sizeChosen ? size : checkoutSize(fromPet.size)

  const discountPercent = shownCustomer ? discounts[shownCustomer.member_level] : 0
  const { total, extra: extraOff } = billTotals(lines, discountPercent, extra)
  // Bill order: services first, then products
  const shownLines = orderLines(lines)
  const maxQty = (l: BillLine) => (l.kind === "product" && l.service_id ? (stock.get(l.service_id) ?? 0) : undefined)

  function toggle(item: CatalogItem) {
    setLines((ls) =>
      ls.some((l) => l.key === item.key)
        ? ls.filter((l) => l.key !== item.key)
        : [...ls, { key: item.key, description: item.description, qty: 1, unit_price: item.price, kind: item.kind, service_id: item.service_id }]
    )
  }

  async function charge() {
    if (!shownCustomer || !method) return
    setBusy(true)
    setError(null)
    try {
      const walkIn = shownCustomer.id === WALK_IN_ID
      const id = await recordPayment({
        bookingId: booking?.id ?? null,
        customerId: walkIn ? null : shownCustomer.id,
        lines,
        method,
        sendReceipt: false,
        walkinName: walkIn ? walkInForm.name.trim() || null : null,
        walkinPhone: walkIn ? shownCustomer.phone_e164 : null,
        // A ringgit discount is never more than the bill (items may have been removed since)
        extra: extra?.kind === "amount" ? { kind: "amount", value: extraOff } : extra,
      })
      const invoice = await getInvoice(id)
      setStockVersion((v) => v + 1)
      setConfirming(false)
      if (invoice) {
        setCreditNoteId(null)
        setReceipt({ invoice, justPaid: true, pet: shownCustomer.petName ?? "" })
      }
    } catch (err) {
      setConfirming(false)
      setError(paymentErrorMessage(err as { code?: string; message?: string }))
    } finally {
      setBusy(false)
    }
  }

  /** Open a past receipt (from "Past receipts"). */
  async function openInvoice(id: string) {
    setPastOpen(false)
    setLoadError(null)
    try {
      const invoice = await getInvoice(id)
      if (!invoice) return
      setCreditNoteId(null)
      setReceipt({ invoice, justPaid: false, pet: invoice.booking?.pet?.name ?? "" })
    } catch (e) {
      setLoadError((e as { message?: string })?.message ?? "unknown error")
    }
  }

  /** After a refund: reload the invoice (with its new credit note) and show the credit note. */
  async function refunded(creditNoteId: string) {
    setRefunding(false)
    setStockVersion((v) => v + 1)
    if (!receipt) return
    try {
      const invoice = await getInvoice(receipt.invoice.id)
      if (invoice) setReceipt({ ...receipt, invoice })
      setCreditNoteId(creditNoteId)
    } catch (e) {
      setLoadError((e as { message?: string })?.message ?? "unknown error")
    }
  }

  const pastReceiptsButton = (
    <Button variant="secondary" onClick={() => setPastOpen(true)}>
      <ReceiptText className="size-[18px]" strokeWidth={1.75} />
      <span className="hidden sm:inline">Past receipts</span>
      <span className="sr-only sm:hidden">Past receipts</span>
    </Button>
  )
  const pastReceipts = <PastReceiptsDialog open={pastOpen} onOpenChange={setPastOpen} onOpen={openInvoice} />

  function startOver() {
    setCreditNoteId(null)
    setReceipt(null)
    setSizeChosen(false)
    setBooking(null)
    setCustomer(null)
    setWalkInForm({ name: "", phone: "" })
    setLines([])
    setExtra(null)
    setMethod(null)
    setError(null)
    router.replace(pathname, { scroll: false })
  }

  const creditNote = receipt && creditNoteId ? receipt.invoice.credit_notes.find((c) => c.id === creditNoteId) : undefined

  if (receipt && creditNote) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Checkout" actions={pastReceiptsButton} />
        <CreditNoteView
          creditNote={creditNote}
          invoice={receipt.invoice}
          actions={
            <>
              {messages && receipt.invoice.customer.phone_e164 ? (
                <WhatsAppSendButton
                  className="w-full sm:basis-full"
                  phone={receipt.invoice.customer.phone_e164}
                  text={fillTemplate(messages.templates.refund, creditNoteValues(creditNote, receipt.invoice, receipt.pet, messages.shop))}
                >
                  Send credit note on WhatsApp
                </WhatsAppSendButton>
              ) : null}
              <Button variant="secondary" className="w-full sm:flex-1" onClick={() => setCreditNoteId(null)}>
                Back to receipt {receipt.invoice.invoice_no}
              </Button>
              <Button className="w-full sm:flex-1" onClick={startOver}>
                New checkout
              </Button>
            </>
          }
        />
        {pastReceipts}
      </div>
    )
  }

  if (receipt) {
    const canRefund = isOwner && refundLeft(receipt.invoice) > 0
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Checkout" actions={pastReceiptsButton} />
        {loadError ? (
          <p className="rounded-lg bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
            Could not load. Check the internet connection and try again.
            <span className="mt-1 block text-[12px] opacity-80">Details: {loadError}</span>
          </p>
        ) : null}
        <ReceiptView
          invoice={receipt.invoice}
          footer={receiptFooter}
          note={receipt.justPaid ? undefined : receipt.invoice.booking_id ? "This booking is already paid." : undefined}
          onOpenCreditNote={setCreditNoteId}
          actions={
            <>
              {messages && receipt.invoice.customer.phone_e164 ? (
                <WhatsAppSendButton
                  className="w-full sm:basis-full"
                  phone={receipt.invoice.customer.phone_e164}
                  text={fillTemplate(messages.templates.receipt, receiptValues(receipt.invoice, receipt.pet, messages.shop))}
                >
                  Send receipt on WhatsApp
                </WhatsAppSendButton>
              ) : null}
              <ReceiptPrintShare invoice={receipt.invoice} footer={receiptFooter} paper={receiptPaper} />
              <Button className="w-full sm:flex-1" onClick={startOver}>
                New checkout
              </Button>
              <Button asChild variant="secondary" className="w-full sm:flex-1">
                <Link href="/bookings">Bookings</Link>
              </Button>
              {canRefund ? (
                <Button variant="ghost" className="w-full text-destructive sm:basis-full" onClick={() => setRefunding(true)}>
                  <Undo2 className="size-[18px]" strokeWidth={1.75} />
                  Refund
                </Button>
              ) : null}
            </>
          }
        />
        <RefundDialog invoice={receipt.invoice} open={refunding} onOpenChange={setRefunding} onRefunded={refunded} />
        {pastReceipts}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Checkout"
        subtitle={booking ? `${booking.pet.name} · ${booking.kind === "hotel" ? "Hotel" : "Bath"} booking` : "Walk-in or product sale"}
        actions={pastReceiptsButton}
      />
      {pastReceipts}

      {loadError ? (
        <p className="rounded-lg bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
          Could not load checkout. Check the internet connection and reload.
          <span className="mt-1 block text-[12px] opacity-80">Details: {loadError}</span>
        </p>
      ) : null}
      {booking && extraNightsOwed(booking) > 0 ? (
        <p className="rounded-lg bg-warn-soft px-3.5 py-3 text-[14px] text-warn">
          {booking.pet.name}&apos;s stay was made longer after it was paid. This bill is only for the {extraNightsOwed(booking)} extra
          night{extraNightsOwed(booking) > 1 ? "s" : ""}; the first receipt stays as it is.
        </p>
      ) : null}
      {booking?.status === "cancelled" ? (
        <p className="rounded-lg bg-warn-soft px-3.5 py-3 text-[14px] text-warn">This booking is cancelled, so it can&apos;t be paid.</p>
      ) : null}

      {!setup ? (
        <p className="text-[14px] text-muted-foreground">Loading…</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] md:items-start">
          <ItemCatalog
            setup={setup}
            size={shownSize}
            onSizeChange={(s) => {
              setSize(s)
              setSizeChosen(true)
            }}
            lines={lines}
            onToggle={toggle}
            stock={stock}
          />
          <div className="md:sticky md:top-0">
            <BillCard
              customer={shownCustomer}
              onChangeCustomer={booking ? undefined : () => setChoosing(true)}
              lines={shownLines}
              maxQty={maxQty}
              onQty={(key, qty) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, qty } : l)))}
              onRemove={(key) => setLines((ls) => ls.filter((l) => l.key !== key))}
              discountPercent={discountPercent}
              extra={extra}
              onExtra={setExtra}
              method={method}
              onMethod={setMethod}
              onCharge={() => setConfirming(true)}
              busy={busy || booking?.status === "cancelled"}
              error={error}
              enabledMethods={enabledMethods}
            />
          </div>
        </div>
      )}

      {/* Choose who is paying (walk-ins) */}
      <Dialog open={choosing} onOpenChange={setChoosing}>
        <DialogContent className="flex h-[min(640px,90dvh)] flex-col">
          <DialogHeader>
            <DialogTitle>Choose customer</DialogTitle>
            <DialogDescription>Search by pet, owner or phone.</DialogDescription>
          </DialogHeader>
          <Button
            variant="outline"
            className="justify-start"
            onClick={() => {
              setChoosing(false)
              setWalkInError(null)
              setWalkInOpen(true)
            }}
          >
            <UserRound className="size-[18px]" strokeWidth={1.75} />
            Walk-in customer
            <span className="ml-auto text-[13px] font-normal text-muted-foreground">No profile needed</span>
          </Button>
          <PetPicker
            pets={pets}
            recentIds={[]}
            selectedId={null}
            onSelect={(p) => {
              setCustomer(customerFromPet(p))
              setSize(checkoutSize(p.size))
              setChoosing(false)
            }}
            onAddNew={() => router.push("/customers")}
          />
        </DialogContent>
      </Dialog>

      {/* Walk-in: name and phone are optional */}
      <Dialog open={walkInOpen} onOpenChange={setWalkInOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Walk-in customer</DialogTitle>
            <DialogDescription className="text-[14px]">
              Both are optional. With a phone number they are saved as a customer, so you can send the receipt and book them next time.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              const phone = walkInForm.phone.trim() ? toE164(walkInForm.phone) : null
              if (walkInForm.phone.trim() && !phone) {
                setWalkInError("Check the phone number, e.g. 012-345 6789.")
                return
              }
              setCustomer({
                id: WALK_IN_ID,
                name: walkInForm.name.trim() || "Walk-in",
                phone_e164: phone,
                member_level: "none",
              })
              setWalkInOpen(false)
            }}
          >
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Name (optional)
              <Input value={walkInForm.name} onChange={(e) => setWalkInForm({ ...walkInForm, name: e.target.value })} placeholder="e.g. Ms Lim" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Phone (optional)
              <Input
                inputMode="tel"
                value={walkInForm.phone}
                onChange={(e) => setWalkInForm({ ...walkInForm, phone: e.target.value })}
                placeholder="012-345 6789"
              />
            </label>
            <FormError message={walkInError} />
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setWalkInOpen(false)}>
                Back
              </Button>
              <Button type="submit">Use walk-in</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Phase 1: staff confirm the customer has paid */}
      <Dialog open={confirming} onOpenChange={(o) => !busy && setConfirming(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Did the customer pay?</DialogTitle>
            <DialogDescription className="text-[15px]">
              {formatMoney(total)} by {method ? PAYMENT_LABEL[method] : ""}
              {shownCustomer ? ` · ${shownCustomer.name}` : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
              Not yet
            </Button>
            <Button disabled={busy} onClick={charge}>
              {busy ? "Recording…" : "Yes, record payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
