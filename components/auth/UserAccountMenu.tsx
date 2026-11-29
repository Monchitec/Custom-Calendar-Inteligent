"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { Loader2, LogIn, LogOut } from "lucide-react";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

/**
 * Muestra el acceso a `/login` o el avatar del usuario autenticado con un popover
 * para ver su cuenta y cerrar sesión desde el sidebar.
 */
export function UserAccountMenu() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => isSupabaseConfigured());
  const [signingOut, setSigningOut] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let active = true;

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.user ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      setOpen(false);
      setUser(null);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  if (loading) {
    return (
      <div
        aria-hidden="true"
        className="bg-muted h-11 w-14 animate-pulse rounded-2xl"
      />
    );
  }

  if (!user) {
    return (
      <Link
        href="/login"
        title="Iniciar sesión"
        className="border-border bg-card text-foreground hover:bg-card-hover flex h-11 w-14 flex-col items-center justify-center gap-0.5 rounded-2xl border text-[10px] font-semibold transition-colors"
      >
        <LogIn className="text-primary h-4 w-4" />
        <span>Entrar</span>
      </Link>
    );
  }

  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const displayName =
    (typeof metadata?.full_name === "string" && metadata.full_name) ||
    (typeof metadata?.name === "string" && metadata.name) ||
    user.email?.split("@")[0] ||
    "Usuario";
  const avatarUrl =
    (typeof metadata?.avatar_url === "string" && metadata.avatar_url) ||
    (typeof metadata?.picture === "string" && metadata.picture) ||
    null;
  const initial = displayName.trim().charAt(0).toUpperCase() || "U";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Cuenta de ${displayName}`}
        title={displayName}
        className="border-border bg-card hover:bg-card-hover focus-visible:ring-primary focus-visible:ring-offset-background flex h-11 w-14 cursor-pointer items-center justify-center rounded-2xl border transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <span className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold">
            {initial}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="border-border bg-card absolute bottom-0 left-full z-50 ml-2.5 w-64 rounded-2xl border p-3.5 shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="bg-primary text-primary-foreground flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                {initial}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-foreground truncate text-sm font-bold">
                {displayName}
              </p>
              {user.email && (
                <p className="text-muted-foreground truncate text-xs">
                  {user.email}
                </p>
              )}
            </div>
          </div>

          <div className="border-border my-3 border-t" />

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            disabled={signingOut}
            className="text-danger hover:bg-danger-soft flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            <span>{signingOut ? "Cerrando sesión..." : "Cerrar sesión"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
