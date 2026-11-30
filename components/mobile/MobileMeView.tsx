"use client";

import Link from "next/link";
import {
  Bell,
  ChevronRight,
  LayoutGrid,
  Moon,
  Palette,
  Sun,
  Users,
} from "lucide-react";
import { UserAccountMenu } from "@/components/auth/UserAccountMenu";
import { useTheme } from "@/components/shared/providers/ThemeProvider";
import { InstallAppCard } from "@/components/shared/pwa/InstallAppCard";

const SETTINGS_LINKS = [
  {
    href: "/configuracion?tab=perfiles",
    label: "Perfiles",
    description: "Foto, color, moneda y notificaciones por persona",
    icon: Users,
  },
  {
    href: "/configuracion?tab=modulos",
    label: "Módulos",
    description: "Activa u oculta módulos en tu inicio y barra lateral",
    icon: LayoutGrid,
  },
  {
    href: "/configuracion?tab=apariencia",
    label: "Apariencia y Temas",
    description: "Paletas de color y estilo visual",
    icon: Palette,
  },
  {
    href: "/configuracion?tab=notificaciones",
    label: "Notificaciones y Respaldo",
    description: "Sonidos, avisos del navegador e importar/exportar .ics",
    icon: Bell,
  },
] as const;

export function MobileMeView() {
  const { config, toggleMode } = useTheme();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-foreground text-2xl font-extrabold tracking-tight">
          Mi Perfil y Ajustes
        </h1>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Cuenta, apariencia y configuración de tu calendario
        </p>
      </div>

      {/* Cuenta + Modo claro/oscuro */}
      <section className="border-border bg-card space-y-3 rounded-3xl border p-4 shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-foreground text-sm font-extrabold">
              Tu cuenta
            </div>
            <p className="text-muted-foreground text-xs">
              Sincronización y sesión activa
            </p>
          </div>
          <UserAccountMenu />
        </div>

        <div className="border-border/70 flex items-center justify-between gap-3 border-t pt-3">
          <div>
            <div className="text-foreground text-sm font-extrabold">
              Modo {config.mode === "dark" ? "oscuro" : "claro"}
            </div>
            <p className="text-muted-foreground text-xs">
              Cambia el contraste de toda la app
            </p>
          </div>
          <button
            type="button"
            onClick={toggleMode}
            className="border-border bg-surface hover:bg-card-hover text-foreground inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-2xl border px-3.5 text-xs font-bold transition-colors"
          >
            {config.mode === "dark" ? (
              <>
                <Sun className="text-warning h-4 w-4" />
                <span>Pasar a claro</span>
              </>
            ) : (
              <>
                <Moon className="text-primary h-4 w-4" />
                <span>Pasar a oscuro</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Instalar como PWA (se oculta automáticamente si ya está instalada) */}
      <InstallAppCard />

      {/* Accesos directos a Ajustes */}
      <section aria-label="Opciones de configuración" className="space-y-2.5">
        <h2 className="text-muted-foreground px-1 text-xs font-bold tracking-wide uppercase">
          Ajustes
        </h2>
        <div className="border-border bg-card divide-border divide-y overflow-hidden rounded-3xl border shadow-2xs">
          {SETTINGS_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="active:bg-card-hover flex items-center justify-between gap-3 px-4 py-3.5 transition-colors"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="bg-primary-soft text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-foreground text-sm font-extrabold">
                      {item.label}
                    </div>
                    <p className="text-muted-foreground truncate text-xs">
                      {item.description}
                    </p>
                  </div>
                </div>
                <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
