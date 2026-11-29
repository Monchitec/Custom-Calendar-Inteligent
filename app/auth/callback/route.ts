import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_FORWARDED_HOSTS = new Set(["calendayo.com", "www.calendayo.com"]);

/**
 * Intercambia el código OAuth devuelto por Google/Supabase por una sesión
 * persistente adjuntando las cookies directamente al `NextResponse.redirect`.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (code && url && key) {
    try {
      const forwardedHost = request.headers.get("x-forwarded-host")?.trim();
      const isLocalEnv = process.env.NODE_ENV === "development";
      const redirectBase =
        !isLocalEnv &&
        forwardedHost &&
        ALLOWED_FORWARDED_HOSTS.has(forwardedHost.toLowerCase())
          ? `https://${forwardedHost}`
          : origin;

      const response = NextResponse.redirect(`${redirectBase}${next}`);

      const supabase = createServerClient(url, key, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options);
            });
          },
        },
      });

      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (!error) {
        return response;
      }
    } catch {
      // Redirigir abajo al estado de error
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
