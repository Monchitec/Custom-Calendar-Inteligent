"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlarmClock,
  CalendarDays,
  CalendarHeart,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Plus,
} from "lucide-react";
import { ItemDetailModal } from "@/components/calendar/ItemDetailModal";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { VisualThumb } from "@/components/shared/ui/VisualThumb";
import { useClock } from "@/hooks/useClock";
import {
  computeAnniversaryInfo,
  formatCountdownLabel,
  isAnniversaryEvent,
} from "@/lib/anniversaries";
import { cn } from "@/lib/cn";
import {
  addDaysToKey,
  clampDayOfMonth,
  getMonthName,
  getWeekdayLong,
  parseDateKey,
  toMonthKey,
} from "@/lib/dates";
import {
  buildProjectedCalendarItems,
  getBillOccurrenceKey,
  getBillStatus,
} from "@/lib/recurrence";
import { getProfileSlotClasses } from "@/lib/themes";
import { inferVisualIcon } from "@/lib/visualIcons";
import type { AppModuleId } from "@/types/alarms";
import type { ProjectedCalendarItem } from "@/types/calendar";

export function MobileHomeHub() {
  const clock = useClock();
  const {
    hydrated,
    profiles,
    events,
    tasks,
    checklists,
    bills,
    alarms,
    preferences,
    openQuickAdd,
  } = useCalendarData();

  const todayKey = clock.ready ? clock.todayKey : "";
  const [dayOffset, setDayOffset] = useState(0);
  const [activeItem, setActiveItem] = useState<ProjectedCalendarItem | null>(
    null,
  );
  const activeDateKey = todayKey ? addDaysToKey(todayKey, dayOffset) : "";

  const todayItems = useMemo(() => {
    if (!hydrated || !todayKey) return [];
    const visibleAll = profiles.map((p) => ({ ...p, visible: true }));
    return buildProjectedCalendarItems({
      events,
      bills,
      tasks,
      checklists,
      todayKey,
      profiles: visibleAll,
      rangeStartKey: todayKey,
      rangeEndKey: todayKey,
      includeBills: true,
      includeTasks: true,
    });
  }, [hydrated, todayKey, profiles, events, bills, tasks, checklists]);

  const activeDayItems = useMemo(() => {
    if (!hydrated || !activeDateKey) return [];
    if (activeDateKey === todayKey) return todayItems;
    const visibleAll = profiles.map((p) => ({ ...p, visible: true }));
    return buildProjectedCalendarItems({
      events,
      bills,
      tasks,
      checklists,
      todayKey: todayKey || activeDateKey,
      profiles: visibleAll,
      rangeStartKey: activeDateKey,
      rangeEndKey: activeDateKey,
      includeBills: true,
      includeTasks: true,
    });
  }, [
    hydrated,
    activeDateKey,
    todayKey,
    todayItems,
    profiles,
    events,
    bills,
    tasks,
    checklists,
  ]);

  const pendingTasksCount = useMemo(
    () => tasks.filter((t) => !t.completed).length,
    [tasks],
  );

  const urgentBillsCount = useMemo(() => {
    if (!clock.ready) return 0;
    const year = clock.now.getFullYear();
    const month = clock.now.getMonth();
    const monthKey = toMonthKey(clock.now);
    let count = 0;
    for (const bill of bills) {
      if (bill.kind === "income") continue;
      const dueDate = clampDayOfMonth(year, month, bill.dueDay);
      const occKey =
        bill.frequency === "monthly"
          ? monthKey
          : getBillOccurrenceKey(bill, dueDate);
      const isPaid = bill.paidOccurrences.includes(occKey);
      const status = getBillStatus(
        isPaid,
        dueDate,
        clock.todayKey,
        bill.reminderDaysBefore,
      );
      if (status === "overdue" || status === "due-soon") count += 1;
    }
    return count;
  }, [bills, clock.now, clock.ready, clock.todayKey]);

  const nextAnniversaryText = useMemo(() => {
    if (!todayKey) return "Fechas especiales";
    const list = events
      .filter(isAnniversaryEvent)
      .map((ev) => ({
        ev,
        info: computeAnniversaryInfo(ev, todayKey),
      }))
      .sort((a, b) => a.info.daysUntil - b.info.daysUntil);
    if (list.length === 0) return "Sin fechas aún";
    const nearest = list[0];
    return `${formatCountdownLabel(nearest.info.daysUntil)} · ${nearest.ev.title}`;
  }, [events, todayKey]);

  const activeAlarmsCount = useMemo(
    () => alarms.filter((a) => a.enabled).length,
    [alarms],
  );

  const hiddenSet = useMemo(
    () => new Set(preferences.hiddenModules ?? []),
    [preferences.hiddenModules],
  );

  const cards = useMemo(() => {
    const all: Array<{
      id: AppModuleId;
      href: string;
      title: string;
      subtitle: string;
      icon: typeof CalendarDays;
      iconBg: string;
      iconColor: string;
    }> = [
      {
        id: "calendar",
        href: "/calendario",
        title: "Calendario",
        subtitle:
          todayItems.length === 0
            ? "Sin eventos hoy"
            : todayItems.length === 1
              ? "1 registro hoy"
              : `${todayItems.length} registros hoy`,
        icon: CalendarDays,
        iconBg: "bg-primary-soft",
        iconColor: "text-primary",
      },
      {
        id: "tasks",
        href: "/tareas",
        title: "Mis Tareas",
        subtitle:
          pendingTasksCount === 0
            ? "Todo al día"
            : pendingTasksCount === 1
              ? "1 pendiente"
              : `${pendingTasksCount} pendientes`,
        icon: CheckSquare,
        iconBg: "bg-secondary/15",
        iconColor: "text-secondary",
      },
      {
        id: "bills",
        href: "/pagos",
        title: "Pagos",
        subtitle:
          urgentBillsCount === 0
            ? "Pagos al día"
            : urgentBillsCount === 1
              ? "1 próximo o vencido"
              : `${urgentBillsCount} próximos`,
        icon: CreditCard,
        iconBg: "bg-warning/15",
        iconColor: "text-warning",
      },
      {
        id: "anniversaries",
        href: "/aniversarios",
        title: "Aniversarios",
        subtitle: nextAnniversaryText,
        icon: CalendarHeart,
        iconBg: "bg-accent/15",
        iconColor: "text-accent",
      },
      {
        id: "alarms",
        href: "/alarmas",
        title: "Alarmas",
        subtitle:
          activeAlarmsCount === 0
            ? "Sin alarmas activas"
            : activeAlarmsCount === 1
              ? "1 alarma activa"
              : `${activeAlarmsCount} activas`,
        icon: AlarmClock,
        iconBg: "bg-muted",
        iconColor: "text-foreground",
      },
    ];

    return all.filter((c) => c.id === "calendar" || !hiddenSet.has(c.id));
  }, [
    todayItems.length,
    pendingTasksCount,
    urgentBillsCount,
    nextAnniversaryText,
    activeAlarmsCount,
    hiddenSet,
  ]);

  const formattedActiveDate = useMemo(() => {
    if (!activeDateKey) return "Hoy";
    const d = parseDateKey(activeDateKey);
    return `${getWeekdayLong(d)}, ${getMonthName(d.getMonth())} ${d.getDate()}`;
  }, [activeDateKey]);

  return (
    <div className="space-y-4 px-4 pt-4 pb-6">
      {/* Tarjeta de Día (estilo eCalendar con navegación lateral profesional) */}
      <section className="border-border bg-card rounded-3xl border p-4 shadow-2xs">
        <div className="mb-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setDayOffset((prev) => prev - 1)}
              aria-label="Día anterior"
              className="border-border/80 bg-surface text-muted-foreground hover:bg-card-hover hover:text-foreground flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-all active:scale-95"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <h2 className="text-foreground min-w-0 flex-1 truncate text-center text-base font-extrabold tracking-tight">
              {formattedActiveDate}
            </h2>

            <button
              type="button"
              onClick={() => setDayOffset((prev) => prev + 1)}
              aria-label="Día siguiente"
              className="border-border/80 bg-surface text-muted-foreground hover:bg-card-hover hover:text-foreground flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-all active:scale-95"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {dayOffset !== 0 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setDayOffset(0)}
                className="bg-primary-soft text-primary cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-transform active:scale-95"
              >
                Volver a hoy
              </button>
            </div>
          )}
        </div>

        {activeDayItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-5 text-center">
            <svg
              width="124"
              height="96"
              viewBox="0 0 124 96"
              fill="none"
              aria-hidden="true"
              className="mb-2"
            >
              {/* Mancha orgánica suave de fondo */}
              <path
                d="M25 60C15 47 18 25 35 19C50 14 63 6 79 11C97 16 111 32 106 52C102 70 86 83 65 83C47 83 34 72 25 60Z"
                fill="var(--muted)"
                opacity="0.7"
              />
              {/* Tarjeta trasera inclinada */}
              <g transform="translate(49 16) rotate(11)">
                <rect
                  x="0"
                  y="4"
                  width="46"
                  height="44"
                  rx="10"
                  fill="var(--primary)"
                  opacity="0.55"
                />
                <rect
                  x="10"
                  y="0"
                  width="5"
                  height="9"
                  rx="2.5"
                  fill="var(--primary)"
                  opacity="0.85"
                />
                <rect
                  x="31"
                  y="0"
                  width="5"
                  height="9"
                  rx="2.5"
                  fill="var(--primary)"
                  opacity="0.85"
                />
              </g>
              {/* Tarjeta frontal con grilla de 6 puntitos */}
              <g transform="translate(30 30)">
                <rect
                  x="0"
                  y="4"
                  width="50"
                  height="46"
                  rx="11"
                  fill="var(--card)"
                  stroke="var(--primary-soft)"
                  strokeWidth="2"
                />
                <rect
                  x="0"
                  y="4"
                  width="50"
                  height="46"
                  rx="11"
                  fill="var(--primary-soft)"
                  opacity="0.65"
                />
                <rect
                  x="11"
                  y="0"
                  width="6"
                  height="9"
                  rx="3"
                  fill="var(--primary)"
                  opacity="0.45"
                />
                <rect
                  x="33"
                  y="0"
                  width="6"
                  height="9"
                  rx="3"
                  fill="var(--primary)"
                  opacity="0.45"
                />
                <rect
                  x="10"
                  y="20"
                  width="8"
                  height="6"
                  rx="2.5"
                  fill="var(--card)"
                />
                <rect
                  x="21"
                  y="20"
                  width="8"
                  height="6"
                  rx="2.5"
                  fill="var(--card)"
                />
                <rect
                  x="32"
                  y="20"
                  width="8"
                  height="6"
                  rx="2.5"
                  fill="var(--card)"
                />
                <rect
                  x="10"
                  y="31"
                  width="8"
                  height="6"
                  rx="2.5"
                  fill="var(--card)"
                />
                <rect
                  x="21"
                  y="31"
                  width="8"
                  height="6"
                  rx="2.5"
                  fill="var(--card)"
                />
                <rect
                  x="32"
                  y="31"
                  width="8"
                  height="6"
                  rx="2.5"
                  fill="var(--card)"
                />
              </g>
            </svg>

            <p className="text-muted-foreground text-sm font-medium">
              {dayOffset === 0
                ? "No tienes eventos para hoy"
                : "No tienes eventos para este día"}
            </p>
            <button
              type="button"
              onClick={() => openQuickAdd("event", activeDateKey || undefined)}
              className="bg-primary-soft text-primary mt-3 inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full px-4 py-1.5 text-xs font-bold transition-transform active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar evento</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {activeDayItems.slice(0, 4).map((item) => {
              const slot = getProfileSlotClasses(item.colorSlot);
              const visual = inferVisualIcon(
                item.title,
                item.source,
                item.visualIcon,
              );
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveItem(item)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-l-4 px-3.5 py-2.5 text-left transition-opacity active:opacity-80",
                    slot.block,
                  )}
                >
                  <div className="min-w-0">
                    <div
                      className={cn(
                        "text-foreground truncate text-sm font-bold",
                        (item.completed || item.billPaid) &&
                          "line-through opacity-60",
                      )}
                    >
                      {item.title}
                    </div>
                    <div className="text-muted-foreground text-xs font-medium tabular-nums">
                      {item.allDay
                        ? "Todo el día"
                        : item.startTime
                          ? item.endTime
                            ? `${item.startTime} – ${item.endTime}`
                            : item.startTime
                          : "Hoy"}
                      {item.profileLabel ? ` · ${item.profileLabel}` : ""}
                    </div>
                  </div>
                  <div className="bg-card/85 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                    <VisualThumb
                      value={visual}
                      sizeClass="h-6 w-6"
                      textClass="text-lg"
                      roundedClass="rounded-lg"
                    />
                  </div>
                </button>
              );
            })}

            {activeDayItems.length > 4 && (
              <Link
                href="/calendario"
                className="text-primary block pt-1 text-center text-xs font-bold"
              >
                Ver {activeDayItems.length - 4} más en el calendario
              </Link>
            )}
          </div>
        )}
      </section>

      {/* Grilla de módulos en 2 columnas (escala sin saturar la barra inferior) */}
      <section aria-label="Módulos">
        <div className="grid grid-cols-2 gap-3">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.id}
                href={card.href}
                className="border-border bg-card active:bg-card-hover flex min-h-28 flex-col justify-between gap-3 rounded-3xl border p-4 shadow-2xs transition-colors"
              >
                <div className="min-w-0">
                  <h3 className="text-foreground text-sm font-extrabold">
                    {card.title}
                  </h3>
                  <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs font-medium">
                    {card.subtitle}
                  </p>
                </div>

                <div className="flex items-end justify-end">
                  <div
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-2xl",
                      card.iconBg,
                      card.iconColor,
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <ItemDetailModal item={activeItem} onClose={() => setActiveItem(null)} />
    </div>
  );
}
