// Labels for booking codes (the database stores English codes, the UI shows labels).

export const BOOKING_STATUS_LABEL = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_progress: "In progress",
  done: "Done",
  checked_out: "Checked out",
  cancelled: "Cancelled",
} as const

export const CANCEL_REASON_LABEL = {
  customer_asked: "Customer asked",
  no_show: "No-show",
  pet_unwell: "Pet unwell",
  shop_closed: "Shop closed",
  other: "Other",
} as const
