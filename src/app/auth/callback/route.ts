import type { SupabaseClient, User } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

/** Returned when an anonymous visitor tries to link a Google account that already has a Lince user. */
const IDENTITY_ALREADY_EXISTS = "identity_already_exists"

/**
 * The profile row is created when the auth user is inserted. Anonymous users have no name
 * or avatar then, so copy them from Google once the identity is linked.
 */
async function fillProfileFromIdentity(supabase: SupabaseClient, user: User) {
  const identityData = user.identities?.find((identity) => identity.provider === "google")?.identity_data
  const fullName = user.user_metadata?.full_name ?? identityData?.full_name ?? identityData?.name
  const avatarUrl = user.user_metadata?.avatar_url ?? identityData?.avatar_url ?? identityData?.picture
  if (!fullName && !avatarUrl) return

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName ?? null, avatar_url: avatarUrl ?? null })
    .eq("id", user.id)
    .is("full_name", null)
  if (error) console.error("[auth/callback] profile backfill failed:", error)
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")

  // validate `next` as a safe same-origin path (prevent open redirects like //evil.example)
  const raw = searchParams.get("next") ?? "/"
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/"

  const oauthErr = searchParams.get("error_description") ?? searchParams.get("error")
  if (process.env.NODE_ENV === "development" && oauthErr) {
    console.error("[auth/callback] OAuth redirect error param:", oauthErr)
  }

  if (searchParams.get("error_code") === IDENTITY_ALREADY_EXISTS) {
    const supabase = await createClient()
    const callbackUrl = `${origin}/auth/callback?next=${encodeURIComponent(next)}`
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl },
    })
    if (!error && data.url) return NextResponse.redirect(data.url)
    console.error("[auth/callback] fallback sign-in for existing Google account failed:", error)
  }

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      await fillProfileFromIdentity(supabase, data.user)
      const separator = next.includes("?") ? "&" : "?"
      return NextResponse.redirect(`${origin}${next}${separator}welcome=1`)
    }
    if (process.env.NODE_ENV === "development") {
      console.error("[auth/callback] exchangeCodeForSession failed:", error.message, error)
    }
  }

  // return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/auth/auth-code-error`)
}
