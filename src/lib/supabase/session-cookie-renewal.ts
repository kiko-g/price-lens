import type { NextRequest, NextResponse } from "next/server"

/**
 * Safari (ITP) caps cookies written by script at 7 days, and the browser Supabase client
 * writes its session cookies from script. Without renewal, a visitor who skips a week loses
 * their anonymous account. Re-sending the same cookies from the server lifts that cap.
 */
export const SESSION_RENEWED_COOKIE = "lince_session_renewed"

const RENEW_INTERVAL_SECONDS = 24 * 60 * 60

/** Same as @supabase/ssr's defaults, so the renewed cookie matches the one the client writes. */
const AUTH_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax",
  httpOnly: false,
  maxAge: 400 * 24 * 60 * 60,
} as const

export function isSessionCookie(name: string): boolean {
  return name.startsWith("sb-") && name.includes("-auth-token") && !name.endsWith("-code-verifier")
}

export function shouldRenewSessionCookies(request: NextRequest): boolean {
  if (request.method !== "GET") return false
  if (request.headers.get("sec-fetch-dest") !== "document") return false
  return !request.cookies.has(SESSION_RENEWED_COOKIE)
}

/** Skips cookies the Supabase client already set on this response (e.g. after a token refresh). */
export function renewSessionCookies(request: NextRequest, response: NextResponse): void {
  for (const { name, value } of request.cookies.getAll()) {
    if (!isSessionCookie(name) || response.cookies.has(name)) continue
    response.cookies.set(name, value, AUTH_COOKIE_OPTIONS)
  }
  response.cookies.set(SESSION_RENEWED_COOKIE, "1", {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    maxAge: RENEW_INTERVAL_SECONDS,
  })
}
