import { toDateKey } from "@/lib/dates";
import type { NotificationItem } from "@/types/alarms";
import type { CalendarEvent } from "@/types/calendar";
import type { TaskItem } from "@/types/tasks";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_EVENT_DURATION_MINUTES = 30;

function parseQueryParam(link: string | undefined, key: string): string | null {
  if (!link) return null;
  const qIndex = link.indexOf("?");
  if (qIndex === -1) return null;
  const params = new URLSearchParams(link.slice(qIndex + 1));
  return params.get(key);
}

function parseTimeToMinutes(time?: string): number | null {
  if (!time) return null;
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function findMatchingEvent(
  notif: NotificationItem,
  events: CalendarEvent[],
): CalendarEvent | undefined {
  const eventId = parseQueryParam(notif.link, "event");
  if (eventId) {
    return events.find((e) => e.id === eventId);
  }
  const prefix = "Recordatorio: ";
  if (notif.title.startsWith(prefix)) {
    const title = notif.title.slice(prefix.length).trim();
    return events.find((e) => e.title.trim() === title);
  }
  return undefined;
}

function findMatchingTask(
  notif: NotificationItem,
  tasks: TaskItem[],
): TaskItem | undefined {
  const taskId = parseQueryParam(notif.link, "task");
  if (taskId) {
    return tasks.find((t) => t.id === taskId);
  }
  const prefix = "Pendiente próximo: ";
  if (notif.title.startsWith(prefix)) {
    const title = notif.title.slice(prefix.length).trim();
    return tasks.find((t) => t.title.trim() === title);
  }
  return undefined;
}

function hasEventEndedToday(event: CalendarEvent, now: Date): boolean {
  if (event.allDay) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const endMinutes = parseTimeToMinutes(event.endTime);
  if (endMinutes !== null) {
    return nowMinutes >= endMinutes;
  }
  const startMinutes = parseTimeToMinutes(event.startTime);
  if (startMinutes !== null) {
    return nowMinutes >= startMinutes + DEFAULT_EVENT_DURATION_MINUTES;
  }
  return false;
}

export function findNotificationIdsForEvent(
  notifications: NotificationItem[],
  event: Pick<CalendarEvent, "id" | "title">,
): string[] {
  const expectedTitle = `Recordatorio: ${event.title}`.trim();
  return notifications
    .filter((n) => {
      if (n.kind !== "event") return false;
      const linkedId = parseQueryParam(n.link, "event");
      if (linkedId) return linkedId === event.id;
      return n.title.trim() === expectedTitle;
    })
    .map((n) => n.id);
}

export function findNotificationIdsForTask(
  notifications: NotificationItem[],
  task: Pick<TaskItem, "id" | "title">,
): string[] {
  const expectedTitle = `Pendiente próximo: ${task.title}`.trim();
  return notifications
    .filter((n) => {
      if (n.kind !== "task") return false;
      const linkedId = parseQueryParam(n.link, "task");
      if (linkedId) return linkedId === task.id;
      return n.title.trim() === expectedTitle;
    })
    .map((n) => n.id);
}

export interface PartitionedNotifications {
  todayNotifications: NotificationItem[];
  historyNotifications: NotificationItem[];
  unreadTodayCount: number;
}

export function partitionNotifications(
  notifications: NotificationItem[],
  events: CalendarEvent[],
  tasks: TaskItem[],
  now: Date = new Date(),
): PartitionedNotifications {
  const todayKey = toDateKey(now);
  const nowMs = now.getTime();
  const todayNotifications: NotificationItem[] = [];
  const historyNotifications: NotificationItem[] = [];

  for (const notif of notifications) {
    const created = new Date(notif.timestamp);
    const createdMs = created.getTime();
    if (Number.isNaN(createdMs)) continue;

    // Descartar notificaciones con más de 7 días
    if (nowMs - createdMs > SEVEN_DAYS_MS) continue;

    const isToday = toDateKey(created) === todayKey;

    if (notif.kind === "event") {
      const matchedEvent = findMatchingEvent(notif, events);
      // Si el evento fue eliminado, la notificación desaparece por completo
      if (!matchedEvent) continue;

      if (isToday && !hasEventEndedToday(matchedEvent, now)) {
        todayNotifications.push(notif);
      } else {
        historyNotifications.push(notif);
      }
      continue;
    }

    if (notif.kind === "task") {
      const matchedTask = findMatchingTask(notif, tasks);
      // Si la tarea fue eliminada o ya se completó, desaparece
      if (!matchedTask || matchedTask.completed) continue;

      if (isToday) {
        todayNotifications.push(notif);
      } else {
        historyNotifications.push(notif);
      }
      continue;
    }

    if (isToday) {
      todayNotifications.push(notif);
    } else {
      historyNotifications.push(notif);
    }
  }

  const unreadTodayCount = todayNotifications.filter((n) => !n.read).length;

  return {
    todayNotifications,
    historyNotifications,
    unreadTodayCount,
  };
}
