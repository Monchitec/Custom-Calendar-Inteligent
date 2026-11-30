import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface SubscribePayload {
  endpoint?: string;
  keys?: {
    p256dh?: string;
    auth?: string;
  };
}

function isMissingTableError(code?: string): boolean {
  return code === "42P01" || code === "PGRST205";
}

const EXACT_PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
]);

function isAllowedPushEndpoint(raw: string): boolean {
  if (raw.length > 1000) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password || parsed.port) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      EXACT_PUSH_HOSTS.has(host) ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com")
    );
  } catch {
    return false;
  }
}

export async function GET() {
  try {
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

    const { count, error } = await supabase
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);

    if (error) {
      const tableMissing = isMissingTableError(error.code);
      return NextResponse.json(
        {
          ok: false,
          tableMissing,
          error: tableMissing
            ? "Falta crear la tabla push_subscriptions en Supabase."
            : error.message,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true, count: count ?? 0 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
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

    const payload = (await request.json()) as SubscribePayload;
    const endpoint = payload.endpoint?.trim();
    const p256dh = payload.keys?.p256dh?.trim();
    const auth = payload.keys?.auth?.trim();

    if (
      !endpoint ||
      !p256dh ||
      !auth ||
      p256dh.length > 200 ||
      auth.length > 100 ||
      !isAllowedPushEndpoint(endpoint)
    ) {
      return NextResponse.json(
        { ok: false, error: "Suscripción push inválida." },
        { status: 400 },
      );
    }

    const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        user_agent: userAgent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );

    if (error) {
      const tableMissing = isMissingTableError(error.code);
      return NextResponse.json(
        {
          ok: false,
          tableMissing,
          error: tableMissing
            ? "Falta crear la tabla push_subscriptions en Supabase."
            : error.message,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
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

    const payload = (await request.json()) as { endpoint?: string };
    const endpoint = payload.endpoint?.trim();

    if (!endpoint || endpoint.length > 1000) {
      return NextResponse.json(
        { ok: false, error: "Falta el endpoint a eliminar." },
        { status: 400 },
      );
    }

    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .eq("endpoint", endpoint);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
