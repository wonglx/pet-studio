import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env"

/**
 * Runs before every page loads. It does one quick check:
 *   - iPad not signed in to the shop account  -> go to /sign-in
 *   - already signed in but on /sign-in       -> go to /lock (PIN screen)
 * It also keeps the Supabase sign-in fresh (renews it before it expires).
 *
 * Which staff member is unlocked (the PIN) is checked by the app and, more
 * importantly, by the database rules, which hide all data until a PIN is entered.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  const signedIn = Boolean(data?.claims)
  const path = request.nextUrl.pathname

  if (!signedIn && path !== "/sign-in") return redirectKeepingCookies(request, response, "/sign-in")
  if (signedIn && path === "/sign-in") return redirectKeepingCookies(request, response, "/lock")

  return response
}

/** Redirect, but keep any renewed sign-in cookies. */
function redirectKeepingCookies(request: NextRequest, from: NextResponse, to: string) {
  const redirect = NextResponse.redirect(new URL(to, request.url))
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}

export const config = {
  // Skip images, icons and other static files.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|manifest.webmanifest|logo.svg|icons/).*)",
  ],
}
