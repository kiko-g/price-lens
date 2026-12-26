"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { createAdminClient, createClient } from "@/lib/supabase/server"
import { headers } from "next/headers"

const REVIEWER_LOGIN_PATH = "/login/reviewer"

const safeNextPath = (raw: unknown): string =>
  typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/profile"

/**
 * Email + password sign-in used by the dedicated reviewer account (and any other
 * password user created via the Supabase admin API). Consumers keep Google OAuth;
 * this action is only reachable from /login/reviewer and never creates accounts.
 */
export async function signInWithPassword(formData: FormData) {
  const email = formData.get("email")
  const password = formData.get("password")
  const next = safeNextPath(formData.get("next"))

  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    redirect(`${REVIEWER_LOGIN_PATH}?error=missing`)
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })

  if (error) {
    console.error("[signInWithPassword] failed:", error.message)
    redirect(`${REVIEWER_LOGIN_PATH}?error=invalid&next=${encodeURIComponent(next)}`)
  }

  revalidatePath("/", "layout")
  redirect(next)
}

export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient()
  const origin = (await headers()).get("origin")
  const next = formData.get("next") as string | null

  if (!origin) {
    return redirect("/login?error=origin-missing")
  }

  const callbackUrl = next ? `${origin}/auth/callback?next=${encodeURIComponent(next)}` : `${origin}/auth/callback`

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Anonymous visitors keep their user id (and favourites) by attaching Google to it.
  if (user?.is_anonymous) {
    const { data, error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: callbackUrl },
    })
    if (!error && data.url) return redirect(data.url)
    console.error("[signInWithGoogle] linkIdentity failed, falling back to sign-in:", error)
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callbackUrl,
    },
  })

  if (error) {
    console.error(error)
    redirect("/error")
  }

  return redirect(data.url)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath("/", "layout")
}

export async function deleteAccount() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/")

  // Favourites, alerts, lists, achievements and activity cascade from auth.users; product views are kept unlinked.
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id)
  if (error) {
    console.error("[deleteAccount] deleteUser failed:", error)
    throw new Error("Could not delete account")
  }

  const { error: signOutError } = await supabase.auth.signOut()
  if (signOutError) console.error("[deleteAccount] signOut after delete failed:", signOutError)

  revalidatePath("/", "layout")
  redirect("/")
}
