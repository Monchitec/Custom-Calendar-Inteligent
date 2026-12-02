"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlarmClock,
  Bell,
  Calendar,
  CheckCheck,
  CheckSquare,
  CreditCard,
  Trash2,
} from "lucide-react";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { Button } from "@/components/shared/ui/Button";
import { cn } from "@/lib/cn";
import { formatTimeDisplay } from "@/lib/dates";
import type { NotificationItem } from "@/types/alarms";

function NotificationKindIcon({ kind }: { kind: NotificationItem["kind"] }) {
  switch (kind) {
    case "alarm":
      return <AlarmClock className="text-primary h-5 w-5" />;
    case "bill":
      return <CreditCard className="text-warning h-5 w-5" />;
    case "task":
      return <CheckSquare className="text-secondary h-5 w-5" />;
    case "event":
      return <Calendar className="text-accent h-5 w-5" />;
    default:
      return <Bell className="text-muted-foreground h-5 w-5" />;
  }
}

function formatNotifTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return formatTimeDisplay(`${hh}:${mm}`);
}

export function MobileNotificationsView() {
  const {
    todayNotifications,
    historyNotifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
  } = useCalendarData();

  const [activeTab, setActiveTab] = useState<"today" | "history">("today");
  const visibleNotifications =
    activeTab === "today" ? todayNotifications : historyNotifications;
  const totalVisibleCount =
    todayNotifications.length + historyNotifications.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-foreground text-2xl font-extrabold tracking-tight">
            Notificaciones
          </h1>
          <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">
            {unreadNotificationsCount === 0
              ? "Estás al día"
              : unreadNotificationsCount === 1
                ? "1 aviso sin leer"
                : `${unreadNotificationsCount} avisos sin leer`}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {unreadNotificationsCount > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={markAllNotificationsRead}
              aria-label="Marcar todas como leídas"
            >
              <CheckCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Marcar leídas</span>
            </Button>
          )}
          {totalVisibleCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={clearNotifications}
              aria-label="Limpiar bandeja"
              title="Limpiar bandeja"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="border-border bg-surface/60 flex gap-1 rounded-2xl border p-1">
        <button
          type="button"
          onClick={() => setActiveTab("today")}
          className={cn(
            "flex-1 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
            activeTab === "today"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Hoy
          {todayNotifications.length > 0 && (
            <span className="bg-primary-soft text-primary ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {todayNotifications.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={cn(
            "flex-1 cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
            activeTab === "history"
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Historial (7 días)
          {historyNotifications.length > 0 && (
            <span className="bg-muted text-muted-foreground ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
              {historyNotifications.length}
            </span>
          )}
        </button>
      </div>

      {visibleNotifications.length === 0 ? (
        <div className="border-border bg-card flex flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-14 text-center">
          <div className="bg-primary-soft text-primary mb-3 flex h-14 w-14 items-center justify-center rounded-2xl">
            <Bell className="h-7 w-7" />
          </div>
          <h2 className="text-foreground text-base font-extrabold">
            {activeTab === "today"
              ? "Sin notificaciones hoy"
              : "Sin historial reciente"}
          </h2>
          <p className="text-muted-foreground mt-1 max-w-sm text-xs">
            {activeTab === "today"
              ? "Aquí aparecerán tus avisos activos de hoy (eventos, pagos, alarmas y tareas)."
              : "Aquí verás los avisos pasados de los últimos 7 días."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleNotifications.map((n) => {
            const timeText = formatNotifTimestamp(n.timestamp);
            const content = (
              <div
                className={cn(
                  "border-border bg-card flex items-start gap-3 rounded-2xl border p-3.5 transition-colors",
                  activeTab === "today" &&
                    !n.read &&
                    "border-primary/35 bg-primary-soft/25",
                  activeTab === "history" && "opacity-80",
                )}
              >
                <div className="bg-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                  <NotificationKindIcon kind={n.kind} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-foreground truncate text-sm font-extrabold">
                      {n.title}
                    </h3>
                    {activeTab === "today" && !n.read && (
                      <span
                        aria-label="Sin leer"
                        className="bg-primary h-2 w-2 shrink-0 rounded-full"
                      />
                    )}
                  </div>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {n.body}
                  </p>
                  {timeText && (
                    <span className="text-muted-foreground/80 mt-1 block text-[11px] font-medium tabular-nums">
                      {timeText}
                    </span>
                  )}
                </div>
              </div>
            );

            if (n.link) {
              return (
                <Link
                  key={n.id}
                  href={n.link}
                  onClick={() => markNotificationRead(n.id)}
                  className="block"
                >
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={n.id}
                type="button"
                onClick={() => markNotificationRead(n.id)}
                className="block w-full cursor-pointer text-left"
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
