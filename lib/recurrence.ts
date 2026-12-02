import type { BillStatus, RecurringBill } from "@/types/bills";
import type {
  BaseRecurrenceFrequency,
  CalendarEvent,
  Profile,
  ProjectedCalendarItem,
  RecurrenceFrequency,
  RecurrenceUnit,
} from "@/types/calendar";
import type { Checklist, TaskItem } from "@/types/tasks";
import {
  addDays,
  addDaysToKey,
  clampDayOfMonth,
  daysBetweenKeys,
  formatDateWithWeekday,
  formatShortDate,
  getMonthKeyFromDateKey,
  parseDateKey,
  startOfWeekMonday,
  toDateKey,
} from "./dates";

const DAY_SHORT_BY_DOW: Record<number, string> = {
  0: "Dom",
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
  6: "Sáb",
};

/** Orden visual Lunes -> Domingo con su valor Date.getDay() */
export const MONDAY_FIRST_DAYS: Array<{
  dow: number;
  tiny: string;
  short: string;
}> = [
  { dow: 1, tiny: "L", short: "Lun" },
  { dow: 2, tiny: "M", short: "Mar" },
  { dow: 3, tiny: "X", short: "Mié" },
  { dow: 4, tiny: "J", short: "Jue" },
  { dow: 5, tiny: "V", short: "Vie" },
  { dow: 6, tiny: "S", short: "Sáb" },
  { dow: 0, tiny: "D", short: "Dom" },
];

export function splitRecurrence(rec: string): {
  base: BaseRecurrenceFrequency;
  until: string | null;
} {
  const idx = rec.indexOf("|until:");
  if (idx === -1) {
    return { base: (rec || "none") as BaseRecurrenceFrequency, until: null };
  }
  const base = (rec.slice(0, idx) || "none") as BaseRecurrenceFrequency;
  const untilRaw = rec.slice(idx + 7).trim();
  const until = /^\d{4}-\d{2}-\d{2}$/.test(untilRaw) ? untilRaw : null;
  return { base, until };
}

export function encodeRecurrenceWithUntil(
  base: BaseRecurrenceFrequency,
  until?: string | null,
): RecurrenceFrequency {
  if (base === "none" || !until || !/^\d{4}-\d{2}-\d{2}$/.test(until)) {
    return base;
  }
  return `${base}|until:${until}`;
}

export function isCustomDaysRecurrence(rec: string): rec is `days:${string}` {
  return splitRecurrence(rec).base.startsWith("days:");
}

export function isBiweeklyDaysRecurrence(
  rec: string,
): rec is `biweekly_days:${string}` {
  return splitRecurrence(rec).base.startsWith("biweekly_days:");
}

export function isCycleRecurrence(
  rec: string,
): rec is `cycle:${number}:${number}:${string}` {
  return splitRecurrence(rec).base.startsWith("cycle:");
}

export function parseCycleRecurrence(rec: string): {
  onWeeks: number;
  offWeeks: number;
  days: number[];
} | null {
  const { base } = splitRecurrence(rec);
  if (!base.startsWith("cycle:")) return null;
  const parts = base.slice(6).split(":");
  if (parts.length < 3) return null;
  const onWeeks = Math.max(1, Math.min(12, Math.floor(Number(parts[0]) || 1)));
  const offWeeks = Math.max(1, Math.min(12, Math.floor(Number(parts[1]) || 1)));
  const days = parts[2]
    .split(",")
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  return { onWeeks, offWeeks, days };
}

export function encodeCycleRecurrence(
  onWeeks: number,
  offWeeks: number,
  days: number[],
): `cycle:${number}:${number}:${string}` {
  const safeOn = Math.max(1, Math.min(12, Math.floor(onWeeks)));
  const safeOff = Math.max(1, Math.min(12, Math.floor(offWeeks)));
  const unique = Array.from(new Set(days.filter((d) => d >= 0 && d <= 6))).sort(
    (a, b) => a - b,
  );
  return `cycle:${safeOn}:${safeOff}:${unique.join(",")}`;
}

export function isEveryRecurrence(
  rec: string,
): rec is
  | `every:${number}:${RecurrenceUnit}`
  | `every:${number}:week:${string}` {
  return splitRecurrence(rec).base.startsWith("every:");
}

export function parseEveryRecurrence(rec: string): {
  interval: number;
  unit: RecurrenceUnit;
  days: number[];
} | null {
  const { base } = splitRecurrence(rec);
  if (!base.startsWith("every:")) return null;
  const parts = base.slice(6).split(":");
  if (parts.length < 2) return null;
  const interval = Math.max(1, Math.min(99, Math.floor(Number(parts[0]) || 1)));
  const unitRaw = parts[1];
  if (
    unitRaw !== "day" &&
    unitRaw !== "week" &&
    unitRaw !== "month" &&
    unitRaw !== "year"
  ) {
    return null;
  }
  const days =
    unitRaw === "week" && parts[2]
      ? parts[2]
          .split(",")
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
      : [];
  return { interval, unit: unitRaw, days };
}

export function encodeIntervalRecurrence(params: {
  interval: number;
  unit: RecurrenceUnit;
  days?: number[];
  eventDow?: number;
}): BaseRecurrenceFrequency {
  const safeInterval = Math.max(
    1,
    Math.min(99, Math.floor(params.interval) || 1),
  );
  const { unit } = params;

  if (unit === "day") {
    return safeInterval === 1 ? "daily" : `every:${safeInterval}:day`;
  }
  if (unit === "month") {
    return safeInterval === 1 ? "monthly" : `every:${safeInterval}:month`;
  }
  if (unit === "year") {
    return safeInterval === 1 ? "yearly" : `every:${safeInterval}:year`;
  }

  // unit === "week"
  const uniqueDays = Array.from(
    new Set((params.days ?? []).filter((d) => d >= 0 && d <= 6)),
  ).sort((a, b) => a - b);
  const matchesOnlyEventDay =
    uniqueDays.length === 0 ||
    (params.eventDow !== undefined &&
      uniqueDays.length === 1 &&
      uniqueDays[0] === params.eventDow);

  if (safeInterval === 1) {
    return matchesOnlyEventDay ? "weekly" : `days:${uniqueDays.join(",")}`;
  }
  if (safeInterval === 2) {
    return matchesOnlyEventDay
      ? "biweekly"
      : `biweekly_days:${uniqueDays.join(",")}`;
  }
  return uniqueDays.length > 0
    ? `every:${safeInterval}:week:${uniqueDays.join(",")}`
    : `every:${safeInterval}:week`;
}

export function parseRecurrenceToInterval(
  rec: string,
  fallbackDow: number,
): {
  enabled: boolean;
  interval: number;
  unit: RecurrenceUnit;
  days: number[];
} {
  const { base } = splitRecurrence(rec);
  if (base === "none") {
    return { enabled: false, interval: 1, unit: "week", days: [fallbackDow] };
  }
  if (base === "daily") {
    return { enabled: true, interval: 1, unit: "day", days: [fallbackDow] };
  }
  if (base === "weekdays") {
    return { enabled: true, interval: 1, unit: "week", days: [1, 2, 3, 4, 5] };
  }
  if (base === "weekly") {
    return { enabled: true, interval: 1, unit: "week", days: [fallbackDow] };
  }
  if (base === "biweekly") {
    return { enabled: true, interval: 2, unit: "week", days: [fallbackDow] };
  }
  if (base === "monthly") {
    return { enabled: true, interval: 1, unit: "month", days: [fallbackDow] };
  }
  if (base === "yearly") {
    return { enabled: true, interval: 1, unit: "year", days: [fallbackDow] };
  }
  if (base.startsWith("days:")) {
    const days = parseCustomRecurrenceDays(base);
    return {
      enabled: true,
      interval: 1,
      unit: "week",
      days: days.length > 0 ? days : [fallbackDow],
    };
  }
  if (base.startsWith("biweekly_days:")) {
    const days = parseCustomRecurrenceDays(base);
    return {
      enabled: true,
      interval: 2,
      unit: "week",
      days: days.length > 0 ? days : [fallbackDow],
    };
  }
  if (base.startsWith("every:")) {
    const parsed = parseEveryRecurrence(base);
    if (parsed) {
      return {
        enabled: true,
        interval: parsed.interval,
        unit: parsed.unit,
        days: parsed.days.length > 0 ? parsed.days : [fallbackDow],
      };
    }
  }
  if (base.startsWith("cycle:")) {
    const parsed = parseCycleRecurrence(base);
    if (parsed) {
      return {
        enabled: true,
        interval: parsed.onWeeks + parsed.offWeeks,
        unit: "week",
        days: parsed.days.length > 0 ? parsed.days : [fallbackDow],
      };
    }
  }
  return { enabled: true, interval: 1, unit: "week", days: [fallbackDow] };
}

export function parseCustomRecurrenceDays(rec: string): number[] {
  const { base } = splitRecurrence(rec);
  if (base.startsWith("cycle:")) {
    return parseCycleRecurrence(base)?.days ?? [];
  }
  if (base.startsWith("every:")) {
    return parseEveryRecurrence(base)?.days ?? [];
  }
  const raw = base.startsWith("days:")
    ? base.slice(5)
    : base.startsWith("biweekly_days:")
      ? base.slice(14)
      : "";
  if (!raw) return [];
  return raw
    .split(",")
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
}

export function encodeCustomRecurrenceDays(days: number[]): `days:${string}` {
  const unique = Array.from(new Set(days.filter((d) => d >= 0 && d <= 6))).sort(
    (a, b) => a - b,
  );
  return `days:${unique.join(",")}`;
}

export function encodeBiweeklyRecurrenceDays(
  days: number[],
): `biweekly_days:${string}` {
  const unique = Array.from(new Set(days.filter((d) => d >= 0 && d <= 6))).sort(
    (a, b) => a - b,
  );
  return `biweekly_days:${unique.join(",")}`;
}

export function formatRecurrenceLabel(rec: string): string {
  const { base, until } = splitRecurrence(rec);
  let baseLabel = "No se repite";
  if (base === "daily") baseLabel = "Todos los días";
  else if (base === "weekdays") baseLabel = "Lunes a viernes";
  else if (base === "weekly") baseLabel = "Cada semana";
  else if (base === "biweekly") baseLabel = "Cada 2 semanas";
  else if (base === "monthly") baseLabel = "Cada mes";
  else if (base === "yearly") baseLabel = "Cada año";
  else if (base.startsWith("days:")) {
    const days = parseCustomRecurrenceDays(base);
    if (days.length > 0) {
      const ordered = MONDAY_FIRST_DAYS.filter((d) => days.includes(d.dow)).map(
        (d) => DAY_SHORT_BY_DOW[d.dow],
      );
      baseLabel = `Cada ${ordered.join(", ")}`;
    }
  } else if (base.startsWith("biweekly_days:")) {
    const days = parseCustomRecurrenceDays(base);
    if (days.length > 0) {
      const ordered = MONDAY_FIRST_DAYS.filter((d) => days.includes(d.dow)).map(
        (d) => DAY_SHORT_BY_DOW[d.dow],
      );
      baseLabel = `Cada 2 sem. · ${ordered.join(", ")}`;
    }
  } else if (base.startsWith("cycle:")) {
    const parsed = parseCycleRecurrence(base);
    if (parsed && parsed.days.length > 0) {
      const ordered = MONDAY_FIRST_DAYS.filter((d) =>
        parsed.days.includes(d.dow),
      ).map((d) => DAY_SHORT_BY_DOW[d.dow]);
      const pattern =
        parsed.onWeeks === 1 && parsed.offWeeks === 1
          ? "Cada 2 sem."
          : `${parsed.onWeeks} sem. sí / ${parsed.offWeeks} no`;
      baseLabel = `${pattern} · ${ordered.join(", ")}`;
    }
  } else if (base.startsWith("every:")) {
    const parsed = parseEveryRecurrence(base);
    if (parsed) {
      const { interval, unit, days } = parsed;
      if (unit === "day") {
        baseLabel = interval === 1 ? "Todos los días" : `Cada ${interval} días`;
      } else if (unit === "month") {
        baseLabel = interval === 1 ? "Cada mes" : `Cada ${interval} meses`;
      } else if (unit === "year") {
        baseLabel = interval === 1 ? "Cada año" : `Cada ${interval} años`;
      } else if (unit === "week") {
        const prefix =
          interval === 1 ? "Cada semana" : `Cada ${interval} semanas`;
        if (days.length > 0) {
          const ordered = MONDAY_FIRST_DAYS.filter((d) =>
            days.includes(d.dow),
          ).map((d) => DAY_SHORT_BY_DOW[d.dow]);
          baseLabel =
            interval === 1
              ? `Cada ${ordered.join(", ")}`
              : `Cada ${interval} sem. · ${ordered.join(", ")}`;
        } else {
          baseLabel = prefix;
        }
      }
    }
  }
  if (baseLabel === "No se repite" || !until) return baseLabel;
  return `${baseLabel} · hasta ${formatShortDate(until)}`;
}

export function projectEventOccurrences(
  event: CalendarEvent,
  rangeStartKey: string,
  rangeEndKey: string,
): string[] {
  const raw = projectEventOccurrencesRaw(event, rangeStartKey, rangeEndKey);
  if (!event.excludedDates || event.excludedDates.length === 0) return raw;
  const excluded = new Set(event.excludedDates);
  return raw.filter((d) => !excluded.has(d));
}

export function getRecurrencePreviewLabels(params: {
  startDate: string;
  interval: number;
  unit: RecurrenceUnit;
  days: number[];
  until?: string | null;
  limit?: number;
}): string[] {
  const { startDate, interval, unit, days, until, limit = 3 } = params;
  if (!startDate || unit === "year") return [];

  const eventDow = parseDateKey(startDate).getDay();
  const base = encodeIntervalRecurrence({
    interval,
    unit,
    days: days.length > 0 ? days : [eventDow],
    eventDow,
  });
  const recurrence = encodeRecurrenceWithUntil(base, until);

  const safeInterval = Math.max(1, interval);
  const lookaheadDays =
    unit === "day"
      ? safeInterval * (limit + 2)
      : unit === "week"
        ? safeInterval * 7 * (limit + 2) + 7
        : safeInterval * 32 * (limit + 1);

  const rangeEndKey = addDaysToKey(startDate, lookaheadDays);
  const dummyEvent: CalendarEvent = {
    id: "__preview__",
    title: "",
    date: startDate,
    allDay: true,
    profileId: "",
    recurrence,
    reminderMinutes: null,
  };

  const dates = projectEventOccurrences(dummyEvent, startDate, rangeEndKey).slice(
    0,
    limit,
  );
  const startYear = startDate.slice(0, 4);

  return dates.map((d) => {
    if (unit === "month") {
      const baseShort = formatShortDate(d);
      return d.slice(0, 4) !== startYear ? `${baseShort} ${d.slice(0, 4)}` : baseShort;
    }
    return formatDateWithWeekday(d);
  });
}

function projectEventOccurrencesRaw(
  event: CalendarEvent,
  rangeStartKey: string,
  rangeEndKey: string,
): string[] {
  const results: string[] = [];
  const { base, until } = splitRecurrence(event.recurrence);
  const effectiveRangeEndKey =
    until && until < rangeEndKey ? until : rangeEndKey;

  if (
    event.date > effectiveRangeEndKey ||
    rangeStartKey > effectiveRangeEndKey
  ) {
    return results;
  }

  if (base === "none") {
    if (event.date >= rangeStartKey && event.date <= effectiveRangeEndKey) {
      results.push(event.date);
    }
    return results;
  }

  const start = parseDateKey(event.date);
  const rangeStart = parseDateKey(rangeStartKey);
  const rangeEnd = parseDateKey(effectiveRangeEndKey);

  if (isCustomDaysRecurrence(base)) {
    const customDays = parseCustomRecurrenceDays(base);
    if (customDays.length === 0) return results;
    let cursor = start < rangeStart ? new Date(rangeStart) : new Date(start);
    while (cursor <= rangeEnd) {
      const key = toDateKey(cursor);
      if (key >= event.date && customDays.includes(cursor.getDay())) {
        results.push(key);
      }
      cursor = addDays(cursor, 1);
    }
    return results;
  }

  if (isEveryRecurrence(base)) {
    const parsed = parseEveryRecurrence(base);
    if (!parsed) return results;
    const { interval, unit, days } = parsed;

    if (unit === "day") {
      let cursor = start < rangeStart ? new Date(rangeStart) : new Date(start);
      while (cursor <= rangeEnd) {
        const key = toDateKey(cursor);
        const diff = daysBetweenKeys(event.date, key);
        if (diff >= 0 && diff % interval === 0) {
          results.push(key);
        }
        cursor = addDays(cursor, 1);
      }
      return results;
    }

    if (unit === "week") {
      const customDays = days.length > 0 ? days : [start.getDay()];
      const startWeekMon = startOfWeekMonday(start);
      const firstWeekEnd = addDays(startWeekMon, 6);
      let hasMatchInStartWeek = false;
      let probe = new Date(start);
      while (probe <= firstWeekEnd) {
        if (customDays.includes(probe.getDay())) {
          hasMatchInStartWeek = true;
          break;
        }
        probe = addDays(probe, 1);
      }
      const anchorWeekMonKey = toDateKey(
        hasMatchInStartWeek ? startWeekMon : addDays(startWeekMon, 7),
      );

      let cursor = start < rangeStart ? new Date(rangeStart) : new Date(start);
      while (cursor <= rangeEnd) {
        const key = toDateKey(cursor);
        if (key >= event.date && customDays.includes(cursor.getDay())) {
          const cursorWeekMonKey = toDateKey(startOfWeekMonday(cursor));
          const weeksDiff = Math.round(
            daysBetweenKeys(anchorWeekMonKey, cursorWeekMonKey) / 7,
          );
          if (weeksDiff >= 0 && weeksDiff % interval === 0) {
            results.push(key);
          }
        }
        cursor = addDays(cursor, 1);
      }
      return results;
    }

    if (unit === "month") {
      const startDay = start.getDate();
      const startMonthTotal = start.getFullYear() * 12 + start.getMonth();
      let y = Math.max(start.getFullYear(), rangeStart.getFullYear());
      let m = y === rangeStart.getFullYear() ? rangeStart.getMonth() : 0;
      const endYear = rangeEnd.getFullYear();
      const endMonth = rangeEnd.getMonth();

      while (y < endYear || (y === endYear && m <= endMonth)) {
        const delta = y * 12 + m - startMonthTotal;
        if (delta >= 0 && delta % interval === 0) {
          const candidate = clampDayOfMonth(y, m, startDay);
          if (
            candidate >= event.date &&
            candidate >= rangeStartKey &&
            candidate <= effectiveRangeEndKey
          ) {
            results.push(candidate);
          }
        }
        m += 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
      }
      return results;
    }

    if (unit === "year") {
      const startYear = start.getFullYear();
      const startMonth = start.getMonth();
      const startDay = start.getDate();
      for (
        let y = Math.max(startYear, rangeStart.getFullYear());
        y <= rangeEnd.getFullYear();
        y += 1
      ) {
        if ((y - startYear) % interval === 0) {
          const candidate = clampDayOfMonth(y, startMonth, startDay);
          if (
            candidate >= event.date &&
            candidate >= rangeStartKey &&
            candidate <= effectiveRangeEndKey
          ) {
            results.push(candidate);
          }
        }
      }
      return results;
    }
  }

  if (isBiweeklyDaysRecurrence(base) || isCycleRecurrence(base)) {
    const cycle = isCycleRecurrence(base)
      ? parseCycleRecurrence(base)
      : { onWeeks: 1, offWeeks: 1, days: parseCustomRecurrenceDays(base) };
    if (!cycle || cycle.days.length === 0) return results;

    const { onWeeks, offWeeks, days: customDays } = cycle;
    const cycleLength = onWeeks + offWeeks;
    const startWeekMon = startOfWeekMonday(start);
    const firstWeekEnd = addDays(startWeekMon, 6);
    let hasMatchInStartWeek = false;
    let probe = new Date(start);
    while (probe <= firstWeekEnd) {
      if (customDays.includes(probe.getDay())) {
        hasMatchInStartWeek = true;
        break;
      }
      probe = addDays(probe, 1);
    }
    const anchorWeekMonKey = toDateKey(
      hasMatchInStartWeek ? startWeekMon : addDays(startWeekMon, 7),
    );

    let cursor = start < rangeStart ? new Date(rangeStart) : new Date(start);
    while (cursor <= rangeEnd) {
      const key = toDateKey(cursor);
      if (key >= event.date && customDays.includes(cursor.getDay())) {
        const cursorWeekMonKey = toDateKey(startOfWeekMonday(cursor));
        const weeksDiff = Math.round(
          daysBetweenKeys(anchorWeekMonKey, cursorWeekMonKey) / 7,
        );
        if (weeksDiff >= 0 && weeksDiff % cycleLength < onWeeks) {
          results.push(key);
        }
      }
      cursor = addDays(cursor, 1);
    }
    return results;
  }

  if (
    base === "daily" ||
    base === "weekdays" ||
    base === "weekly" ||
    base === "biweekly"
  ) {
    let cursor = start < rangeStart ? new Date(rangeStart) : new Date(start);
    const startWeekday = start.getDay();

    while (cursor <= rangeEnd) {
      const key = toDateKey(cursor);
      const diff = daysBetweenKeys(event.date, key);
      if (diff >= 0) {
        if (base === "daily") {
          results.push(key);
        } else if (base === "weekdays") {
          const dow = cursor.getDay();
          if (dow >= 1 && dow <= 5) results.push(key);
        } else if (base === "weekly") {
          if (cursor.getDay() === startWeekday) results.push(key);
        } else if (base === "biweekly") {
          if (diff % 14 === 0) results.push(key);
        }
      }
      cursor = addDays(cursor, 1);
    }
    return results;
  }

  if (base === "monthly") {
    const startDay = start.getDate();
    let y = Math.max(start.getFullYear(), rangeStart.getFullYear());
    let m = y === rangeStart.getFullYear() ? rangeStart.getMonth() : 0;
    const endYear = rangeEnd.getFullYear();
    const endMonth = rangeEnd.getMonth();

    while (y < endYear || (y === endYear && m <= endMonth)) {
      const candidate = clampDayOfMonth(y, m, startDay);
      if (
        candidate >= event.date &&
        candidate >= rangeStartKey &&
        candidate <= effectiveRangeEndKey
      ) {
        results.push(candidate);
      }
      m += 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
    }
    return results;
  }

  if (base === "yearly") {
    const startMonth = start.getMonth();
    const startDay = start.getDate();
    for (
      let y = Math.max(start.getFullYear(), rangeStart.getFullYear());
      y <= rangeEnd.getFullYear();
      y += 1
    ) {
      const candidate = clampDayOfMonth(y, startMonth, startDay);
      if (
        candidate >= event.date &&
        candidate >= rangeStartKey &&
        candidate <= effectiveRangeEndKey
      ) {
        results.push(candidate);
      }
    }
  }

  return results;
}

export function getBillOccurrenceKey(
  bill: RecurringBill,
  dueDateKey: string,
): string {
  if (
    bill.frequency === "monthly" ||
    bill.frequency === "quarterly" ||
    bill.frequency === "yearly"
  ) {
    return getMonthKeyFromDateKey(dueDateKey);
  }
  return dueDateKey;
}

export function projectBillOccurrences(
  bill: RecurringBill,
  rangeStartKey: string,
  rangeEndKey: string,
): Array<{ dueDate: string; occurrenceKey: string; isPaid: boolean }> {
  let raw = projectBillOccurrencesRaw(bill, rangeStartKey, rangeEndKey);
  if (bill.endDate) {
    raw = raw.filter((occ) => occ.dueDate <= bill.endDate!);
  }
  if (bill.excludedMonths && bill.excludedMonths.length > 0) {
    const excluded = new Set(bill.excludedMonths);
    raw = raw.filter(
      (occ) => !excluded.has(getMonthKeyFromDateKey(occ.dueDate)),
    );
  }
  return raw;
}

function projectBillOccurrencesRaw(
  bill: RecurringBill,
  rangeStartKey: string,
  rangeEndKey: string,
): Array<{ dueDate: string; occurrenceKey: string; isPaid: boolean }> {
  const occurrences: Array<{
    dueDate: string;
    occurrenceKey: string;
    isPaid: boolean;
  }> = [];

  if (bill.startDate > rangeEndKey) return occurrences;
  if (bill.endDate && rangeStartKey > bill.endDate) return occurrences;

  const start = parseDateKey(bill.startDate);
  const rangeStart = parseDateKey(rangeStartKey);
  const rangeEnd = parseDateKey(rangeEndKey);

  if (bill.frequency === "once") {
    if (bill.startDate >= rangeStartKey && bill.startDate <= rangeEndKey) {
      const occKey = getBillOccurrenceKey(bill, bill.startDate);
      occurrences.push({
        dueDate: bill.startDate,
        occurrenceKey: occKey,
        isPaid: bill.paidOccurrences.includes(occKey),
      });
    }
    return occurrences;
  }

  if (bill.frequency === "weekly" || bill.frequency === "biweekly") {
    const step = bill.frequency === "weekly" ? 7 : 14;
    let cursor = new Date(start);
    while (cursor <= rangeEnd) {
      const key = toDateKey(cursor);
      if (key >= rangeStartKey && key <= rangeEndKey) {
        const occKey = getBillOccurrenceKey(bill, key);
        occurrences.push({
          dueDate: key,
          occurrenceKey: occKey,
          isPaid: bill.paidOccurrences.includes(occKey),
        });
      }
      cursor = addDays(cursor, step);
    }
    return occurrences;
  }

  // monthly / quarterly / yearly
  let y = rangeStart.getFullYear();
  let m = rangeStart.getMonth();
  const endY = rangeEnd.getFullYear();
  const endM = rangeEnd.getMonth();
  const startMonthTotal = start.getFullYear() * 12 + start.getMonth();

  while (y < endY || (y === endY && m <= endM)) {
    const curMonthTotal = y * 12 + m;
    const delta = curMonthTotal - startMonthTotal;
    const matchesCycle =
      delta >= 0 &&
      (bill.frequency === "monthly" ||
        (bill.frequency === "quarterly" && delta % 3 === 0) ||
        (bill.frequency === "yearly" && delta % 12 === 0));

    if (matchesCycle) {
      const candidate = clampDayOfMonth(y, m, bill.dueDay);
      if (candidate >= rangeStartKey && candidate <= rangeEndKey) {
        const occKey = getBillOccurrenceKey(bill, candidate);
        occurrences.push({
          dueDate: candidate,
          occurrenceKey: occKey,
          isPaid: bill.paidOccurrences.includes(occKey),
        });
      }
    }

    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }

  return occurrences;
}

export function getBillStatus(
  isPaid: boolean,
  dueDateKey: string,
  todayKey: string,
  reminderDaysBefore: number,
): BillStatus {
  if (isPaid) return "paid";
  const diff = daysBetweenKeys(todayKey, dueDateKey);
  if (diff < 0) return "overdue";
  if (diff <= Math.max(reminderDaysBefore, 3)) return "due-soon";
  return "upcoming";
}

export function buildProjectedCalendarItems(params: {
  events: CalendarEvent[];
  bills: RecurringBill[];
  tasks: TaskItem[];
  checklists?: Checklist[];
  todayKey?: string;
  profiles: Profile[];
  rangeStartKey: string;
  rangeEndKey: string;
  includeBills: boolean;
  includeTasks: boolean;
}): ProjectedCalendarItem[] {
  const {
    events,
    bills,
    tasks,
    checklists = [],
    todayKey,
    profiles,
    rangeStartKey,
    rangeEndKey,
    includeBills,
    includeTasks,
  } = params;

  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const items: ProjectedCalendarItem[] = [];

  for (const event of events) {
    const profile = profileMap.get(event.profileId);
    if (profile && !profile.visible) continue;
    const dates = projectEventOccurrences(event, rangeStartKey, rangeEndKey);
    for (const dateKey of dates) {
      items.push({
        id: `event:${event.id}:${dateKey}`,
        source: "event",
        sourceId: event.id,
        title: event.title,
        date: dateKey,
        startTime: event.allDay ? undefined : event.startTime,
        endTime: event.allDay ? undefined : event.endTime,
        allDay: event.allDay,
        colorSlot: profile?.colorSlot ?? "cat-1",
        profileId: event.profileId,
        profileLabel: profile?.name ?? "General",
        visualIcon: event.visualIcon,
        location: event.location,
        notes: event.notes,
        completed: event.completed,
        recurrence: event.recurrence,
        reminderMinutes: event.reminderMinutes,
      });
    }
  }

  if (includeBills) {
    const defaultProfile = profiles.find((p) => p.isPrimary) ?? profiles[0];
    for (const bill of bills) {
      if (bill.kind === "income") continue;
      const billProfile =
        (bill.profileId ? profileMap.get(bill.profileId) : undefined) ??
        defaultProfile;
      if (billProfile && !billProfile.visible) continue;
      const occs = projectBillOccurrences(bill, rangeStartKey, rangeEndKey);
      for (const occ of occs) {
        const occMonthKey = getMonthKeyFromDateKey(occ.dueDate);
        items.push({
          id: `bill:${bill.id}:${occ.dueDate}`,
          source: "bill",
          sourceId: bill.id,
          title: bill.name,
          date: occ.dueDate,
          allDay: true,
          colorSlot: billProfile?.colorSlot ?? "cat-bills",
          profileId: billProfile?.id ?? "__bills__",
          profileLabel: billProfile?.name ?? "Pagos",
          visualIcon: bill.visualIcon,
          amount: bill.amountOverrides?.[occMonthKey] ?? bill.amount,
          currency: billProfile?.currency ?? bill.currency,
          billPaid: occ.isPaid,
          notes: bill.provider ? `Proveedor: ${bill.provider}` : bill.notes,
        });
      }
    }
  }

  if (includeTasks) {
    for (const task of tasks) {
      if (!task.showOnCalendar || !task.dueDate) continue;
      if (task.dueDate < rangeStartKey || task.dueDate > rangeEndKey) continue;
      const profile = profileMap.get(task.profileId);
      if (profile && !profile.visible) continue;
      items.push({
        id: `task:${task.id}:${task.dueDate}`,
        source: "task",
        sourceId: task.id,
        title: task.title,
        date: task.dueDate,
        startTime: task.dueTime,
        allDay: !task.dueTime,
        colorSlot: profile?.colorSlot ?? "cat-6",
        profileId: task.profileId,
        profileLabel: profile?.name ?? "Tarea",
        visualIcon: task.visualIcon,
        completed: task.completed,
        notes: task.notes,
      });
    }

    // Proyectar rutinas diarias en el día de hoy si hoy cae dentro del rango visible
    if (todayKey && todayKey >= rangeStartKey && todayKey <= rangeEndKey) {
      for (const cl of checklists) {
        if (cl.resetSchedule !== "daily") continue;
        const profile = profileMap.get(cl.profileId);
        if (profile && !profile.visible) continue;
        const totalSteps = cl.steps.length;
        const doneSteps = cl.steps.filter((s) => s.done).length;
        const allDone = totalSteps > 0 && doneSteps === totalSteps;

        items.push({
          id: `checklist:${cl.id}:${todayKey}`,
          source: "task",
          sourceId: cl.id,
          title:
            totalSteps > 0
              ? `${cl.title} (${doneSteps}/${totalSteps})`
              : cl.title,
          date: todayKey,
          allDay: true,
          colorSlot: profile?.colorSlot ?? "cat-6",
          profileId: cl.profileId,
          profileLabel: profile?.name ?? "Rutina",
          completed: allDone,
          notes: cl.description,
        });
      }
    }
  }

  items.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return (a.startTime ?? "").localeCompare(b.startTime ?? "");
  });

  return items;
}
