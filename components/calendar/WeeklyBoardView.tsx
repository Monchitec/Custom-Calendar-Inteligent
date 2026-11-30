"use client";

import { ArrowRight, Check, Plus } from "lucide-react";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { VisualThumb } from "@/components/shared/ui/VisualThumb";
import { cn } from "@/lib/cn";
import {
  addDays,
  formatCurrency,
  formatShortDate,
  formatTimeDisplay,
  getWeekdayLong,
  toDateKey,
} from "@/lib/dates";
import { getProfileSlotClasses } from "@/lib/themes";
import { inferVisualIcon } from "@/lib/visualIcons";
import type { ProjectedCalendarItem } from "@/types/calendar";

interface WeeklyBoardViewProps {
  anchorDate: Date;
  todayKey: string;
  itemsByDate: Map<string, ProjectedCalendarItem[]>;
  nextWeekItems: ProjectedCalendarItem[];
  onQuickAddForDate: (dateKey: string) => void;
  onSelectItem: (
    item: ProjectedCalendarItem,
    anchorEl?: HTMLElement | null,
  ) => void;
  onGoNextWeek: () => void;
}

export function WeeklyBoardView({
  anchorDate,
  todayKey,
  itemsByDate,
  nextWeekItems,
  onQuickAddForDate,
  onSelectItem,
  onGoNextWeek,
}: WeeklyBoardViewProps) {
  const { toggleTask } = useCalendarData();
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(anchorDate, i));
  const nextWeekStart = addDays(anchorDate, 7);
  const nextWeekEnd = addDays(anchorDate, 13);

  return (
    <>
      {/* Vista semanal compacta para móvil (estilo Dragon Touch: fecha izquierda + tarjetas limpias derecha) */}
      <div className="divide-border/50 divide-y pt-1 pb-20 md:hidden">
        {weekDays.map((day) => {
          const key = toDateKey(day);
          const isToday = key === todayKey;
          const dayItems = itemsByDate.get(key) ?? [];
          const weekdayShort = getWeekdayLong(day).slice(0, 3);

          return (
            <div key={key} className="flex items-start gap-2.5 py-3 first:pt-1">
              {/* Columna izquierda: día + número (tocar para agendar en esta fecha) */}
              <button
                type="button"
                onClick={() => onQuickAddForDate(key)}
                aria-label={`Agregar evento el ${weekdayShort} ${day.getDate()}`}
                className="flex w-11 shrink-0 cursor-pointer flex-col items-center pt-1 text-center transition-opacity active:opacity-75"
              >
                <span
                  className={cn(
                    "text-[11px] font-semibold",
                    isToday ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {weekdayShort}
                </span>
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold tabular-nums",
                    isToday
                      ? "bg-primary-soft text-primary ring-primary/30 ring-1"
                      : "text-foreground",
                  )}
                >
                  {day.getDate()}
                </span>
              </button>

              {/* Columna derecha: tarjetas de eventos o tarjeta compacta "Sin eventos" */}
              <div className="min-w-0 flex-1 space-y-2">
                {dayItems.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onQuickAddForDate(key)}
                    className="border-border/70 bg-card text-muted-foreground active:bg-card-hover flex min-h-13 w-full cursor-pointer items-center rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-colors"
                  >
                    Sin eventos
                  </button>
                ) : (
                  dayItems.map((item) => {
                    const slot = getProfileSlotClasses(item.colorSlot);
                    const isDone = item.completed || item.billPaid;
                    const visual = inferVisualIcon(
                      item.title,
                      item.source,
                      item.visualIcon,
                    );
                    const subtitle =
                      item.source === "bill" && typeof item.amount === "number"
                        ? `${formatCurrency(item.amount, item.currency)} · ${item.billPaid ? "Pagado" : "Por pagar"}`
                        : item.allDay
                          ? "Todo el día"
                          : item.startTime
                            ? item.endTime
                              ? `${formatTimeDisplay(item.startTime)} – ${formatTimeDisplay(item.endTime)}`
                              : formatTimeDisplay(item.startTime)
                            : item.source === "task"
                              ? "Tarea"
                              : "Todo el día";

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className={cn(
                          "relative flex w-full cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-2xl py-2.5 pr-3 pl-4 text-left transition-opacity active:opacity-80",
                          item.source === "bill" && item.billPaid
                            ? "border-success/35 bg-success-soft/50 border opacity-80"
                            : slot.block,
                          isDone && "opacity-60",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-y-0 left-0 w-1.5 opacity-40",
                            item.source === "bill" && item.billPaid
                              ? "bg-success"
                              : slot.dot,
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={cn(
                              "text-foreground truncate text-sm font-bold",
                              isDone && "line-through",
                            )}
                          >
                            {item.title}
                          </div>
                          <div className="text-muted-foreground mt-0.5 truncate text-xs font-medium tabular-nums">
                            {subtitle}
                          </div>
                        </div>

                        <div className="bg-card/85 flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
                          <VisualThumb
                            value={visual}
                            sizeClass="h-5 w-5"
                            textClass="text-base"
                            roundedClass="rounded-full"
                          />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tablero semanal completo para tablet/escritorio (>= md) */}
      <div className="divide-border border-border bg-card hidden grid-cols-1 divide-y overflow-hidden rounded-3xl border shadow-xs sm:grid-cols-2 sm:divide-x md:grid lg:min-h-[calc(100dvh-9.75rem)] lg:grid-cols-4 lg:grid-rows-2">
        {weekDays.map((day) => {
          const key = toDateKey(day);
          const isToday = key === todayKey;
          const dayItems = itemsByDate.get(key) ?? [];
          const weekdayShort = getWeekdayLong(day).slice(0, 3);

          return (
            <section
              key={key}
              className={cn(
                "flex min-h-56 flex-col p-4 transition-colors",
                isToday
                  ? "bg-primary-soft/20 ring-primary/45 ring-2 ring-inset"
                  : "bg-card",
              )}
            >
              {/* Cabecera centrada estilo Dragon Touch */}
              <div className="mb-3 text-center">
                <div className="inline-flex items-center justify-center gap-1.5">
                  <span className="text-foreground text-base font-extrabold sm:text-lg">
                    {weekdayShort}
                  </span>
                  <span
                    className={cn(
                      "inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 text-base font-extrabold tabular-nums sm:text-lg",
                      isToday
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-foreground",
                    )}
                  >
                    {day.getDate()}
                  </span>
                </div>
                <p className="text-muted-foreground mt-0.5 text-xs font-medium tabular-nums">
                  {dayItems.length === 0
                    ? "Sin registros"
                    : dayItems.length === 1
                      ? isToday
                        ? "1 registro hoy"
                        : "1 registro"
                      : isToday
                        ? `${dayItems.length} registros hoy`
                        : `${dayItems.length} registros`}
                </p>
              </div>

              {/* Tarjetas con superficies diferenciadas y táctiles:
                - Evento: relleno pastel de categoría
                - Tarea: superficie especial tipo nota/checklist con casilla cuadrada interactiva + 📝
                - Pago: superficie especial tipo recibo/ticket cálido (o verde si pagado) + 💳 + S/ */}
              <div className="flex flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
                {dayItems.map((item) => {
                  const slot = getProfileSlotClasses(item.colorSlot);
                  const isDone = item.completed || item.billPaid;
                  const visual = inferVisualIcon(
                    item.title,
                    item.source,
                    item.visualIcon,
                  );

                  // 1. TARJETA DE TAREA (Superficie especial tipo Checklist + cuadro interactivo mejorado)
                  if (item.source === "task") {
                    const taskSubtitle = item.startTime
                      ? `${formatTimeDisplay(item.startTime)} · ${item.profileLabel}`
                      : `Tarea · ${item.profileLabel}`;

                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => onSelectItem(item, e.currentTarget)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectItem(item);
                          }
                        }}
                        className={cn(
                          "group flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all hover:shadow-xs",
                          item.completed
                            ? "border-success/30 bg-success-soft/40 opacity-75"
                            : "border-secondary/25 bg-surface/90 hover:bg-surface",
                        )}
                      >
                        {/* Cuadro de checklist interactivo y táctil */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleTask(item.sourceId);
                          }}
                          aria-label={
                            item.completed
                              ? `Reabrir tarea ${item.title}`
                              : `Completar tarea ${item.title}`
                          }
                          className={cn(
                            "flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 transition-all",
                            item.completed
                              ? "border-success bg-success text-primary-foreground shadow-2xs"
                              : "border-secondary/60 bg-card hover:border-secondary hover:bg-secondary-soft text-transparent",
                          )}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </button>

                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-foreground truncate text-xs leading-snug font-bold sm:text-[13px]",
                              item.completed &&
                                "text-muted-foreground line-through",
                            )}
                          >
                            {item.title}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                slot.dot,
                              )}
                            />
                            <span className="text-muted-foreground truncate text-[11px] font-semibold tabular-nums">
                              {taskSubtitle}
                            </span>
                          </div>
                        </div>

                        <span className="bg-card/85 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-2xs">
                          <VisualThumb
                            value={visual}
                            alt={item.title}
                            sizeClass="h-5 w-5"
                            textClass="text-sm"
                          />
                        </span>
                      </div>
                    );
                  }

                  // 2. TARJETA DE PAGO (Superficie especial tipo Recibo/Ticket financiero)
                  if (item.source === "bill") {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={(e) => onSelectItem(item, e.currentTarget)}
                        className={cn(
                          "group flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all hover:shadow-xs hover:brightness-98",
                          item.billPaid
                            ? "border-success/35 bg-success-soft/45 border opacity-80"
                            : slot.block,
                        )}
                      >
                        <span className="bg-card/90 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-2xs">
                          <VisualThumb
                            value={visual}
                            alt={item.title}
                            sizeClass="h-5 w-5"
                            textClass="text-base"
                          />
                        </span>

                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-foreground truncate text-xs leading-snug font-bold sm:text-[13px]",
                              item.billPaid && "line-through",
                            )}
                          >
                            {item.title}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                "text-[11px] font-bold",
                                item.billPaid ? "text-success" : "text-warning",
                              )}
                            >
                              {item.billPaid ? "Pagado ✓" : "Pendiente"}
                            </span>
                            {typeof item.amount === "number" && (
                              <span
                                className={cn(
                                  "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums",
                                  item.billPaid
                                    ? "bg-card/85 text-success"
                                    : cn("shadow-2xs", slot.badge),
                                )}
                              >
                                {formatCurrency(
                                  item.amount,
                                  item.currency,
                                  true,
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  }

                  // 3. TARJETA DE EVENTO / CITA (Bloque pastel de categoría)
                  const eventSubtitle =
                    item.allDay || !item.startTime
                      ? item.profileLabel
                      : item.endTime
                        ? `${formatTimeDisplay(item.startTime)} – ${formatTimeDisplay(item.endTime)}`
                        : formatTimeDisplay(item.startTime);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => onSelectItem(item, e.currentTarget)}
                      className={cn(
                        "group relative flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all hover:shadow-xs hover:brightness-97",
                        slot.block,
                        isDone && "opacity-65",
                      )}
                    >
                      <VisualThumb
                        value={visual}
                        alt={item.title}
                        sizeClass="mt-0.5 h-6 w-6"
                        textClass="mt-0.5 text-lg"
                        roundedClass="rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-foreground truncate text-xs leading-snug font-bold sm:text-[13px]",
                            isDone && "line-through",
                          )}
                        >
                          {item.title}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-muted-foreground text-[11px] font-semibold tabular-nums">
                            {eventSubtitle}
                          </span>
                          <span
                            className={cn(
                              "h-2 w-2 shrink-0 rounded-full",
                              slot.dot,
                            )}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => onQuickAddForDate(key)}
                  aria-label={`Agregar evento el ${key}`}
                  title="Agregar evento"
                  className="border-border/70 text-muted-foreground hover:border-primary/40 hover:bg-primary-soft hover:text-primary focus-visible:ring-primary mt-1 inline-flex h-8 w-8 cursor-pointer items-center justify-center self-center rounded-full border border-dashed transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </section>
          );
        })}

        {/* Octava celda: Próxima semana (estilo vista previa sutilmente atenuado) */}
        <section className="bg-muted/55 flex min-h-56 flex-col p-4">
          <div className="mb-3 text-center">
            <h3 className="text-muted-foreground text-base font-extrabold sm:text-lg">
              Próxima semana
            </h3>
            <p className="text-muted-foreground/80 mt-0.5 text-xs font-medium tabular-nums">
              {formatShortDate(toDateKey(nextWeekStart))} —{" "}
              {formatShortDate(toDateKey(nextWeekEnd))}
            </p>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
            {nextWeekItems.slice(0, 3).map((item) => {
              const slot = getProfileSlotClasses(item.colorSlot);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => onSelectItem(item, e.currentTarget)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs opacity-70 grayscale-[35%] transition-all hover:opacity-100 hover:grayscale-0",
                    slot.block,
                  )}
                >
                  <span className="truncate font-bold">{item.title}</span>
                  <span className="text-muted-foreground shrink-0 text-[11px] font-semibold tabular-nums">
                    {formatShortDate(item.date)}
                  </span>
                </button>
              );
            })}

            {nextWeekItems.length === 0 && (
              <p className="text-muted-foreground py-4 text-center text-xs">
                Sin compromisos programados aún
              </p>
            )}

            <button
              type="button"
              onClick={onGoNextWeek}
              className="bg-primary-soft text-primary hover:bg-primary hover:text-primary-foreground mt-auto inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors"
            >
              Ir a la próxima semana
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
