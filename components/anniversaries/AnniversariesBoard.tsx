"use client";

import { useMemo, useState } from "react";
import {
  Cake,
  CalendarHeart,
  Heart,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { Button } from "@/components/shared/ui/Button";
import { VisualThumb } from "@/components/shared/ui/VisualThumb";
import { useClock } from "@/hooks/useClock";
import {
  ANNIVERSARY_KIND_META,
  type AnniversaryKind,
  computeAnniversaryInfo,
  formatAnniversaryDate,
  formatCountdownLabel,
  formatMilestoneLabel,
  getAnniversaryKind,
  isAnniversaryEvent,
} from "@/lib/anniversaries";
import { cn } from "@/lib/cn";
import type { CalendarEvent } from "@/types/calendar";
import { AnniversaryFormModal } from "./AnniversaryFormModal";

type FilterKind = "all" | AnniversaryKind;

const FILTER_OPTIONS: Array<{ id: FilterKind; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "birthday", label: "Cumpleaños" },
  { id: "anniversary", label: "Aniversarios" },
  { id: "special", label: "Especiales" },
];

export function AnniversariesBoard() {
  const { events, profiles, deleteEvent } = useCalendarData();
  const clock = useClock();
  const todayKey = clock.ready ? clock.todayKey : "";

  const [filterKind, setFilterKind] = useState<FilterKind>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const profileMap = useMemo(() => {
    const map = new Map(profiles.map((p) => [p.id, p]));
    return map;
  }, [profiles]);

  const enriched = useMemo(() => {
    if (!todayKey) return [];
    return events
      .filter(isAnniversaryEvent)
      .map((event) => {
        const kind = getAnniversaryKind(event);
        const info = computeAnniversaryInfo(event, todayKey);
        return { event, kind, info };
      })
      .sort((a, b) => a.info.daysUntil - b.info.daysUntil);
  }, [events, todayKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((item) => {
      if (filterKind !== "all" && item.kind !== filterKind) return false;
      if (!q) return true;
      return (
        item.event.title.toLowerCase().includes(q) ||
        (item.event.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [enriched, filterKind, search]);

  const nextUpcoming = enriched[0] ?? null;

  const stats = useMemo(() => {
    const currentMonth = Number(todayKey.slice(5, 7));
    let inNext30Days = 0;
    let thisMonth = 0;
    for (const item of enriched) {
      if (item.info.daysUntil <= 30) inNext30Days += 1;
      if (item.info.month === currentMonth) thisMonth += 1;
    }
    return {
      total: enriched.length,
      inNext30Days,
      thisMonth,
    };
  }, [enriched, todayKey]);

  const openCreate = () => {
    setEditingEvent(null);
    setModalOpen(true);
  };

  const openEdit = (event: CalendarEvent) => {
    setEditingEvent(event);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-foreground text-2xl font-extrabold tracking-tight sm:text-3xl">
            Aniversarios y Cumpleaños
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Todas tus fechas especiales en un solo lugar, sincronizadas
            automáticamente con el Calendario
          </p>
        </div>

        <Button type="button" variant="primary" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Nuevo aniversario
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="border-border bg-card rounded-2xl border p-4 shadow-2xs">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
            <CalendarHeart className="text-primary h-4 w-4" />
            <span>Total registrados</span>
          </div>
          <p className="text-foreground mt-2 text-2xl font-extrabold tabular-nums">
            {stats.total}
          </p>
        </div>

        <div className="border-border bg-card rounded-2xl border p-4 shadow-2xs">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
            <Sparkles className="text-accent h-4 w-4" />
            <span>Próximos 30 días</span>
          </div>
          <p className="text-foreground mt-2 text-2xl font-extrabold tabular-nums">
            {stats.inNext30Days}
          </p>
        </div>

        <div className="border-border bg-card rounded-2xl border p-4 shadow-2xs">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
            <Cake className="text-secondary h-4 w-4" />
            <span>En este mes</span>
          </div>
          <p className="text-foreground mt-2 text-2xl font-extrabold tabular-nums">
            {stats.thisMonth}
          </p>
        </div>
      </div>

      {/* Destacado: Próximo festejo */}
      {nextUpcoming && (
        <section className="border-primary/30 bg-primary-soft/50 rounded-3xl border p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="bg-card border-border flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-2xl shadow-2xs">
                <VisualThumb
                  value={
                    nextUpcoming.event.visualIcon ??
                    ANNIVERSARY_KIND_META[nextUpcoming.kind].defaultIcon
                  }
                  sizeClass="h-9 w-9"
                  textClass="text-2xl"
                  roundedClass="rounded-xl"
                />
              </div>
              <div className="min-w-0">
                <div className="text-primary text-xs font-bold tracking-wide uppercase">
                  Próximo festejo ·{" "}
                  {formatCountdownLabel(nextUpcoming.info.daysUntil)}
                </div>
                <h2 className="text-foreground truncate text-lg font-extrabold">
                  {nextUpcoming.event.title}
                </h2>
                <p className="text-muted-foreground text-xs">
                  {formatAnniversaryDate(
                    nextUpcoming.info.month,
                    nextUpcoming.info.day,
                  )}
                  {formatMilestoneLabel(
                    nextUpcoming.kind,
                    nextUpcoming.info.turningYears,
                  )
                    ? ` · ${formatMilestoneLabel(
                        nextUpcoming.kind,
                        nextUpcoming.info.turningYears,
                      )}`
                    : ""}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => openEdit(nextUpcoming.event)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>
          </div>
        </section>
      )}

      {/* Filtros y búsqueda */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar por tipo de aniversario"
          className="border-border bg-card flex flex-wrap gap-1.5 rounded-2xl border p-1.5"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filterKind === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterKind(opt.id)}
                className={cn(
                  "min-h-9 cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all",
                  active
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cumpleaños o fecha..."
            aria-label="Buscar aniversarios"
            className="border-border bg-card text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/25 w-full rounded-xl border py-2 pr-3.5 pl-10 text-sm focus:ring-2 focus:outline-none"
          />
        </div>
      </div>

      {/* Lista de aniversarios */}
      {filtered.length === 0 ? (
        <div className="border-border bg-card flex flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-14 text-center">
          <div className="bg-primary-soft text-primary mb-3 flex h-14 w-14 items-center justify-center rounded-2xl">
            <Heart className="h-7 w-7" />
          </div>
          <h3 className="text-foreground text-base font-extrabold">
            {enriched.length === 0
              ? "Aún no tienes aniversarios ni cumpleaños"
              : "No hay resultados con ese filtro"}
          </h3>
          <p className="text-muted-foreground mt-1 max-w-md text-xs">
            {enriched.length === 0
              ? "Agrega cumpleaños de familia, aniversarios o fechas importantes. Se repetirán cada año y aparecerán automáticamente en tu Calendario."
              : "Prueba con otro filtro o limpia el texto de búsqueda."}
          </p>
          {enriched.length === 0 && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="mt-4"
              onClick={openCreate}
            >
              <Plus className="h-4 w-4" />
              Agregar el primero
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map(({ event, kind, info }) => {
            const meta = ANNIVERSARY_KIND_META[kind];
            const milestone = formatMilestoneLabel(kind, info.turningYears);
            const countdown = formatCountdownLabel(info.daysUntil);
            const profile = profileMap.get(event.profileId);
            const isToday = info.daysUntil === 0;
            const isSoon = info.daysUntil > 0 && info.daysUntil <= 7;

            return (
              <article
                key={event.id}
                className={cn(
                  "border-border bg-card hover:border-primary/35 flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-2xs transition-colors",
                  isToday && "border-primary/50 bg-primary-soft/30",
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="bg-muted flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl">
                    <VisualThumb
                      value={event.visualIcon ?? meta.defaultIcon}
                      sizeClass="h-8 w-8"
                      textClass="text-xl"
                      roundedClass="rounded-xl"
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-foreground truncate text-sm font-extrabold">
                        {event.title}
                      </h3>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : isSoon
                              ? "bg-warning/15 text-warning border-warning/30 border"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {countdown}
                      </span>
                    </div>

                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="font-semibold">
                        {formatAnniversaryDate(info.month, info.day)}
                      </span>
                      {milestone && (
                        <span className="text-primary font-semibold">
                          · {milestone}
                        </span>
                      )}
                      {profile && <span>· {profile.name}</span>}
                    </div>

                    {event.notes && (
                      <p className="text-muted-foreground line-clamp-2 text-xs">
                        {event.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(event)}
                    aria-label={`Editar ${event.title}`}
                    className="text-muted-foreground hover:bg-muted hover:text-foreground flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-colors"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEvent(event.id)}
                    aria-label={`Eliminar ${event.title}`}
                    className="text-muted-foreground hover:bg-danger/10 hover:text-danger flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AnniversaryFormModal
        open={modalOpen}
        editingEvent={editingEvent}
        onClose={() => {
          setModalOpen(false);
          setEditingEvent(null);
        }}
      />
    </div>
  );
}
