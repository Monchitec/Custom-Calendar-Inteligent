import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata: Metadata = {
  title: "Términos de Servicio · Calendayo",
  description: "Condiciones de uso de la aplicación Calendayo.",
};

export default function TerminosPage() {
  return (
    <div className="bg-background text-foreground min-h-screen w-full px-4 py-10 sm:px-6">
      <div className="bg-card border-border mx-auto w-full max-w-3xl rounded-3xl border p-6 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary text-primary-foreground flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-foreground text-xl font-extrabold tracking-tight sm:text-2xl">
                Términos de Servicio
              </h1>
              <p className="text-muted-foreground text-xs font-medium">
                Calendayo · https://calendayo.com
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al inicio de sesión
          </Link>
        </div>

        <div className="border-border my-6 border-t" />

        <div className="text-muted-foreground space-y-6 text-sm leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              1. Descripción del servicio
            </h2>
            <p>
              <strong className="text-foreground">Calendayo</strong> es una
              herramienta web de organización personal diseñada para gestionar
              eventos, tareas, checklists, recordatorios de pagos y alarmas en
              un entorno privado sincronizado en la nube.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              2. Acceso y responsabilidad de la cuenta
            </h2>
            <p>
              El acceso se realiza mediante autenticación con Google. Eres
              responsable de mantener la seguridad de tu cuenta de Google y de
              toda la actividad e información que registres dentro de tu espacio
              en Calendayo.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              3. Uso aceptable
            </h2>
            <p>
              Te comprometes a utilizar la plataforma de forma lícita y
              respetuosa, sin intentar vulnerar la seguridad del servicio,
              acceder a cuentas ajenas ni interferir con el funcionamiento normal
              de la aplicación.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              4. Disponibilidad del servicio
            </h2>
            <p>
              Calendayo se ofrece &ldquo;tal cual&rdquo; y &ldquo;según
              disponibilidad&rdquo;. Aunque procuramos mantener el servicio
              activo y tus datos respaldados, no garantizamos disponibilidad
              ininterrumpida ante mantenimientos o fallos de terceros.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              5. Contacto
            </h2>
            <p>
              Si tienes dudas sobre estos términos o sobre el servicio, puedes
              contactarnos en{" "}
              <a
                href="mailto:help@calendayo.com"
                className="text-primary font-semibold hover:underline"
              >
                help@calendayo.com
              </a>
              .
            </p>
          </section>
        </div>

        <div className="border-border mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs">
          <Link
            href="/privacidad"
            className="text-primary font-semibold hover:underline"
          >
            Ver Política de Privacidad
          </Link>
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground font-semibold transition-colors"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
