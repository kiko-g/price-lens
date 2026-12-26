import type { SupabaseClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/server"
import { getResend, getFromEmail } from "@/lib/email/resend"
import { getBrand } from "@/lib/brand/server"
import {
  alertSignature,
  decideNotification,
  evaluateScrapeHealth,
  HEALTH_CONFIG,
  type HealthNotificationState,
  type HealthReport,
  type NotificationDecision,
} from "@/lib/business/scrape-health"
import type { Database, Json } from "@/types/supabase"

export const maxDuration = 30

const STATE_KEY = "scrape_health"

/**
 * Scrape health check (cron, every 8h).
 *
 * Signals: scrape success rate, overdue products per scraped store against the
 * budget-fitted refresh intervals, demand-product freshness, and HTTP 403 spikes.
 * Limited stores (e.g. Continente) are listed but never alert.
 *
 * Notifies on a new or changed problem, once a day while it persists, and once when
 * it clears. Last notification lives in `app_settings` under `scrape_health`.
 *
 * Delivery (both optional): SCRAPE_ALERT_WEBHOOK_URL (Discord/Slack), SCRAPE_ALERT_EMAIL (Resend).
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization")
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabase = createAdminClient()
  const now = new Date()
  const report = await evaluateScrapeHealth(supabase, now)
  const signature = alertSignature(report.alerts)

  const previous = await readNotificationState(supabase)
  const decision = decideNotification(previous, report.severity, signature, now)

  let delivered = false
  if (decision) {
    const brand = await getBrand()
    delivered = await deliver(decision, report, brand.displayName)
    if (delivered) {
      await writeNotificationState(supabase, { severity: report.severity, signature, notifiedAt: now.toISOString() })
    }
  }

  console.log(
    `[ScrapeHealth] ${report.severity.toUpperCase()}: ${report.alerts.length} alert(s), notification=${decision ?? "none"}${decision ? ` delivered=${delivered}` : ""}`,
  )
  for (const a of report.alerts) {
    console.log(`  [${a.severity}] ${a.message}`)
  }

  return NextResponse.json({
    status: report.severity,
    alerts: report.alerts,
    limited: report.limited,
    refreshPolicy: report.policy,
    notification: decision,
    delivered,
    checked_at: now.toISOString(),
    config: HEALTH_CONFIG,
  })
}

async function readNotificationState(supabase: SupabaseClient<Database>): Promise<HealthNotificationState | null> {
  const { data, error } = await supabase.from("app_settings").select("value").eq("key", STATE_KEY).maybeSingle()
  if (error) {
    console.error("[ScrapeHealth] Failed to read notification state:", error)
    return null
  }
  return (data?.value as HealthNotificationState | undefined) ?? null
}

async function writeNotificationState(supabase: SupabaseClient<Database>, state: HealthNotificationState) {
  const { error } = await supabase
    .from("app_settings")
    .upsert({ key: STATE_KEY, value: state as unknown as NonNullable<Json>, updated_at: state.notifiedAt })
  if (error) {
    console.error("[ScrapeHealth] Failed to save notification state:", error)
  }
}

/** Returns true when at least one configured channel accepted the message. */
async function deliver(decision: Exclude<NotificationDecision, null>, report: HealthReport, brandName: string) {
  const message = formatMessage(decision, report, brandName)
  let delivered = false

  const webhookUrl = process.env.SCRAPE_ALERT_WEBHOOK_URL
  if (webhookUrl) {
    try {
      await sendWebhook(webhookUrl, message, report.severity)
      delivered = true
    } catch (err) {
      console.error("[ScrapeHealth] Webhook failed:", err)
    }
  }

  const alertEmail = process.env.SCRAPE_ALERT_EMAIL
  if (alertEmail) {
    try {
      await sendEmail(alertEmail, message, brandName)
      delivered = true
    } catch (err) {
      console.error("[ScrapeHealth] Alert email failed:", err)
    }
  }

  return delivered
}

type Message = { title: string; lines: { tone: "critical" | "warn" | "info"; text: string }[] }

function formatMessage(decision: Exclude<NotificationDecision, null>, report: HealthReport, brandName: string): Message {
  const limitedLines = report.limited.map((l) => ({ tone: "info" as const, text: `[LIMITED] ${l.store}: ${l.note}` }))

  if (decision === "resolved") {
    return {
      title: `✅ ${brandName} scrape health: recovered`,
      lines: [{ tone: "info", text: "All scrape health checks are passing again." }, ...limitedLines],
    }
  }

  const emoji = report.severity === "critical" ? "\u{1F6A8}" : "\u26A0\uFE0F"
  const count = report.alerts.length
  return {
    title: `${emoji} ${brandName} scrape health: ${report.severity.toUpperCase()} (${count} alert${count === 1 ? "" : "s"})`,
    lines: [
      ...report.alerts.map((a) => ({ tone: a.severity, text: `[${a.severity.toUpperCase()}] ${a.message}` })),
      ...limitedLines,
    ],
  }
}

async function sendWebhook(url: string, message: Message, severity: HealthReport["severity"]) {
  const color = severity === "critical" ? 0xff0000 : severity === "warn" ? 0xffa500 : 0x16a34a
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: message.title,
      embeds: [
        {
          title: "Scrape Health",
          description: message.lines.map((l) => l.text).join("\n"),
          color,
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  })
  if (!response.ok) {
    throw new Error(`Webhook responded ${response.status}`)
  }
}

const TONE_COLORS = { critical: "#dc2626", warn: "#d97706", info: "#6b7280" } as const

async function sendEmail(to: string, message: Message, brandName: string) {
  const rows = message.lines
    .map((l) => `<li style="margin-bottom:8px;color:${TONE_COLORS[l.tone]}">${l.text}</li>`)
    .join("")

  const { error } = await getResend().emails.send({
    from: getFromEmail(brandName),
    to,
    subject: message.title,
    html: `<div style="font-family:sans-serif;max-width:600px"><h2>${message.title}</h2><ul style="padding-left:16px">${rows}</ul><p style="color:#6b7280;font-size:12px">Sent by /api/admin/alerts/scrape-health · ${new Date().toISOString()}</p></div>`,
  })
  if (error) {
    throw new Error(`Resend rejected the email: ${error.message}`)
  }
}
