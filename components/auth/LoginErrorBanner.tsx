"use client";

import { useSearchParams } from "next/navigation";

/**
 * Muestra un aviso amigable cuando la redirección de OAuth devuelve `?error=auth`.
 */
export function LoginErrorBanner() {
  const searchParams = useSearchParams();
  const hasAuthError = searchParams.get("error") === "auth";

  if (!hasAuthError) return null;

  return (
    <div
      role="alert"
      className="bg-danger-soft text-danger border-danger/30 w-full rounded-xl border px-3.5 py-2.5 text-center text-xs font-medium"
    >
      No se pudo completar el inicio de sesión con Google. Por favor, inténtalo
      de nuevo.
    </div>
  );
}
