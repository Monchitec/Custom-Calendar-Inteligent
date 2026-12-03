import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { buildIcsEvent } from "@/lib/ics";
import {
  isWebPushConfigured,
  sendPushToSubscription,
  type StoredPushSubscription,
} from "@/lib/push/server";
import { projectEventOccurrences } from "@/lib/recurrence";
import type { CalendarEvent } from "@/types/calendar";

const WINDOW_MINUTES = 5;
const DEFAULT_TIMEZONE = "America/Lima";

interface EventRow {
  id: string;
  user_id: string;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  all_day: boolean;
  profile_id: string;
  location: string | null;
  notes: string | null;
  recurrence: CalendarEvent["recurrence"] | null;
  reminder_minutes: number | null;
  completed: boolean | null;
  excluded_dates: string[] | null;
}

interface ProfileRow {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  email_notifications: boolean | null;
}

interface PushSubRow extends StoredPushSubscription {
  user_id: string;
}

interface AppSettingsRow {
  user_id: string;
  preferences: { timeZone?: string } | null;
}

function getZonedNow(
  timeZone: string,
  fallbackTimeZone: string,
): {
  resolvedTimeZone: string;
  dateKey: string;
  nowMinutes: number;
  hhmm: string;
} {
  let resolvedTimeZone = timeZone;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: resolvedTimeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
  } catch {
    resolvedTimeZone = fallbackTimeZone;
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: resolvedTimeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
  }

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hourNum = Number(get("hour")) % 24;
  const minuteNum = Number(get("minute"));
  const hh = String(hourNum).padStart(2, "0");
  const mm = String(minuteNum).padStart(2, "0");

  return {
    resolvedTimeZone,
    dateKey: `${year}-${month}-${day}`,
    nowMinutes: hourNum * 60 + minuteNum,
    hhmm: `${hh}:${mm}`,
  };
}

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader === `Bearer ${secret}`) return true;

  const url = new URL(request.url);
  if (url.searchParams.get("secret") === secret) return true;

  return false;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createMailTransporter() {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, "");
  if (!smtpUser || !smtpPass) return null;

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const transporter = smtpHost
    ? nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      })
    : nodemailer.createTransport({
        service: "gmail",
        auth: { user: smtpUser, pass: smtpPass },
      });

  return { transporter, smtpUser };
}

async function runReminders(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: "No autorizado." },
      { status: 401 },
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor.",
      },
      { status: 500 },
    );
  }

  const defaultTimeZone = process.env.APP_TIMEZONE?.trim() || DEFAULT_TIMEZONE;
  const twoDaysAgoIso = new Date(
    Date.now() - 2 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const [eventsRes, profilesRes, subsRes, sentRes, settingsRes] =
    await Promise.all([
      supabase
        .from("events")
        .select(
          "id, user_id, title, date, start_time, end_time, all_day, profile_id, location, notes, recurrence, reminder_minutes, completed, excluded_dates",
        )
        .eq("all_day", false)
        .not("start_time", "is", null)
        .not("reminder_minutes", "is", null),
      supabase
        .from("profiles")
        .select("id, user_id, name, email, email_notifications"),
      supabase
        .from("push_subscriptions")
        .select("user_id, endpoint, p256dh, auth"),
      supabase
        .from("notifications")
        .select("id")
        .like("id", "ntf:evt:%")
        .gte("timestamp", twoDaysAgoIso),
      supabase.from("app_settings").select("user_id, preferences"),
    ]);

  if (eventsRes.error) {
    return NextResponse.json(
      { ok: false, error: eventsRes.error.message },
      { status: 500 },
    );
  }

  const events = (eventsRes.data ?? []) as EventRow[];
  const profiles = (profilesRes.data ?? []) as ProfileRow[];
  const subs = (subsRes.data ?? []) as PushSubRow[];
  const settingsRows = (settingsRes.data ?? []) as AppSettingsRow[];
  const alreadySentIds = new Set(
    ((sentRes.data ?? []) as Array<{ id: string }>).map((r) => r.id),
  );

  const tzByUser = new Map<string, string>();
  for (const s of settingsRows) {
    const tz = s.preferences?.timeZone?.trim();
    if (tz) tzByUser.set(s.user_id, tz);
  }

  const zonedCache = new Map<string, ReturnType<typeof getZonedNow>>();
  const getUserZonedNow = (userId: string) => {
    const tz = tzByUser.get(userId) || defaultTimeZone;
    let cached = zonedCache.get(tz);
    if (!cached) {
      cached = getZonedNow(tz, defaultTimeZone);
      zonedCache.set(tz, cached);
    }
    return cached;
  };

  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const subsByUser = new Map<string, StoredPushSubscription[]>();
  for (const s of subs) {
    const list = subsByUser.get(s.user_id) ?? [];
    list.push({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth });
    subsByUser.set(s.user_id, list);
  }

  const pushReady = isWebPushConfigured();
  const mail = createMailTransporter();

  let triggered = 0;
  let pushSent = 0;
  let emailsSent = 0;
  const expiredEndpoints: string[] = [];

  for (const row of events) {
    if (row.completed || !row.start_time || row.reminder_minutes === null) {
      continue;
    }

    const { dateKey, nowMinutes } = getUserZonedNow(row.user_id);

    const event: CalendarEvent = {
      id: row.id,
      title: row.title,
      date: row.date,
      startTime: row.start_time,
      endTime: row.end_time ?? undefined,
      allDay: false,
      profileId: row.profile_id,
      location: row.location ?? undefined,
      notes: row.notes ?? undefined,
      recurrence: row.recurrence ?? "none",
      reminderMinutes: row.reminder_minutes,
      completed: Boolean(row.completed),
      excludedDates: Array.isArray(row.excluded_dates)
        ? row.excluded_dates
        : undefined,
    };

    if (projectEventOccurrences(event, dateKey, dateKey).length === 0) {
      continue;
    }

    const [eh, em] = row.start_time.split(":").map(Number);
    if (Number.isNaN(eh) || Number.isNaN(em)) continue;

    const triggerMinutes = eh * 60 + em - row.reminder_minutes;
    const diff = nowMinutes - triggerMinutes;
    if (diff < 0 || diff >= WINDOW_MINUTES) continue;

    const dedupId = `ntf:evt:${row.id}:${dateKey}:${row.start_time}`;
    if (alreadySentIds.has(dedupId)) continue;

    const leadText =
      row.reminder_minutes === 0
        ? `Comienza ahora (${row.start_time})`
        : `En ${row.reminder_minutes} min (${row.start_time})`;
    const body = row.location ? `${leadText} · ${row.location}` : leadText;
    const notifTitle = `Recordatorio: ${row.title}`;

    // Registrar primero en notifications para evitar duplicados concurrentes
    const { error: insertError } = await supabase.from("notifications").insert({
      id: dedupId,
      user_id: row.user_id,
      title: notifTitle,
      body,
      timestamp: new Date().toISOString(),
      read: false,
      kind: "event",
      link: `/?event=${row.id}`,
    });

    if (insertError) {
      // Si ya existía por carrera concurrente, omitir
      continue;
    }

    alreadySentIds.add(dedupId);
    triggered += 1;

    // 1. Enviar Web Push al celular/dispositivos suscritos
    if (pushReady) {
      const userSubs = subsByUser.get(row.user_id) ?? [];
      await Promise.all(
        userSubs.map(async (sub) => {
          const result = await sendPushToSubscription(sub, {
            title: notifTitle,
            body,
            url: `/?event=${row.id}`,
            tag: dedupId,
          });
          if (result.ok) {
            pushSent += 1;
          } else if (result.expired) {
            expiredEndpoints.push(sub.endpoint);
          }
        }),
      );
    }

    // 2. Enviar correo SMTP si el perfil tiene notificaciones por correo activas
    const profile = profileById.get(row.profile_id);
    if (mail && profile?.email && profile.email_notifications) {
      try {
        const safeTitle = escapeHtml(row.title);
        const safeBody = escapeHtml(body);
        const safeProfile = escapeHtml(profile.name);
        const safeLocation = row.location ? escapeHtml(row.location) : "";

        await mail.transporter.sendMail({
          from: `"Calendayo" <${mail.smtpUser}>`,
          replyTo: mail.smtpUser,
          to: profile.email.trim(),
          subject: notifTitle,
          text: `Hola ${profile.name},\n\nTienes un evento próximo:\nEvento: ${row.title}\nHorario: ${body}${row.location ? `\nUbicación: ${row.location}` : ""}\n\nCalendayo`,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:20px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;"><h2 style="margin:0 0 8px;color:#0f172a;">${safeTitle}</h2><p style="margin:0 0 12px;color:#334155;">Hola <strong>${safeProfile}</strong>, tienes un evento próximo: <strong>${safeBody}</strong></p>${safeLocation ? `<p style="margin:0;color:#475569;">Ubicación: ${safeLocation}</p>` : ""}</div>`,
          attachments: [
            {
              filename: "evento.ics",
              content: buildIcsEvent({
                title: row.title,
                date: dateKey,
                allDay: false,
                startTime: row.start_time,
                endTime: row.end_time ?? undefined,
                location: row.location ?? undefined,
              }),
              contentType: "text/calendar; charset=utf-8; method=PUBLISH",
            },
          ],
        });
        emailsSent += 1;
      } catch (err) {
        console.error("[Cron Email Error]", err);
      }
    }
  }

  if (expiredEndpoints.length > 0) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .in("endpoint", expiredEndpoints);
  }

  const fallbackNow = getZonedNow(defaultTimeZone, DEFAULT_TIMEZONE);
  const detectedZones = Array.from(new Set(tzByUser.values()));
  const queryErrors: Record<string, string> = {};
  if (profilesRes.error) queryErrors.profiles = profilesRes.error.message;
  if (subsRes.error) queryErrors.push_subscriptions = subsRes.error.message;
  if (sentRes.error) queryErrors.notifications = sentRes.error.message;
  if (settingsRes.error) queryErrors.app_settings = settingsRes.error.message;

  return NextResponse.json(
    {
      ok: true,
      defaultTimeZone: fallbackNow.resolvedTimeZone,
      userTimeZones: detectedZones,
      dateKey: fallbackNow.dateKey,
      time: fallbackNow.hhmm,
      checkedEvents: events.length,
      subsCount: subs.length,
      pushReady,
      mailReady: Boolean(mail),
      triggered,
      pushSent,
      emailsSent,
      ...(Object.keys(queryErrors).length > 0 ? { queryErrors } : {}),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}

export async function GET(request: Request) {
  return runReminders(request);
}

export async function POST(request: Request) {
  return runReminders(request);
}
