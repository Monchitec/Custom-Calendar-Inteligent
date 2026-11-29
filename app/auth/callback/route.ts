import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Intercambia el código OAuth devuelto por Google/Supabase por una sesión
 * persistente en cookies y redirige al destino solicitado.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        const forwardedHost = request.headers.get("x-forwarded-host");
        const isLocalEnv = process.env.NODE_ENV === "development";
        const redirectBase =
          !isLocalEnv && forwardedHost ? `https://${forwardedHost}` : origin;

        return NextResponse.redirect(`${redirectBase}${next}`);
      }
    } catch {
      // Redirigir abajo al estado de error
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
