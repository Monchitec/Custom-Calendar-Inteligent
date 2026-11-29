import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { EmailOtpForm } from "@/components/auth/EmailOtpForm";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { LoginErrorBanner } from "@/components/auth/LoginErrorBanner";

export default function LoginPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen w-full items-center justify-center px-4 py-8">
      <div className="bg-card border-border flex w-full max-w-md flex-col items-center rounded-3xl border p-7 shadow-sm sm:p-9">
        <Image
          src="/calendayo-logo.jpg"
          alt="Calendayo"
          width={88}
          height={88}
          priority
          className="rounded-2xl object-contain"
        />

        <h1 className="text-foreground mt-4 text-center text-2xl font-extrabold tracking-tight">
          Calendayo
        </h1>
        <p className="text-muted-foreground mt-2 text-center text-sm leading-relaxed">
          Inicia sesión con tu correo o con Google para sincronizar tus eventos,
          tareas y pagos en todos tus dispositivos.
        </p>

        <div className="mt-7 w-full space-y-4">
          <Suspense fallback={null}>
            <LoginErrorBanner />
          </Suspense>
          <EmailOtpForm />

          <div className="flex items-center gap-3 py-1">
            <div className="border-border flex-1 border-t" />
            <span className="text-muted-foreground text-xs font-medium">
              o continúa con
            </span>
            <div className="border-border flex-1 border-t" />
          </div>

          <GoogleSignInButton />
        </div>

        <div className="text-muted-foreground mt-6 flex items-center gap-3 text-[11px]">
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
