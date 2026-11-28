import { createBrowserClient } from "@supabase/ssr"

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env"

/** Supabase client for code running in the browser (on the iPad). */
export function getSupabase() {
  // createBrowserClient reuses one client per page, so calling this often is fine.
  return createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
}
