"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

import { PageHeader } from "@/components/layout/page-header"
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog"
import { CustomerList } from "@/components/customers/customer-list"
import { CustomerProfile } from "@/components/customers/customer-profile"
import { PetFormDialog } from "@/components/pets/pet-form-dialog"
import {
  getCustomer,
  getPetOwnerId,
  listCustomers,
  type Customer,
  type CustomerDetail,
  type CustomerListItem,
} from "@/lib/customers"
import { cn } from "@/lib/utils"

/**
 * Customers screen. The chosen customer and pet live in the address
 * (/customers?customer=...&pet=...) so other screens can link straight to a pet.
 * iPad: list on the left, profile on the right. Phone: list, then profile.
 */
export function CustomersScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const customerId = params.get("customer")
  const petId = params.get("pet")

  const [customers, setCustomers] = useState<CustomerListItem[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [detail, setDetail] = useState<CustomerDetail | null>(null)
  const [adding, setAdding] = useState(false)
  // After adding a customer, ask for their first pet straight away
  const [firstPetFor, setFirstPetFor] = useState<Customer | null>(null)

  const select = useCallback(
    (nextCustomer: string | null, nextPet?: string | null) => {
      const q = new URLSearchParams()
      if (nextCustomer) q.set("customer", nextCustomer)
      if (nextCustomer && nextPet) q.set("pet", nextPet)
      const qs = q.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [router, pathname]
  )

  const reloadList = useCallback(() => {
    listCustomers()
      .then((rows) => {
        setCustomers(rows)
        setListError(null)
      })
      .catch((err: { message?: string }) => setListError(err?.message || "unknown error"))
  }, [])

  useEffect(reloadList, [reloadList])

  // Link with only ?pet=... : find the owner
  useEffect(() => {
    if (customerId || !petId) return
    getPetOwnerId(petId)
      .then((owner) => owner && select(owner, petId))
      .catch(() => {})
  }, [customerId, petId, select])

  const loadDetail = useCallback((id: string) => {
    return getCustomer(id)
      .then(setDetail)
      .catch(() => setDetail(null))
  }, [])

  useEffect(() => {
    if (customerId) loadDetail(customerId)
  }, [customerId, loadDetail])

  // iPad: show the first customer when nothing is chosen yet
  useEffect(() => {
    if (!customerId && !petId && customers?.length && window.matchMedia("(min-width: 768px)").matches) {
      select(customers[0].id)
    }
  }, [customerId, petId, customers, select])

  const shownDetail = detail && detail.id === customerId ? detail : null
  const showingProfile = Boolean(customerId)

  return (
    <div className="flex flex-col gap-4">
      <div className={cn(showingProfile && "hidden md:block")}>
        <PageHeader title="Customers" />
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(280px,340px)_1fr] md:items-start">
        <div
          className={cn(
            "md:sticky md:top-0 md:flex md:h-[calc(100dvh-112px)] md:flex-col",
            showingProfile && "hidden"
          )}
        >
          <CustomerList
            customers={customers}
            loadError={listError}
            selectedId={customerId}
            onSelect={(id) => select(id)}
            onAdd={() => setAdding(true)}
          />
        </div>

        <div className={cn("min-w-0", !showingProfile && "hidden md:block")}>
          {shownDetail ? (
            <CustomerProfile
              customer={shownDetail}
              selectedPetId={petId}
              onSelectPet={(id) => select(shownDetail.id, id)}
              onBack={() => select(null)}
              onChanged={(selectPetId) => {
                loadDetail(shownDetail.id)
                reloadList()
                if (selectPetId) select(shownDetail.id, selectPetId)
              }}
            />
          ) : customerId ? (
            <p className="px-1 py-6 text-[14px] text-muted-foreground">Loading…</p>
          ) : (
            <p className="px-1 py-6 text-[14px] text-muted-foreground">Choose a customer.</p>
          )}
        </div>
      </div>

      <CustomerFormDialog
        open={adding}
        onOpenChange={setAdding}
        onSaved={(created) => {
          setAdding(false)
          reloadList()
          select(created.id)
          setFirstPetFor(created)
        }}
      />
      {firstPetFor ? (
        <PetFormDialog
          open
          onOpenChange={(o) => !o && setFirstPetFor(null)}
          customerId={firstPetFor.id}
          ownerName={firstPetFor.name}
          onSaved={(newPetId) => {
            const owner = firstPetFor.id
            setFirstPetFor(null)
            reloadList()
            loadDetail(owner)
            select(owner, newPetId)
          }}
        />
      ) : null}
    </div>
  )
}
