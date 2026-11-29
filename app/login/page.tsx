import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { EmailOtpForm } from "@/components/auth/EmailOtpForm";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { LoginErrorBanner } from "@/components/auth/LoginErrorBanner";

export default function LoginPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen w-full items-center justify-center px-4 py-8">
      <div className="bg-card border-border flex w-full max-w-md flex-col items-center rounded-3xl border p-7 shadow-sm sm:p-9">
        <div className="bg-primary text-primary-foreground flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm">
          <Sparkles className="h-7 w-7" />
        </div>

        <h1 className="text-foreground mt-5 text-center text-2xl font-extrabold tracking-tight">
          Calendayo
        </h1>
        <p className="text-muted-foreground mt-2 text-center text-sm leading-relaxed">
          Inicia sesión con Google o con tu correo para sincronizar tus eventos,
          tareas y pagos en todos tus dispositivos.
        </p>

        <div className="mt-7 w-full space-y-4">
          <Suspense fallback={null}>
            <LoginErrorBanner />
          </Suspense>
          <GoogleSignInButton />

          <div className="flex items-center gap-3 py-1">
            <div className="border-border flex-1 border-t" />
            <span className="text-muted-foreground text-xs font-medium">
              o entra con tu correo
            </span>
            <div className="border-border flex-1 border-t" />
          </div>

          <EmailOtpForm />
        </div>

        <Link
          href="/"
          className="text-muted-foreground hover:text-foreground mt-6 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al calendario
        </Link>

        <div className="text-muted-foreground mt-5 flex items-center gap-3 text-[11px]">
          <Link href="/privacidad" className="hover:text-foreground hover:underline">
            Política de Privacidad
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terminos" className="hover:text-foreground hover:underline">
            Términos de Servicio
          </Link>
        </div>
      </div>
    </div>
  );
}
