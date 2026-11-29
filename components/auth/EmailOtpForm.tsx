"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { Button } from "@/components/shared/ui/Button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Step = "email" | "code";

function formatOtpSendError(message?: string, status?: number): string {
  const normalized = (message ?? "").toLowerCase();
  if (
    status === 429 ||
    normalized.includes("rate") ||
    normalized.includes("security purposes") ||
    normalized.includes("once every")
  ) {
    return "Espera un momento antes de solicitar otro código.";
  }
  return "No se pudo enviar el código. Verifica tu correo e inténtalo de nuevo.";
}

/**
 * Formulario de inicio de sesión sin contraseña mediante código OTP de 6 dígitos
 * enviado al correo electrónico del usuario.
 */
export function EmailOtpForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [cooldown]);

  const normalizedEmail = email.trim().toLowerCase();

  async function handleSendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!normalizedEmail) {
      setErrorMessage("Ingresa un correo electrónico válido.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage(
        "Supabase no está configurado. Verifica tus variables de entorno.",
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          shouldCreateUser: true,
        },
      });

      if (error) {
        setErrorMessage(formatOtpSendError(error.message, error.status));
        return;
      }

      setStep("code");
      setCode("");
      setCooldown(60);
      setInfoMessage("Te enviamos un código de 6 dígitos a tu correo.");
    } catch {
      setErrorMessage(
        "Ocurrió un error al enviar el código. Inténtalo de nuevo.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const cleanCode = code.replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setErrorMessage("Ingresa el código completo de 6 dígitos.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage(
        "Supabase no está configurado. Verifica tus variables de entorno.",
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token: cleanCode,
        type: "email",
      });

      if (error) {
        setErrorMessage(
          "El código es incorrecto o ya expiró. Verifica e inténtalo de nuevo.",
        );
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setErrorMessage(
        "No se pudo verificar el código. Inténtalo nuevamente.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendCode() {
    if (cooldown > 0 || resending) return;
    setErrorMessage(null);
    setInfoMessage(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage(
        "Supabase no está configurado. Verifica tus variables de entorno.",
      );
      return;
    }

    setResending(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          shouldCreateUser: true,
        },
      });

      if (error) {
        setErrorMessage(formatOtpSendError(error.message, error.status));
        return;
      }

      setCooldown(60);
      setInfoMessage("Te enviamos un nuevo código a tu correo.");
    } catch {
      setErrorMessage(
        "Ocurrió un error al reenviar el código. Inténtalo de nuevo.",
      );
    } finally {
      setResending(false);
    }
  }

  function handleChangeEmail() {
    setStep("email");
    setCode("");
    setErrorMessage(null);
    setInfoMessage(null);
  }

  return (
    <div className="w-full space-y-3">
      {infoMessage && (
        <p
          role="status"
          className="bg-primary-soft text-primary border-primary/25 rounded-xl border px-3.5 py-2.5 text-center text-xs font-medium"
        >
          {infoMessage}
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="bg-danger-soft text-danger border-danger/30 rounded-xl border px-3.5 py-2.5 text-center text-xs font-medium"
        >
          {errorMessage}
        </p>
      )}

      {step === "email" ? (
        <form onSubmit={handleSendCode} className="space-y-3">
          <div>
            <label
              htmlFor="otp-email"
              className="text-muted-foreground mb-1.5 block text-xs font-semibold tracking-wide uppercase"
            >
              Correo electrónico
            </label>
            <input
              id="otp-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Escribe tu correo electrónico"
              className="bg-background border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/25 w-full rounded-xl border px-3.5 py-2.5 text-sm transition-all focus:ring-2 focus:outline-none"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            className="w-full rounded-2xl"
          >
            <Mail className="h-4 w-4" />
            <span>{loading ? "Enviando código..." : "Enviar código al correo"}</span>
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyCode} className="space-y-3">
          <div className="bg-muted/60 border-border flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs">
            <span className="text-foreground truncate font-medium">
              {normalizedEmail}
            </span>
            <button
              type="button"
              onClick={handleChangeEmail}
              className="text-primary shrink-0 cursor-pointer font-semibold hover:underline"
            >
              Cambiar correo
            </button>
          </div>

          <div>
            <label
              htmlFor="otp-code"
              className="text-muted-foreground mb-1.5 block text-xs font-semibold tracking-wide uppercase"
            >
              Código de 6 dígitos
            </label>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
              className="bg-background border-border text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/25 w-full rounded-xl border px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em] tabular-nums transition-all focus:ring-2 focus:outline-none"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            className="w-full rounded-2xl"
          >
            <span>{loading ? "Verificando..." : "Verificar y entrar"}</span>
          </Button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleResendCode}
              disabled={cooldown > 0 || resending}
              className="text-muted-foreground hover:text-foreground cursor-pointer text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
            >
              {resending
                ? "Reenviando código..."
                : cooldown > 0
                  ? `Reenviar en ${cooldown}s`
                  : "Reenviar código"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
