"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Check, ChevronDown, Minus, Plus, Volume2 } from "lucide-react";
import {
  type QuickAddTab,
  useCalendarData,
} from "@/components/shared/providers/CalendarDataProvider";
import { Button } from "@/components/shared/ui/Button";
import { DatePicker } from "@/components/shared/ui/DatePicker";
import { Modal } from "@/components/shared/ui/Modal";
import { ProfileIcon } from "@/components/shared/ui/ProfileIcon";
import { Switch } from "@/components/shared/ui/Switch";
import {
  minutesToTime,
  TimePicker15,
  timeToMinutes,
} from "@/components/shared/ui/TimePicker15";
import {
  VisualIconPicker,
  VisualIconPopoverButton,
} from "@/components/shared/ui/VisualIconPicker";
import { cn } from "@/lib/cn";
import {
  addDaysToKey,
  getWeekdayTinyLabels,
  parseDateKey,
  toDateKey,
} from "@/lib/dates";
import {
  encodeIntervalRecurrence,
  encodeRecurrenceWithUntil,
  getRecurrencePreviewLabels,
  MONDAY_FIRST_DAYS,
} from "@/lib/recurrence";
import { ALARM_SOUNDS, playAlarmSound } from "@/lib/sounds";
import { getProfileSlotClasses } from "@/lib/themes";
import type { AlarmSoundId } from "@/types/alarms";
import type { BillFrequency } from "@/types/bills";
import type { Profile, RecurrenceUnit } from "@/types/calendar";
import type { TaskPriority } from "@/types/tasks";

const INPUT_CLASS =
  "w-full rounded-xl bg-background border border-border px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 transition-all";
const LABEL_CLASS =
  "block text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5";

export function QuickAddModal() {
  const { quickAdd, closeQuickAdd } = useCalendarData();
  if (!quickAdd.open) return null;

  return (
    <QuickAddModalInner
      key={`${quickAdd.tab}:${quickAdd.defaultDate ?? "today"}:${quickAdd.defaultTime ?? "09:00"}`}
      initialTab={quickAdd.tab}
      defaultDate={quickAdd.defaultDate}
      defaultTime={quickAdd.defaultTime}
      onClose={closeQuickAdd}
    />
  );
}

function QuickAddModalInner({
  initialTab,
  defaultDate,
  defaultTime,
  onClose,
}: {
  initialTab: QuickAddTab;
  defaultDate?: string;
  defaultTime?: string;
  onClose: () => void;
}) {
  const { profiles, preferences, addEvent, addTask, addBill, addAlarm } =
    useCalendarData();

  const todayKey = defaultDate ?? toDateKey(new Date());
  const primaryProfileId =
    profiles.find((p) => p.isPrimary)?.id ?? profiles[0]?.id ?? "";
  const defaultProfileId = profiles[0]?.id ?? "";

  const tab = initialTab;

  const initialStart = defaultTime ?? "09:00";
  const initialEnd = minutesToTime(
    Math.min(23 * 60 + 45, timeToMinutes(initialStart) + 60),
  );

  // Event state
  const [evtTitle, setEvtTitle] = useState("");
  const [evtDate, setEvtDate] = useState(todayKey);
  const [evtAllDay, setEvtAllDay] = useState(false);
  const [evtStart, setEvtStart] = useState(initialStart);
  const [evtEnd, setEvtEnd] = useState(initialEnd);
  const [evtProfileId, setEvtProfileId] = useState<string>(primaryProfileId);
  const [evtRepeatEnabled, setEvtRepeatEnabled] = useState(false);
  const [evtRepeatInterval, setEvtRepeatInterval] = useState<number>(1);
  const [evtRepeatUnit, setEvtRepeatUnit] = useState<RecurrenceUnit>("week");
  const [evtCustomDays, setEvtCustomDays] = useState<number[]>(() => [
    parseDateKey(todayKey).getDay(),
  ]);
  const [evtHasUntil, setEvtHasUntil] = useState(false);
  const [evtUntilDate, setEvtUntilDate] = useState(() =>
    addDaysToKey(todayKey, 14),
  );
  const [evtLocation, setEvtLocation] = useState("");
  const [evtReminder, setEvtReminder] = useState<string>(
    preferences.defaultEventLeadMinutes > 0
      ? String(preferences.defaultEventLeadMinutes)
      : "15",
  );
  const [evtNotes, setEvtNotes] = useState("");
  const [evtIcon, setEvtIcon] = useState("");

  // Task state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskProfile, setTaskProfile] = useState(defaultProfileId);
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskDueDate, setTaskDueDate] = useState(todayKey);
  const [taskDueTime, setTaskDueTime] = useState("");
  const [taskShowOnCal, setTaskShowOnCal] = useState(true);
  const [taskNotes, setTaskNotes] = useState("");
  const [taskIcon, setTaskIcon] = useState("");

  // Bill state
  const [billName, setBillName] = useState("");
  const [billProvider, setBillProvider] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billDueDay, setBillDueDay] = useState(
    String(Math.min(28, Number(todayKey.slice(8, 10)) || 15)),
  );
  const [billFrequency, setBillFrequency] = useState<BillFrequency>("monthly");
  const [billAutoPay] = useState(false);
  const [billReminderDays, setBillReminderDays] = useState(
    String(preferences.defaultBillLeadDays),
  );
  const [billNotes, setBillNotes] = useState("");
  const [billIcon, setBillIcon] = useState("");

  // Alarm state
  const [alarmLabel, setAlarmLabel] = useState("");
  const [alarmTime, setAlarmTime] = useState("07:30");
  const [alarmDays, setAlarmDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [alarmSound, setAlarmSound] = useState<AlarmSoundId>(
    preferences.defaultSound,
  );
  const [alarmProfile, setAlarmProfile] = useState(defaultProfileId);

  const [error, setError] = useState("");

  const toggleAlarmDay = (dayIndex: number) => {
    setAlarmDays((prev) =>
      prev.includes(dayIndex)
        ? prev.filter((d) => d !== dayIndex)
        : [...prev, dayIndex].sort(),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (tab === "event") {
      if (!evtTitle.trim()) {
        setError("Escribe el nombre del evento, actividad o cita.");
        return;
      }
      if (!evtDate) {
        setError("Selecciona una fecha para el evento.");
        return;
      }
      const targetProfileId = evtProfileId || primaryProfileId;
      if (!targetProfileId) {
        setError("Selecciona un perfil para el evento.");
        return;
      }

      if (
        evtRepeatEnabled &&
        evtHasUntil &&
        evtUntilDate &&
        evtUntilDate < evtDate
      ) {
        setError(
          "La fecha fin debe ser igual o posterior a la fecha del evento.",
        );
        return;
      }

      const eventDow = parseDateKey(evtDate).getDay();
      const resolvedBaseRecurrence = evtRepeatEnabled
        ? encodeIntervalRecurrence({
            interval: evtRepeatInterval,
            unit: evtRepeatUnit,
            days: evtCustomDays.length > 0 ? evtCustomDays : [eventDow],
            eventDow,
          })
        : "none";

      const resolvedRecurrence = encodeRecurrenceWithUntil(
        resolvedBaseRecurrence,
        evtRepeatEnabled && evtHasUntil ? evtUntilDate : null,
      );

      addEvent({
        title: evtTitle.trim(),
        date: evtDate,
        allDay: evtAllDay,
        startTime: evtAllDay ? undefined : evtStart,
        endTime: evtAllDay ? undefined : evtEnd,
        profileId: targetProfileId,
        visualIcon: evtIcon || undefined,
        location: evtLocation.trim() || undefined,
        notes: evtNotes.trim() || undefined,
        recurrence: resolvedRecurrence,
        reminderMinutes: evtReminder === "none" ? null : Number(evtReminder),
      });
      onClose();
      return;
    }

    if (tab === "task") {
      if (!taskTitle.trim()) {
        setError("Escribe el nombre de la tarea pendiente.");
        return;
      }
      addTask({
        title: taskTitle.trim(),
        completed: false,
        profileId: taskProfile || defaultProfileId,
        visualIcon: taskIcon || undefined,
        dueDate: taskDueDate || undefined,
        dueTime: taskDueTime || undefined,
        priority: taskPriority,
        notes: taskNotes.trim() || undefined,
        showOnCalendar: taskShowOnCal,
      });
      onClose();
      return;
    }

    if (tab === "bill") {
      const amountNum = Number(billAmount);
      if (!billName.trim() || Number.isNaN(amountNum) || amountNum <= 0) {
        setError("Ingresa el nombre del pago y un monto válido mayor a 0.");
        return;
      }
      addBill({
        profileId:
          profiles.find((p) => p.isPrimary)?.id ??
          defaultProfileId ??
          undefined,
        name: billName.trim(),
        provider: billProvider.trim() || undefined,
        visualIcon: billIcon || undefined,
        amount: amountNum,
        currency: "PEN",
        dueDay: Math.min(31, Math.max(1, Number(billDueDay) || 1)),
        startDate: todayKey,
        frequency: billFrequency,
        autoPay: billAutoPay,
        reminderDaysBefore: Math.max(0, Number(billReminderDays) || 0),
        notes: billNotes.trim() || undefined,
      });
      onClose();
      return;
    }

    if (tab === "alarm") {
      if (!alarmLabel.trim()) {
        setError("Escribe una etiqueta para tu alarma.");
        return;
      }
      addAlarm({
        label: alarmLabel.trim(),
        time: alarmTime,
        days: alarmDays,
        enabled: true,
        sound: alarmSound,
        profileId: alarmProfile || undefined,
        snoozeMinutes: 5,
      });
      onClose();
    }
  };

  const weekdayTiny = getWeekdayTinyLabels();

  const selectedEventProfile =
    profiles.find((p) => p.id === evtProfileId) ??
    profiles.find((p) => p.isPrimary) ??
    profiles[0];

  const modalTitle =
    tab === "event" ? (
      selectedEventProfile ? (
        <EventProfileHeaderTitle
          profiles={profiles}
          selectedProfile={selectedEventProfile}
          onSelect={setEvtProfileId}
        />
      ) : (
        "Nuevo evento"
      )
    ) : tab === "task" ? (
      "Nueva tarea"
    ) : tab === "bill" ? (
      "Nuevo pago"
    ) : (
      "Nueva alarma"
    );

  const modalSubtitle =
    tab === "event"
      ? undefined
      : tab === "task"
        ? "Registra una tarea puntual con fecha, hora y detalles"
        : tab === "bill"
          ? "Programa un pago recurrente o único con recordatorio"
          : "Configura una alarma con sonido y días de repetición";

  const submitLabel =
    tab === "event"
      ? "Guardar evento"
      : tab === "task"
        ? "Guardar tarea"
        : tab === "bill"
          ? "Guardar pago"
          : "Guardar alarma";

  const handleStartTimeChange = (nextStart: string) => {
    const prevDuration = Math.max(
      15,
      timeToMinutes(evtEnd) - timeToMinutes(evtStart),
    );
    setEvtStart(nextStart);
    const nextEndMins = Math.min(
      23 * 60 + 45,
      timeToMinutes(nextStart) + prevDuration,
    );
    setEvtEnd(minutesToTime(nextEndMins));
  };

  const evtRepeatPreview =
    evtRepeatEnabled && evtDate && evtRepeatUnit !== "year"
      ? getRecurrencePreviewLabels({
          startDate: evtDate,
          interval: evtRepeatInterval,
          unit: evtRepeatUnit,
          days: evtCustomDays,
          until: evtHasUntil ? evtUntilDate : null,
          limit: 3,
        })
      : [];

  return (
    <Modal
      open
      onClose={onClose}
      title={modalTitle}
      subtitle={modalSubtitle}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="quick-add-form" variant="primary">
            {submitLabel}
          </Button>
        </div>
      }
    >
      <form id="quick-add-form" onSubmit={handleSubmit} className="space-y-4">
        {tab === "event" && (
          <>
            <div>
              <label htmlFor="qa-evt-title" className={LABEL_CLASS}>
                Título del evento, actividad o cita{" "}
                <span className="text-danger font-extrabold">*</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="qa-evt-title"
                  type="text"
                  placeholder="Escribe nombre de evento, actividad o cita"
                  value={evtTitle}
                  onChange={(e) => setEvtTitle(e.target.value)}
                  className={INPUT_CLASS}
                  autoFocus
                />
                <VisualIconPopoverButton
                  value={evtIcon}
                  onChange={setEvtIcon}
                  compact
                  align="right"
                />
              </div>
            </div>

            {/* Bloque unificado de Fecha y Horario */}
            <div className="border-border bg-surface/50 rounded-2xl border p-3.5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <label htmlFor="qa-evt-date" className={LABEL_CLASS}>
                    Fecha <span className="text-danger font-extrabold">*</span>
                  </label>
                  <DatePicker
                    id="qa-evt-date"
                    value={evtDate}
                    onChange={(nextDate) => {
                      setEvtDate(nextDate);
                      if (nextDate && evtCustomDays.length <= 1) {
                        setEvtCustomDays([parseDateKey(nextDate).getDay()]);
                      }
                    }}
                    ariaLabel="Fecha del evento"
                  />
                </div>

                <div className="border-border bg-background flex h-[42px] shrink-0 items-center justify-between gap-3 rounded-xl border px-3.5 sm:justify-start">
                  <span className="text-foreground text-xs font-semibold">
                    Todo el día
                  </span>
                  <Switch
                    checked={evtAllDay}
                    onChange={setEvtAllDay}
                    ariaLabel="¿Todo el día?"
                  />
                </div>
              </div>

              {!evtAllDay && (
                <div className="border-border/70 mt-3 border-t pt-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="qa-evt-start" className={LABEL_CLASS}>
                        Inicio
                      </label>
                      <TimePicker15
                        id="qa-evt-start"
                        value={evtStart}
                        onChange={handleStartTimeChange}
                        ariaLabel="Hora de inicio"
                      />
                    </div>
                    <div>
                      <label htmlFor="qa-evt-end" className={LABEL_CLASS}>
                        Fin
                      </label>
                      <TimePicker15
                        id="qa-evt-end"
                        value={evtEnd}
                        minTime={evtStart}
                        onChange={setEvtEnd}
                        ariaLabel="Hora de fin"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bloque unificado de Repetición (estilo Google / Apple Calendar) */}
            <div className="border-border bg-surface/50 rounded-2xl border p-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-foreground text-sm font-semibold">
                  ¿Se repite?
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-xs font-bold">
                    {evtRepeatEnabled ? "Sí" : "No"}
                  </span>
                  <Switch
                    checked={evtRepeatEnabled}
                    onChange={setEvtRepeatEnabled}
                    ariaLabel="¿Se repite?"
                  />
                </div>
              </div>

              {evtRepeatEnabled && (
                <div className="border-border/70 mt-3 space-y-3 border-t pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-muted-foreground text-xs font-semibold">
                      Cada
                    </span>
                    <div className="border-border bg-card inline-flex items-center gap-1 rounded-xl border p-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEvtRepeatInterval((v) => Math.max(1, v - 1))
                        }
                        disabled={evtRepeatInterval <= 1}
                        aria-label="Reducir intervalo"
                        className="text-foreground hover:bg-muted flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-foreground min-w-6 text-center text-sm font-bold tabular-nums">
                        {evtRepeatInterval}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEvtRepeatInterval((v) => Math.min(30, v + 1))
                        }
                        aria-label="Aumentar intervalo"
                        className="text-foreground hover:bg-muted flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          {
                            id: "day",
                            singular: "Día",
                            plural: "Días",
                          },
                          {
                            id: "week",
                            singular: "Semana",
                            plural: "Semanas",
                          },
                          {
                            id: "month",
                            singular: "Mes",
                            plural: "Meses",
                          },
                          {
                            id: "year",
                            singular: "Año",
                            plural: "Años",
                          },
                        ] as const
                      ).map((opt) => {
                        const active = evtRepeatUnit === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setEvtRepeatUnit(opt.id)}
                            aria-pressed={active}
                            className={cn(
                              "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition-all",
                              active
                                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                : "border-border bg-card text-muted-foreground hover:bg-card-hover hover:text-foreground",
                            )}
                          >
                            {evtRepeatInterval === 1
                              ? opt.singular
                              : opt.plural}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {evtRepeatUnit === "week" && (
                    <div className="border-border/60 border-t pt-2.5">
                      <span className={LABEL_CLASS}>Días de la semana</span>
                      <div className="flex flex-wrap gap-1.5">
                        {MONDAY_FIRST_DAYS.map((d) => {
                          const selected = evtCustomDays.includes(d.dow);
                          return (
                            <button
                              key={d.dow}
                              type="button"
                              onClick={() =>
                                setEvtCustomDays((prev) => {
                                  if (prev.includes(d.dow)) {
                                    return prev.length > 1
                                      ? prev.filter((x) => x !== d.dow)
                                      : prev;
                                  }
                                  return [...prev, d.dow];
                                })
                              }
                              aria-pressed={selected}
                              title={d.short}
                              className={cn(
                                "flex h-9 min-w-10 cursor-pointer items-center justify-center rounded-xl px-2 text-xs font-bold transition-all",
                                selected
                                  ? "bg-primary text-primary-foreground shadow-xs"
                                  : "border-border bg-card text-muted-foreground hover:bg-card-hover hover:text-foreground border",
                              )}
                            >
                              {d.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {evtRepeatPreview.length > 0 && (
                    <p className="text-muted-foreground text-[11px] font-medium tabular-nums">
                      <span className="font-semibold">Ej:</span>{" "}
                      {evtRepeatPreview.join(" · ")}
                    </p>
                  )}

                  {/* Fecha fin opcional de la repetición */}
                  <div className="border-border/60 space-y-2.5 border-t pt-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-foreground text-xs font-semibold">
                        Termina en una fecha
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-xs font-bold">
                          {evtHasUntil ? "Sí" : "No"}
                        </span>
                        <Switch
                          checked={evtHasUntil}
                          onChange={(checked) => {
                            setEvtHasUntil(checked);
                            if (
                              checked &&
                              (!evtUntilDate || evtUntilDate < evtDate)
                            ) {
                              setEvtUntilDate(addDaysToKey(evtDate, 14));
                            }
                          }}
                          ariaLabel="Termina en una fecha"
                        />
                      </div>
                    </div>

                    {evtHasUntil && (
                      <DatePicker
                        id="qa-evt-until"
                        value={evtUntilDate}
                        onChange={setEvtUntilDate}
                        placeholder="Elegir fecha fin"
                        ariaLabel="Repetir hasta"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="qa-evt-rem"
                  className={cn(LABEL_CLASS, "flex items-center gap-1.5")}
                >
                  <Bell className="text-primary h-3.5 w-3.5 shrink-0" />
                  <span>Recordatorio</span>
                </label>
                <select
                  id="qa-evt-rem"
                  value={evtReminder}
                  onChange={(e) => setEvtReminder(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="none">Sin recordatorio</option>
                  <option value="0">A la hora del evento</option>
                  <option value="10">10 minutos antes</option>
                  <option value="15">15 minutos antes</option>
                  <option value="30">30 minutos antes</option>
                  <option value="60">1 hora antes</option>
                </select>
              </div>

              <div>
                <label htmlFor="qa-evt-loc" className={LABEL_CLASS}>
                  Ubicación (opcional)
                </label>
                <input
                  id="qa-evt-loc"
                  type="text"
                  placeholder="Ej. Clínica, Colegio, Zoom..."
                  value={evtLocation}
                  onChange={(e) => setEvtLocation(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label htmlFor="qa-evt-notes" className={LABEL_CLASS}>
                Notas (opcional)
              </label>
              <textarea
                id="qa-evt-notes"
                rows={2}
                placeholder="Detalles importantes, documentos a llevar..."
                value={evtNotes}
                onChange={(e) => setEvtNotes(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </>
        )}

        {tab === "task" && (
          <>
            <div>
              <label htmlFor="qa-tsk-title" className={LABEL_CLASS}>
                ¿Qué pendiente quieres anotar?
              </label>
              <input
                id="qa-tsk-title"
                type="text"
                placeholder="Ej. Comprar útiles escolares, Enviar cotización..."
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className={INPUT_CLASS}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qa-tsk-prf" className={LABEL_CLASS}>
                  Perfil
                </label>
                <select
                  id="qa-tsk-prf"
                  value={taskProfile}
                  onChange={(e) => setTaskProfile(e.target.value)}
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
                <label htmlFor="qa-tsk-pri" className={LABEL_CLASS}>
                  Prioridad
                </label>
                <select
                  id="qa-tsk-pri"
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value as TaskPriority)
                  }
                  className={INPUT_CLASS}
                >
                  <option value="high">Alta</option>
                  <option value="medium">Media</option>
                  <option value="low">Baja</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qa-tsk-date" className={LABEL_CLASS}>
                  Fecha límite (opcional)
                </label>
                <DatePicker
                  id="qa-tsk-date"
                  value={taskDueDate}
                  onChange={setTaskDueDate}
                  allowEmpty
                  placeholder="Sin fecha"
                  ariaLabel="Fecha límite de la tarea"
                />
              </div>
              <div>
                <label htmlFor="qa-tsk-time" className={LABEL_CLASS}>
                  Hora (opcional)
                </label>
                <TimePicker15
                  id="qa-tsk-time"
                  value={taskDueTime}
                  onChange={setTaskDueTime}
                  allowEmpty
                  placeholder="Sin hora"
                  ariaLabel="Hora opcional de la tarea"
                />
              </div>
            </div>

            <div className="border-border bg-surface/60 flex items-center justify-between rounded-2xl border px-4 py-3">
              <div>
                <p className="text-foreground text-sm font-semibold">
                  Mostrar en el Calendario
                </p>
                <p className="text-muted-foreground text-xs">
                  Aparecerá en la cuadrícula del día seleccionado
                </p>
              </div>
              <Switch
                checked={taskShowOnCal}
                onChange={setTaskShowOnCal}
                ariaLabel="Mostrar tarea en calendario"
              />
            </div>

            <div>
              <span className={LABEL_CLASS}>
                Ícono visual de tarea (opcional)
              </span>
              <VisualIconPicker
                value={taskIcon}
                onChange={setTaskIcon}
                compact
              />
            </div>

            <div>
              <label htmlFor="qa-tsk-notes" className={LABEL_CLASS}>
                Notas (opcional)
              </label>
              <textarea
                id="qa-tsk-notes"
                rows={2}
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="Subdetalles o recordatorios..."
                className={INPUT_CLASS}
              />
            </div>
          </>
        )}

        {tab === "bill" && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qa-bill-name" className={LABEL_CLASS}>
                  Nombre del pago
                </label>
                <input
                  id="qa-bill-name"
                  type="text"
                  placeholder="Ej. Electricidad, Internet, Colegio..."
                  value={billName}
                  onChange={(e) => setBillName(e.target.value)}
                  className={INPUT_CLASS}
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="qa-bill-prov" className={LABEL_CLASS}>
                  Proveedor (opcional)
                </label>
                <input
                  id="qa-bill-prov"
                  type="text"
                  placeholder="Ej. FibraHogar"
                  value={billProvider}
                  onChange={(e) => setBillProvider(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="qa-bill-amount" className={LABEL_CLASS}>
                  Monto (S/)
                </label>
                <input
                  id="qa-bill-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  className={cn(INPUT_CLASS, "tabular-nums")}
                />
              </div>
              <div>
                <label htmlFor="qa-bill-day" className={LABEL_CLASS}>
                  Día de pago
                </label>
                <input
                  id="qa-bill-day"
                  type="number"
                  min="1"
                  max="31"
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                  className={cn(INPUT_CLASS, "tabular-nums")}
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="qa-bill-freq" className={LABEL_CLASS}>
                  Frecuencia de pago
                </label>
                <select
                  id="qa-bill-freq"
                  value={billFrequency}
                  onChange={(e) =>
                    setBillFrequency(e.target.value as BillFrequency)
                  }
                  className={INPUT_CLASS}
                >
                  <option value="monthly">Mensual</option>
                  <option value="biweekly">Quincenal</option>
                  <option value="weekly">Semanal</option>
                  <option value="quarterly">Trimestral</option>
                  <option value="yearly">Anual</option>
                  <option value="once">Pago único</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="qa-bill-rem"
                className={cn(LABEL_CLASS, "inline-flex items-center gap-1.5")}
              >
                <span>Recordatorio</span>
                <span aria-hidden="true">🔔</span>
              </label>
              <select
                id="qa-bill-rem"
                value={billReminderDays}
                onChange={(e) => setBillReminderDays(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="0">El mismo día</option>
                <option value="1">1 día antes</option>
                <option value="2">2 días antes</option>
                <option value="3">3 días antes</option>
                <option value="5">5 días antes</option>
                <option value="7">7 días antes</option>
              </select>
            </div>

            <div>
              <span className={LABEL_CLASS}>Ícono del servicio (opcional)</span>
              <VisualIconPicker
                value={billIcon}
                onChange={setBillIcon}
                compact
              />
            </div>

            <div>
              <label htmlFor="qa-bill-notes" className={LABEL_CLASS}>
                Notas (opcional)
              </label>
              <input
                id="qa-bill-notes"
                type="text"
                placeholder="Número de cuenta, referencia..."
                value={billNotes}
                onChange={(e) => setBillNotes(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </>
        )}

        {tab === "alarm" && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="qa-alm-label" className={LABEL_CLASS}>
                  Etiqueta de alarma
                </label>
                <input
                  id="qa-alm-label"
                  type="text"
                  placeholder="Ej. Salida al colegio de Azucena..."
                  value={alarmLabel}
                  onChange={(e) => setAlarmLabel(e.target.value)}
                  className={INPUT_CLASS}
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="qa-alm-time" className={LABEL_CLASS}>
                  Hora
                </label>
                <input
                  id="qa-alm-time"
                  type="time"
                  value={alarmTime}
                  onChange={(e) => setAlarmTime(e.target.value)}
                  className={cn(INPUT_CLASS, "font-bold tabular-nums")}
                />
              </div>
            </div>

            <div>
              <span className={LABEL_CLASS}>Repetir los días</span>
              <div className="flex flex-wrap gap-2">
                {weekdayTiny.map((lbl, idx) => {
                  const selected = alarmDays.includes(idx);
                  return (
                    <button
                      key={lbl + idx}
                      type="button"
                      onClick={() => toggleAlarmDay(idx)}
                      className={cn(
                        "flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-xs font-bold transition-all",
                        selected
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-background text-muted-foreground hover:bg-muted border",
                      )}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
              <p className="text-muted-foreground mt-1.5 text-xs">
                {alarmDays.length === 0
                  ? "Sonará una sola vez."
                  : "Se repetirá automáticamente los días seleccionados."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qa-alm-sound" className={LABEL_CLASS}>
                  Sonido de alarma
                </label>
                <div className="flex gap-2">
                  <select
                    id="qa-alm-sound"
                    value={alarmSound}
                    onChange={(e) =>
                      setAlarmSound(e.target.value as AlarmSoundId)
                    }
                    className={INPUT_CLASS}
                  >
                    {ALARM_SOUNDS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="secondary"
                    size="icon"
                    onClick={() =>
                      playAlarmSound(alarmSound, preferences.volume)
                    }
                    aria-label="Probar tono seleccionado"
                  >
                    <Volume2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div>
                <label htmlFor="qa-alm-prf" className={LABEL_CLASS}>
                  Perfil asociado
                </label>
                <select
                  id="qa-alm-prf"
                  value={alarmProfile}
                  onChange={(e) => setAlarmProfile(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        {error && (
          <p className="bg-danger-soft text-danger rounded-xl px-3.5 py-2 text-xs font-semibold">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

function ProfileAvatarMini({
  profile,
  size = "sm",
}: {
  profile: Profile;
  size?: "sm" | "md";
}) {
  const slot = getProfileSlotClasses(profile.colorSlot);
  return (
    <span
      className={cn(
        "border-border/70 flex shrink-0 items-center justify-center overflow-hidden rounded-full border shadow-2xs",
        size === "md" ? "h-10 w-10" : "h-6 w-6",
        slot.iconBg,
      )}
    >
      {profile.customImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.customImage}
          alt={profile.name}
          className="h-full w-full object-cover"
        />
      ) : (
        <ProfileIcon
          name={profile.icon}
          className={size === "md" ? "h-4.5 w-4.5" : "h-3.5 w-3.5"}
        />
      )}
    </span>
  );
}

function EventProfileHeaderTitle({
  profiles,
  selectedProfile,
  onSelect,
}: {
  profiles: Profile[];
  selectedProfile: Profile;
  onSelect: (profileId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasMultipleProfiles = profiles.length > 1;
  const slot = getProfileSlotClasses(selectedProfile.colorSlot);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="flex items-center gap-3">
      <div className="relative shrink-0">
        <ProfileAvatarMini profile={selectedProfile} size="md" />
        <span
          aria-hidden="true"
          className={cn(
            "border-surface absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2",
            slot.dot,
          )}
        />
      </div>

      <div className="min-w-0">
        <span className="text-foreground block truncate text-base leading-tight font-bold tracking-tight sm:text-[17px]">
          Nuevo evento
        </span>

        {!hasMultipleProfiles ? (
          <span className="text-muted-foreground mt-0.5 flex items-center gap-1 text-xs font-medium">
            <span>Para</span>
            <span className="text-foreground truncate font-semibold">
              {selectedProfile.name}
            </span>
          </span>
        ) : (
          <div ref={containerRef} className="relative mt-0.5 inline-flex">
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-label={`Cambiar perfil del evento: ${selectedProfile.name}`}
              className="text-muted-foreground hover:bg-muted/80 hover:text-foreground -ml-1.5 inline-flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-medium transition-colors"
            >
              <span>Para</span>
              <span className="text-foreground max-w-36 truncate font-semibold">
                {selectedProfile.name}
              </span>
              <ChevronDown
                className={cn(
                  "text-muted-foreground h-3.5 w-3.5 shrink-0 transition-transform",
                  open && "rotate-180",
                )}
              />
            </button>

            {open && (
              <div
                role="listbox"
                aria-label="Seleccionar perfil"
                className="border-border bg-card absolute top-full left-0 z-30 mt-1.5 min-w-52 rounded-2xl border p-1.5 shadow-xl"
              >
                {profiles.map((p) => {
                  const active = p.id === selectedProfile.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onSelect(p.id);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors",
                        active
                          ? "bg-primary-soft text-primary font-bold"
                          : "text-foreground hover:bg-card-hover font-medium",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ProfileAvatarMini profile={p} size="sm" />
                        <span className="truncate">{p.name}</span>
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
