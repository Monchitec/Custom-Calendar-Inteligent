import { NextResponse } from "next/server";
import {
  isWebPushConfigured,
  sendPushToSubscription,
} from "@/lib/push/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface SendPushBody {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
}

function sanitizeInternalUrl(raw?: string): string {
  const trimmed = raw?.trim() || "";
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    trimmed.length <= 300
  ) {
    return trimmed;
  }
  return "/";
}

export async function POST(request: Request) {
  try {
    if (!isWebPushConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Las claves VAPID no están configuradas." },
        { status: 500 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: "No autorizado." },
        { status: 401 },
      );
    }

    const payload = (await request.json().catch(() => ({}))) as SendPushBody;
    const title = (payload.title?.trim() || "Calendayo").slice(0, 120);
    const body = (
      payload.body?.trim() ||
      "¡Notificaciones Push activadas! Recibirás tus avisos incluso con la app cerrada."
    ).slice(0, 500);
    const url = sanitizeInternalUrl(payload.url);
    const tag = (payload.tag?.trim() || "calendayo-push").slice(0, 100);

    const { data: subs, error } = await supabase
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", user.id);

    if (error) {
      const tableMissing = error.code === "42P01" || error.code === "PGRST205";
      return NextResponse.json(
        {
          ok: false,
          error: tableMissing
            ? "Falta crear la tabla push_subscriptions en Supabase."
            : error.message,
        },
        { status: 500 },
      );
    }

    if (!subs || subs.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "No tienes dispositivos suscritos a notificaciones Push.",
        },
        { status: 404 },
      );
    }

    let sent = 0;
    let failed = 0;
    const expiredEndpoints: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        const result = await sendPushToSubscription(sub, {
          title,
          body,
          url,
          tag,
        });
        if (result.ok) {
          sent += 1;
        } else {
          failed += 1;
          if (result.expired) {
            expiredEndpoints.push(sub.endpoint);
          }
        }
      }),
    );

    if (expiredEndpoints.length > 0) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .eq("user_id", user.id)
        .in("endpoint", expiredEndpoints);
    }

    return NextResponse.json({
      ok: sent > 0,
      sent,
      failed,
      error:
        sent === 0 ? "No se pudo entregar a ningún dispositivo." : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
