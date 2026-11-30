"use client";

import {
  AlarmClock,
  CalendarDays,
  CalendarHeart,
  CheckSquare,
  CreditCard,
} from "lucide-react";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { Switch } from "@/components/shared/ui/Switch";
import type { AppModuleId } from "@/types/alarms";

const MODULE_OPTIONS: Array<{
  id: AppModuleId;
  label: string;
  description: string;
  icon: typeof CalendarDays;
  locked?: boolean;
}> = [
  {
    id: "calendar",
    label: "Calendario",
    description:
      "Vista principal unificada de eventos, tareas, pagos y fechas.",
    icon: CalendarDays,
    locked: true,
  },
  {
    id: "tasks",
    label: "Mis Tareas",
    description: "Pendientes diarios y checklists con reinicio automático.",
    icon: CheckSquare,
  },
  {
    id: "bills",
    label: "Pagos",
    description: "Control de gastos recurrentes, ingresos y vencimientos.",
    icon: CreditCard,
  },
  {
    id: "anniversaries",
    label: "Aniversarios",
    description:
      "Cumpleaños, aniversarios y fechas especiales con cuenta regresiva.",
    icon: CalendarHeart,
  },
  {
    id: "alarms",
    label: "Alarmas",
    description: "Alarmas con sonido y días de repetición.",
    icon: AlarmClock,
  },
];

export function ModulesSettingsPanel() {
  const { preferences, updatePreferences } = useCalendarData();
  const hiddenSet = new Set(preferences.hiddenModules ?? []);

  const toggleModule = (id: AppModuleId, visible: boolean) => {
    if (id === "calendar") return;
    const next = new Set(preferences.hiddenModules ?? []);
    if (visible) {
      next.delete(id);
    } else {
      next.add(id);
    }
    updatePreferences({ hiddenModules: Array.from(next) });
  };

  return (
    <section className="border-border bg-card rounded-3xl border p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-foreground text-lg font-extrabold">
          Módulos en la barra lateral
        </h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Activa u oculta los módulos que quieras ver en tu navegación. Ocultar
          un módulo no borra tus datos ni los quita del Calendario.
        </p>
      </div>

      <div className="space-y-2.5">
        {MODULE_OPTIONS.map((mod) => {
          const Icon = mod.icon;
          const visible = mod.locked ? true : !hiddenSet.has(mod.id);
          return (
            <div
              key={mod.id}
              className="border-border bg-surface/60 flex items-center justify-between gap-4 rounded-2xl border px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="bg-primary-soft text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-foreground text-sm font-bold">
                      {mod.label}
                    </span>
                    {mod.locked && (
                      <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-[10px] font-semibold">
                        Principal
                      </span>
                    )}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {mod.description}
                  </p>
                </div>
              </div>

              <Switch
                checked={visible}
                disabled={mod.locked}
                onChange={(checked) => toggleModule(mod.id, checked)}
                ariaLabel={`Mostrar módulo ${mod.label}`}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
