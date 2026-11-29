import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Política de Privacidad · Calendayo",
  description:
    "Información sobre cómo Calendayo protege y utiliza tus datos personales.",
};

export default function PrivacidadPage() {
  return (
    <div className="bg-background text-foreground min-h-screen w-full px-4 py-10 sm:px-6">
      <div className="bg-card border-border mx-auto w-full max-w-3xl rounded-3xl border p-6 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary text-primary-foreground flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-foreground text-xl font-extrabold tracking-tight sm:text-2xl">
                Política de Privacidad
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
              1. Información que recopilamos
            </h2>
            <p>
              Al iniciar sesión en <strong className="text-foreground">Calendayo</strong>{" "}
              mediante tu cuenta de Google, únicamente solicitamos y almacenamos
              los datos básicos de identificación proporcionados por Google
              OAuth:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Tu nombre completo o nombre visible.</li>
              <li>Tu dirección de correo electrónico.</li>
              <li>Tu foto de perfil (avatar).</li>
            </ul>
            <p>
              Adicionalmente, guardamos la información que tú registras
              voluntariamente dentro de la aplicación, como eventos, tareas,
              checklists, pagos recurrentes, alarmas y preferencias de tema.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              2. Uso de la información
            </h2>
            <p>
              Utilizamos tus datos exclusivamente para autenticar tu sesión,
              mostrar tu calendario personal y sincronizar tu información entre
              tus dispositivos. <strong className="text-foreground">No vendemos, alquilamos ni compartimos</strong>{" "}
              tu información personal con terceros con fines comerciales o
              publicitarios.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              3. Seguridad y almacenamiento
            </h2>
            <p>
              Tus datos se almacenan en infraestructura segura administrada con
              Supabase y políticas de aislamiento por cuenta (Row Level
              Security), de modo que únicamente tu usuario autenticado pueda
              consultar, editar o eliminar su propia información.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-foreground text-base font-bold">
              4. Derechos del usuario y contacto
            </h2>
            <p>
              Puedes cerrar sesión en cualquier momento desde la aplicación o
              solicitar la eliminación completa de tu cuenta y tus datos
              escribiendo a{" "}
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
            href="/terminos"
            className="text-primary font-semibold hover:underline"
          >
            Ver Términos de Servicio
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
