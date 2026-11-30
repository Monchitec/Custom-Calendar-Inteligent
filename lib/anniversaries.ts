import { clampDayOfMonth, daysBetweenKeys, parseDateKey } from "@/lib/dates";
import type { CalendarEvent } from "@/types/calendar";

export type AnniversaryKind = "birthday" | "anniversary" | "special";

/**
 * Año bisiesto centinela (1904) usado internamente cuando el usuario no
 * especifica el año de nacimiento/inicio. Permite guardar 29 de febrero
 * como fecha ISO válida sin requerir cambios de esquema en BD.
 */
export const UNKNOWN_ORIGIN_YEAR = 1904;

export const ANNIVERSARY_KIND_META: Record<
  AnniversaryKind,
  { label: string; plural: string; defaultIcon: string; idPrefix: string }
> = {
  birthday: {
    label: "Cumpleaños",
    plural: "Cumpleaños",
    defaultIcon: "🎂",
    idPrefix: "ann_bday",
  },
  anniversary: {
    label: "Aniversario",
    plural: "Aniversarios",
    defaultIcon: "💖",
    idPrefix: "ann_love",
  },
  special: {
    label: "Fecha especial",
    plural: "Fechas especiales",
    defaultIcon: "🎉",
    idPrefix: "ann_spec",
  },
};

const ANNIVERSARY_ICONS = new Set(["🎂", "💖", "💍", "🎉", "🥂", "🎈", "💐"]);

export function isAnniversaryEvent(event: CalendarEvent): boolean {
  if (event.id.startsWith("ann_")) return true;
  if (!event.allDay || event.recurrence !== "yearly") return false;
  if (event.visualIcon && ANNIVERSARY_ICONS.has(event.visualIcon)) return true;
  const lower = event.title.toLowerCase();
  return (
    lower.includes("cumpleaños") ||
    lower.includes("cumple ") ||
    lower.includes("aniversario")
  );
}

export function getAnniversaryKind(event: CalendarEvent): AnniversaryKind {
  if (event.id.startsWith("ann_bday")) return "birthday";
  if (event.id.startsWith("ann_love")) return "anniversary";
  if (event.id.startsWith("ann_spec")) return "special";

  const lower = event.title.toLowerCase();
  if (
    event.visualIcon === "🎂" ||
    event.visualIcon === "🎈" ||
    lower.includes("cumpleaños") ||
    lower.includes("cumple ")
  ) {
    return "birthday";
  }
  if (
    event.visualIcon === "💖" ||
    event.visualIcon === "💍" ||
    lower.includes("aniversario")
  ) {
    return "anniversary";
  }
  return "special";
}

export interface AnniversaryOccurrenceInfo {
  nextDateKey: string;
  daysUntil: number;
  month: number; // 1..12
  day: number; // 1..31
  originYear: number | null;
  turningYears: number | null;
}

export function computeAnniversaryInfo(
  event: CalendarEvent,
  todayKey: string,
): AnniversaryOccurrenceInfo {
  const parsed = parseDateKey(event.date);
  const today = parseDateKey(todayKey);

  const originRaw = parsed.getFullYear();
  const originYear = originRaw === UNKNOWN_ORIGIN_YEAR ? null : originRaw;
  const monthIdx = parsed.getMonth(); // 0..11
  const day = parsed.getDate();

  let targetYear = today.getFullYear();
  let candidate = clampDayOfMonth(targetYear, monthIdx, day);

  if (candidate < todayKey) {
    targetYear += 1;
    candidate = clampDayOfMonth(targetYear, monthIdx, day);
  }

  const daysUntil = Math.max(0, daysBetweenKeys(todayKey, candidate));
  const turningYears =
    originYear !== null && targetYear > originYear
      ? targetYear - originYear
      : null;

  return {
    nextDateKey: candidate,
    daysUntil,
    month: monthIdx + 1,
    day,
    originYear,
    turningYears,
  };
}

const MONTH_NAMES_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export function formatAnniversaryDate(month: number, day: number): string {
  const name = MONTH_NAMES_ES[Math.max(0, Math.min(11, month - 1))];
  return `${day} de ${name}`;
}

export function formatMilestoneLabel(
  kind: AnniversaryKind,
  turningYears: number | null,
): string | null {
  if (turningYears === null || turningYears <= 0) return null;
  if (kind === "birthday") {
    return turningYears === 1 ? "Cumple 1 año" : `Cumple ${turningYears} años`;
  }
  if (kind === "anniversary") {
    return `${turningYears}.° aniversario`;
  }
  return turningYears === 1 ? "1 año" : `${turningYears} años`;
}

export function formatCountdownLabel(daysUntil: number): string {
  if (daysUntil === 0) return "¡Hoy!";
  if (daysUntil === 1) return "Mañana";
  if (daysUntil <= 30) return `En ${daysUntil} días`;
  const months = Math.round(daysUntil / 30);
  return months === 1 ? "En ~1 mes" : `En ~${months} meses`;
}

export function buildAnniversaryDateKey(
  month: number,
  day: number,
  originYear?: number | null,
): string {
  const year =
    originYear && originYear >= 1910 && originYear <= 2100
      ? originYear
      : UNKNOWN_ORIGIN_YEAR;
  return clampDayOfMonth(year, month - 1, day);
}
