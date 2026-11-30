import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/types/supabase"

/** Cookie-free reads whose result can be shared by all shoppers. */
export function createPublicClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
