"use client";

import { useState } from "react";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { Button } from "@/components/shared/ui/Button";
import { Modal } from "@/components/shared/ui/Modal";
import { VisualIconPicker } from "@/components/shared/ui/VisualIconPicker";
import {
  ANNIVERSARY_KIND_META,
  type AnniversaryKind,
  buildAnniversaryDateKey,
  getAnniversaryKind,
  UNKNOWN_ORIGIN_YEAR,
} from "@/lib/anniversaries";
import { cn } from "@/lib/cn";
import { parseDateKey } from "@/lib/dates";
import type { CalendarEvent } from "@/types/calendar";

const INPUT_CLASS =
  "w-full rounded-xl bg-background border border-border px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 transition-all";
const LABEL_CLASS =
  "block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5";

const MONTHS = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
];

const KINDS: AnniversaryKind[] = ["birthday", "anniversary", "special"];

interface AnniversaryFormModalProps {
  open: boolean;
  editingEvent?: CalendarEvent | null;
  onClose: () => void;
}

export function AnniversaryFormModal({
  open,
  editingEvent,
  onClose,
}: AnniversaryFormModalProps) {
  if (!open) return null;

  return (
    <AnniversaryFormModalInner
      key={editingEvent?.id ?? "new"}
      editingEvent={editingEvent ?? null}
      onClose={onClose}
    />
  );
}

function AnniversaryFormModalInner({
  editingEvent,
  onClose,
}: {
  editingEvent: CalendarEvent | null;
  onClose: () => void;
}) {
  const { profiles, addEvent, updateEvent } = useCalendarData();
  const defaultProfileId =
    profiles.find((p) => p.isPrimary)?.id ?? profiles[0]?.id ?? "";

  const now = new Date();
  const initialDate = editingEvent ? parseDateKey(editingEvent.date) : now;
  const initialOriginYear =
    editingEvent && initialDate.getFullYear() !== UNKNOWN_ORIGIN_YEAR
      ? String(initialDate.getFullYear())
      : "";

  const initialKind: AnniversaryKind = editingEvent
    ? getAnniversaryKind(editingEvent)
    : "birthday";

  const [kind, setKind] = useState<AnniversaryKind>(initialKind);
  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [month, setMonth] = useState(initialDate.getMonth() + 1);
  const [day, setDay] = useState(initialDate.getDate());
  const [originYear, setOriginYear] = useState(initialOriginYear);
  const [profileId, setProfileId] = useState(
    editingEvent?.profileId ?? defaultProfileId,
  );
  const [visualIcon, setVisualIcon] = useState(
    editingEvent?.visualIcon ?? ANNIVERSARY_KIND_META[initialKind].defaultIcon,
  );
  const [reminderMinutes, setReminderMinutes] = useState<string>(
    editingEvent?.reminderMinutes === null ||
      editingEvent?.reminderMinutes === undefined
      ? "1440"
      : String(editingEvent.reminderMinutes),
  );
  const [notes, setNotes] = useState(editingEvent?.notes ?? "");
  const [error, setError] = useState("");

  const handleKindChange = (nextKind: AnniversaryKind) => {
    const prevDefault = ANNIVERSARY_KIND_META[kind].defaultIcon;
    setKind(nextKind);
    if (!visualIcon || visualIcon === prevDefault) {
      setVisualIcon(ANNIVERSARY_KIND_META[nextKind].defaultIcon);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Escribe un nombre o título para esta fecha.");
      return;
    }

    let parsedYear: number | null = null;
    if (originYear.trim()) {
      const y = Number(originYear.trim());
      if (!Number.isInteger(y) || y < 1910 || y > 2100) {
        setError("Ingresa un año válido (entre 1910 y 2100) o déjalo vacío.");
        return;
      }
      parsedYear = y;
    }

    const resolvedProfileId = profileId || defaultProfileId;
    if (!resolvedProfileId) {
      setError("Selecciona un perfil.");
      return;
    }

    const dateKey = buildAnniversaryDateKey(month, day, parsedYear);
    const resolvedIcon = visualIcon || ANNIVERSARY_KIND_META[kind].defaultIcon;
    const resolvedReminder =
      reminderMinutes === "none" ? null : Number(reminderMinutes);

    if (editingEvent) {
      updateEvent(editingEvent.id, {
        title: trimmedTitle,
        date: dateKey,
        allDay: true,
        startTime: undefined,
        endTime: undefined,
        profileId: resolvedProfileId,
        visualIcon: resolvedIcon,
        notes: notes.trim() || undefined,
        recurrence: "yearly",
        reminderMinutes: resolvedReminder,
      });
    } else {
      addEvent(
        {
          title: trimmedTitle,
          date: dateKey,
          allDay: true,
          profileId: resolvedProfileId,
          visualIcon: resolvedIcon,
          notes: notes.trim() || undefined,
          recurrence: "yearly",
          reminderMinutes: resolvedReminder,
        },
        ANNIVERSARY_KIND_META[kind].idPrefix,
      );
    }

    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editingEvent ? "Editar aniversario" : "Nuevo aniversario"}
      subtitle="Se repite cada año y aparece automáticamente en tu Calendario"
      maxWidthClass="max-w-lg"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="anniversary-form" variant="primary">
            {editingEvent ? "Guardar cambios" : "Guardar fecha"}
          </Button>
        </div>
      }
    >
      <form id="anniversary-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Selector de tipo */}
        <div>
          <span className={LABEL_CLASS}>Tipo de fecha</span>
          <div
            role="group"
            aria-label="Tipo de aniversario"
            className="border-border bg-surface grid grid-cols-3 gap-1 rounded-2xl border p-1"
          >
            {KINDS.map((k) => {
              const meta = ANNIVERSARY_KIND_META[k];
              const active = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKindChange(k)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition-all",
                    active
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span aria-hidden="true">{meta.defaultIcon}</span>
                  <span className="truncate">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nombre / Título */}
        <div>
          <label htmlFor="ann-title" className={LABEL_CLASS}>
            {kind === "birthday"
              ? "¿De quién es el cumpleaños?"
              : kind === "anniversary"
                ? "Nombre del aniversario"
                : "Nombre de la fecha especial"}
          </label>
          <input
            id="ann-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              kind === "birthday"
                ? "Ej. Cumpleaños de Marielle, Cumpleaños de Mamá..."
                : kind === "anniversary"
                  ? "Ej. Aniversario de bodas, Aniversario juntos..."
                  : "Ej. Graduación, Día en familia..."
            }
            className={INPUT_CLASS}
            autoFocus
          />
        </div>

        {/* Día, Mes y Año opcional */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="ann-day" className={LABEL_CLASS}>
              Día
            </label>
            <select
              id="ann-day"
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
              className={INPUT_CLASS}
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ann-month" className={LABEL_CLASS}>
              Mes
            </label>
            <select
              id="ann-month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className={INPUT_CLASS}
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ann-year" className={LABEL_CLASS}>
              Año (opcional)
            </label>
            <input
              id="ann-year"
              type="number"
              inputMode="numeric"
              min={1910}
              max={2100}
              placeholder="Ej. 1996"
              value={originYear}
              onChange={(e) => setOriginYear(e.target.value)}
              className={cn(INPUT_CLASS, "tabular-nums")}
            />
          </div>
        </div>
        <p className="text-muted-foreground -mt-2 text-xs">
          Si ingresas el año, calcularemos automáticamente cuántos años se
          cumplen.
        </p>

        {/* Perfil y Recordatorio */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ann-profile" className={LABEL_CLASS}>
              Perfil
            </label>
            <select
              id="ann-profile"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className={INPUT_CLASS}
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ann-reminder" className={LABEL_CLASS}>
              Recordatorio
            </label>
            <select
              id="ann-reminder"
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="none">Sin recordatorio</option>
              <option value="0">El mismo día</option>
              <option value="1440">1 día antes</option>
              <option value="4320">3 días antes</option>
              <option value="10080">1 semana antes</option>
            </select>
          </div>
        </div>

        {/* Ícono visual */}
        <div>
          <span className={LABEL_CLASS}>Ícono o foto (opcional)</span>
          <VisualIconPicker
            value={visualIcon}
            onChange={setVisualIcon}
            compact
          />
        </div>

        {/* Notas */}
        <div>
          <label htmlFor="ann-notes" className={LABEL_CLASS}>
            Notas / Ideas de regalo (opcional)
          </label>
          <textarea
            id="ann-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Le gusta el chocolate, reservar cena..."
            className={INPUT_CLASS}
          />
        </div>

        {error && <p className="text-danger text-xs font-semibold">{error}</p>}
      </form>
    </Modal>
  );
}
