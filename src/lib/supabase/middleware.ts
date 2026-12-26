import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { canAccessAdmin, evaluateReviewerRequest, isAdminPath, isReviewer, requiresRoleCheck } from "@/lib/auth/roles"
import { renewSessionCookies, shouldRenewSessionCookies } from "@/lib/supabase/session-cookie-renewal"

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
        },
      },
    },
  )

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: DO NOT REMOVE auth.getUser()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Skip auth check if DISABLE_ADMIN_AUTH is set (for development testing only)
  if (process.env.DISABLE_ADMIN_AUTH === "true" && process.env.NODE_ENV === "development") {
    return supabaseResponse
  }

  // Allow authenticated automation (Vercel cron / QStash) on any API route.
  // Vercel sends `Authorization: Bearer ${CRON_SECRET}` on cron invocations.
  // NOTE: do not reintroduce a hardcoded path allowlist here — that is how
  // price-stats-worker and scrape-health silently 401'd for months.
  if (process.env.CRON_SECRET && pathname.startsWith("/api/")) {
    const authHeader = request.headers.get("authorization")
    if (authHeader === `Bearer ${process.env.CRON_SECRET}`) {
      return supabaseResponse
    }
  }

  // Define protected routes that require authentication
  const protectedRoutes = ["/profile", "/admin", "/api/admin"]

  // Anonymous users (no identity yet) are treated as signed out on protected routes.
  const hasIdentity = Boolean(user && !user.is_anonymous)
  if (!hasIdentity && protectedRoutes.some((path) => pathname.startsWith(path))) {
    // For API routes, return 401 Unauthorized
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    // For page routes, redirect to login
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    url.searchParams.set("next", pathname)
    return NextResponse.redirect(url)
  }

  // Admin routes require an admin-capable role (admin or read-only reviewer), both pages and API.
  // Elevated non-admin API routes (insert price, scrape/add product, priorities) also need the
  // role so the reviewer can be denied there. Regular users keep their existing behaviour.
  if (user && requiresRoleCheck(pathname)) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single()
    const role = profile?.role ?? null

    if (isAdminPath(pathname) && !canAccessAdmin(role)) {
      // For API routes, return 403 Forbidden
      if (pathname.startsWith("/api/admin")) {
        return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 })
      }
      // For page routes, redirect to home
      const url = request.nextUrl.clone()
      url.pathname = "/"
      return NextResponse.redirect(url)
    }

    // Reviewer is read-only: fail closed on every mutation (including GET endpoints with
    // side effects and server-action POSTs to /admin pages).
    if (isReviewer(role)) {
      const verdict = evaluateReviewerRequest(request.method, pathname, request.nextUrl.searchParams)
      if (!verdict.allowed) {
        console.warn(`[middleware] reviewer denied: ${verdict.reason}`)
        return NextResponse.json({ error: "Forbidden: reviewer role is read-only" }, { status: 403 })
      }
    }
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  if (user && shouldRenewSessionCookies(request)) {
    renewSessionCookies(request, supabaseResponse)
  }

  return supabaseResponse
}
