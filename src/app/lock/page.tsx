import { ShopLogo } from "@/components/layout/shop-logo"

import { LockScreen } from "./lock-screen"

export const metadata = { title: "Unlock · Joey's Pet Studio" }

/** Staff PIN screen. Shown at start, after "Lock", and after 10 idle minutes. */
export default function LockPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 pt-[max(40px,env(safe-area-inset-top))] pb-10">
      <ShopLogo size={72} className="mb-6" />
      <LockScreen />
    </main>
  )
}
