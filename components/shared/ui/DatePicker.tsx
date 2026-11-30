"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { useClock } from "@/hooks/useClock";
import { cn } from "@/lib/cn";
import {
  addDaysToKey,
  addMonths,
  formatDateWithWeekday,
  formatMonthYear,
  getMonthGridDays,
  getWeekdayHeadersMonday,
  parseDateKey,
  toDateKey,
} from "@/lib/dates";

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (dateKey: string) => void;
  allowEmpty?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}

export function DatePicker({
  id,
  value,
  onChange,
  allowEmpty = false,
  placeholder = "Seleccionar fecha",
  ariaLabel,
}: DatePickerProps) {
  const clock = useClock();
  const todayKey = clock.ready ? clock.todayKey : "";

  const [open, setOpen] = useState(false);
  const [viewMonthOverride, setViewMonthOverride] = useState<Date | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const viewDate = useMemo(() => {
    if (viewMonthOverride) return viewMonthOverride;
    if (value) return parseDateKey(value);
    if (todayKey) return parseDateKey(todayKey);
    return new Date(2026, 0, 1, 12, 0, 0, 0);
  }, [viewMonthOverride, value, todayKey]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const days = useMemo(() => getMonthGridDays(year, month), [year, month]);
  const headers = useMemo(() => getWeekdayHeadersMonday(), []);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setViewMonthOverride(value ? parseDateKey(value) : null);
      }
      return next;
    });
  };

  const selectDate = (key: string) => {
    onChange(key);
    setViewMonthOverride(parseDateKey(key));
    setOpen(false);
  };

  const formattedValue = value
    ? `${formatDateWithWeekday(value)} ${value.slice(0, 4)}`
    : "";

  const quickShortcuts = useMemo(() => {
    if (!todayKey) return [];
    return [
      { label: "Hoy", key: todayKey },
      { label: "Mañana", key: addDaysToKey(todayKey, 1) },
      { label: "Próx. semana", key: addDaysToKey(todayKey, 7) },
    ];
  }, [todayKey]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleToggle}
        className={cn(
          "border-border bg-background text-foreground hover:bg-card-hover flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold tabular-nums transition-all",
          "focus:border-primary focus:ring-primary/25 focus:ring-2 focus:outline-none",
          open && "border-primary ring-primary/25 ring-2",
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarDays className="text-primary h-4 w-4 shrink-0" />
          <span
            className={cn(
              "truncate",
              !formattedValue && "text-muted-foreground font-normal",
            )}
          >
            {formattedValue || placeholder}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {allowEmpty && value && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Limpiar fecha"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setOpen(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange("");
                  setOpen(false);
                }
              }}
              className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md p-0.5 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              "text-muted-foreground h-4 w-4 transition-transform",
              open && "rotate-180",
            )}
          />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Selector de fecha"
          className="border-border bg-card absolute top-full right-0 left-0 z-50 mt-1.5 rounded-2xl border p-3.5 shadow-xl sm:right-auto sm:w-80"
        >
          {/* Atajos rápidos de 1 toque */}
          {quickShortcuts.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {quickShortcuts.map((item) => {
                const active = value === item.key;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => selectDate(item.key)}
                    className={cn(
                      "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-bold transition-colors",
                      active
                        ? "border-primary/40 bg-primary-soft text-primary"
                        : "border-border bg-surface text-muted-foreground hover:bg-card-hover hover:text-foreground",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Cabecera del mes */}
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setViewMonthOverride(addMonths(viewDate, -1))}
              aria-label="Mes anterior"
              className="text-muted-foreground hover:bg-muted hover:text-foreground flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-foreground text-sm font-extrabold capitalize tabular-nums">
              {formatMonthYear(viewDate)}
            </span>
            <button
              type="button"
              onClick={() => setViewMonthOverride(addMonths(viewDate, 1))}
              aria-label="Mes siguiente"
              className="text-muted-foreground hover:bg-muted hover:text-foreground flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Encabezados de días */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {headers.map((dayName, idx) => (
              <span
                key={dayName}
                className={cn(
                  "py-1 text-[11px] font-bold uppercase",
                  idx >= 5 ? "text-primary" : "text-muted-foreground",
                )}
              >
                {dayName}
              </span>
            ))}
          </div>

          {/* Días del mes */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const key = toDateKey(day);
              const isCurrentMonth = day.getMonth() === month;
              const isSelected = value === key;
              const isToday = todayKey !== "" && key === todayKey;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectDate(key)}
                  aria-current={isToday ? "date" : undefined}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex h-9 w-full cursor-pointer items-center justify-center rounded-xl text-xs font-bold tabular-nums transition-all",
                    isSelected
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : isToday
                        ? "bg-primary-soft/60 text-primary ring-primary/50 ring-1"
                        : isCurrentMonth
                          ? "text-foreground hover:bg-muted"
                          : "text-muted-foreground/45 hover:bg-muted/50",
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
