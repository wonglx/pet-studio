import { ShopLogo } from "@/components/layout/shop-logo"

import { SignInForm } from "./sign-in-form"

export const metadata = { title: "Sign in · Joey's Pet Studio" }

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-[380px] flex-col items-center rounded-xl border border-border bg-card px-6 py-8">
        <ShopLogo size={84} />
        <h1 className="mt-4 text-section-title">Joey&apos;s Pet Studio</h1>
        <p className="mt-1 mb-6 text-center text-[13px] text-muted-foreground">
          Sign this iPad in with the shop account. You only need to do this once.
        </p>
        <SignInForm />
      </div>
    </main>
  )
}
