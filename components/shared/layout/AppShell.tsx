"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlarmClock,
  Bell,
  CalendarDays,
  CalendarHeart,
  CheckSquare,
  ChevronLeft,
  CreditCard,
  Home,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { UserAccountMenu } from "@/components/auth/UserAccountMenu";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { useTheme } from "@/components/shared/providers/ThemeProvider";
import { Button } from "@/components/shared/ui/Button";
import { useClock } from "@/hooks/useClock";
import {
  computeAnniversaryInfo,
  isAnniversaryEvent,
} from "@/lib/anniversaries";
import { cn } from "@/lib/cn";
import { clampDayOfMonth, formatShortDate, toMonthKey } from "@/lib/dates";
import { getBillOccurrenceKey, getBillStatus } from "@/lib/recurrence";
import type { AppModuleId } from "@/types/alarms";
import { ActiveReminderToast } from "./ActiveReminderToast";
import { NotificationPopover } from "./NotificationPopover";
import { QuickAddModal } from "./QuickAddModal";
import { RingingAlarmBanner } from "./RingingAlarmBanner";

interface ModuleNavItem {
  id: AppModuleId;
  href: string;
  label: string;
  icon: typeof CalendarDays;
}

const APP_MODULES: ModuleNavItem[] = [
  {
    id: "calendar",
    href: "/",
    label: "Calendario",
    icon: CalendarDays,
  },
  {
    id: "tasks",
    href: "/tareas",
    label: "Mis Tareas",
    icon: CheckSquare,
  },
  {
    id: "bills",
    href: "/pagos",
    label: "Pagos",
    icon: CreditCard,
  },
  {
    id: "anniversaries",
    href: "/aniversarios",
    label: "Aniversarios",
    icon: CalendarHeart,
  },
  {
    id: "alarms",
    href: "/alarmas",
    label: "Alarmas",
    icon: AlarmClock,
  },
];

const MOBILE_SUBPAGE_HEADER: Array<{
  prefix: string;
  title: string;
  backHref: string;
}> = [
  { prefix: "/tareas", title: "Mis Tareas", backHref: "/" },
  { prefix: "/pagos", title: "Pagos", backHref: "/" },
  { prefix: "/aniversarios", title: "Aniversarios", backHref: "/" },
  { prefix: "/configuracion", title: "Ajustes", backHref: "/me" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const clock = useClock();
  const { config, toggleMode } = useTheme();
  const {
    events,
    tasks,
    bills,
    alarms,
    unreadNotificationsCount,
    preferences,
    openQuickAdd,
  } = useCalendarData();

  const visibleModules = useMemo(() => {
    const hidden = new Set(preferences.hiddenModules ?? []);
    return APP_MODULES.filter((m) => m.id === "calendar" || !hidden.has(m.id));
  }, [preferences.hiddenModules]);

  const isCalendarRoot = pathname === "/" || pathname.startsWith("/calendario");

  const isMobileRootTab =
    pathname === "/" ||
    pathname.startsWith("/alarmas") ||
    pathname.startsWith("/notificaciones") ||
    pathname.startsWith("/me");

  const mobileSubpage = MOBILE_SUBPAGE_HEADER.find((s) =>
    pathname.startsWith(s.prefix),
  );

  const hideTopHeader =
    isCalendarRoot ||
    pathname.startsWith("/tareas") ||
    pathname.startsWith("/pagos") ||
    pathname.startsWith("/aniversarios") ||
    pathname.startsWith("/alarmas") ||
    pathname.startsWith("/notificaciones") ||
    pathname.startsWith("/configuracion") ||
    pathname.startsWith("/me");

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

  const soonAnniversariesCount = useMemo(() => {
    if (!clock.ready) return 0;
    let count = 0;
    for (const ev of events) {
      if (!isAnniversaryEvent(ev)) continue;
      if (ev.reminderMinutes === null || ev.reminderMinutes === undefined) {
        continue;
      }
      const leadDays = Math.floor(ev.reminderMinutes / 1440);
      const info = computeAnniversaryInfo(ev, clock.todayKey);
      if (info.daysUntil <= leadDays) count += 1;
    }
    return count;
  }, [events, clock.ready, clock.todayKey]);

  const activeAlarmsCount = useMemo(
    () => alarms.filter((a) => a.enabled).length,
    [alarms],
  );

  const getBadgeCount = (href: string): number => {
    if (href === "/tareas") return pendingTasksCount;
    if (href === "/pagos") return urgentBillsCount;
    if (href === "/aniversarios") return soonAnniversariesCount;
    if (href === "/alarmas") return activeAlarmsCount;
    return 0;
  };

  const isRouteActive = (href: string) =>
    href === "/"
      ? pathname === "/" || pathname.startsWith("/calendario")
      : pathname.startsWith(href);

  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/privacidad") ||
    pathname.startsWith("/terminos")
  ) {
    return <>{children}</>;
  }

  const settingsActive = pathname.startsWith("/configuracion");

  return (
    <div className="bg-background text-foreground flex min-h-screen w-full">
      {/* Sidebar Rail escalable estilo Dragon Touch (solo escritorio >= md) */}
      <aside
        aria-label="Navegación principal"
        className="border-border bg-surface sticky top-0 hidden h-screen w-24 shrink-0 flex-col items-center border-r px-2 py-4 md:flex"
      >
        <Link
          href="/"
          title="Mi Calendario"
          className="bg-primary text-primary-foreground [[data-mode=dark]_&]:bg-primary-soft [[data-mode=dark]_&]:text-foreground [[data-mode=dark]_&]:border-primary/20 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm transition-transform hover:scale-105 [[data-mode=dark]_&]:border"
        >
          <Sparkles className="h-5 w-5" />
        </Link>

        <nav
          aria-label="Módulos"
          className="mt-4 flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto py-1"
        >
          {visibleModules.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            const count = getBadgeCount(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex w-full shrink-0 flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-[11px] transition-all",
                  active
                    ? "border-l-primary bg-card text-primary [[data-mode=dark]_&]:text-foreground border-l-[3px] font-extrabold shadow-2xs"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground font-semibold",
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="max-w-full truncate px-1 leading-tight">
                  {item.label}
                </span>
                {count > 0 && item.href !== "/" && (
                  <span
                    className={cn(
                      "absolute top-1.5 right-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums",
                      item.href === "/pagos"
                        ? "bg-warning text-primary-foreground"
                        : "bg-primary text-primary-foreground",
                    )}
                  >
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-border/60 mt-2 flex w-full shrink-0 flex-col items-center gap-2 border-t pt-2.5">
          <Link
            href="/configuracion"
            aria-current={settingsActive ? "page" : undefined}
            className={cn(
              "group relative flex w-full flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] transition-all",
              settingsActive
                ? "border-l-primary bg-card text-primary [[data-mode=dark]_&]:text-foreground border-l-[3px] font-extrabold shadow-2xs"
                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground font-semibold",
            )}
          >
            <Settings className="h-5 w-5 shrink-0" />
            <span className="leading-none">Ajustes</span>
          </Link>

          <UserAccountMenu />

          <button
            type="button"
            onClick={toggleMode}
            aria-label="Cambiar modo claro u oscuro"
            title={
              config.mode === "dark"
                ? "Cambiar a modo claro"
                : "Cambiar a modo oscuro"
            }
            className="border-border bg-card text-foreground hover:bg-card-hover flex h-10 w-14 cursor-pointer flex-col items-center justify-center rounded-2xl border transition-colors"
          >
            {config.mode === "dark" ? (
              <Sun className="text-warning h-4 w-4" />
            ) : (
              <Moon className="text-primary h-4 w-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Área principal */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col md:pb-0",
          isMobileRootTab
            ? "pb-[calc(5rem+env(safe-area-inset-bottom))]"
            : "pb-[calc(1rem+env(safe-area-inset-bottom))]",
        )}
      >
        {/* Cabecera móvil compacta con botón Volver (<) para sub-módulos */}
        {mobileSubpage && (
          <header className="border-border bg-card/95 sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-3 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5 backdrop-blur-md md:hidden">
            <div className="flex min-w-0 items-center gap-1.5">
              <Link
                href={mobileSubpage.backHref}
                aria-label="Volver"
                className="text-foreground hover:bg-muted flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </Link>
              <span className="text-foreground truncate text-base font-extrabold tracking-tight">
                {mobileSubpage.title}
              </span>
            </div>
            <NotificationPopover />
          </header>
        )}

        {!hideTopHeader && (
          <header className="border-border bg-card/90 sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-2.5 backdrop-blur-md sm:px-6">
            <div className="flex items-baseline gap-2.5">
              <span className="text-foreground text-base font-extrabold tracking-tight sm:text-lg">
                {clock.ready ? formatShortDate(clock.todayKey) : "Hoy"}
              </span>
              <span className="text-primary font-mono text-base font-extrabold tabular-nums sm:text-lg">
                {clock.ready ? `${clock.timeShort} ${clock.period}` : "--:--"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => openQuickAdd("event")}
              >
                <Plus className="h-4 w-4" />
                Nuevo
              </Button>
              <NotificationPopover />
            </div>
          </header>
        )}

        <main
          className={cn(
            "mx-auto flex w-full flex-1 flex-col",
            isCalendarRoot ? "max-w-none" : "max-w-[1600px] px-4 py-5 sm:px-6",
          )}
        >
          {children}
        </main>
      </div>

      {/* Barra inferior móvil fija de 4 íconos: Inicio, Alarmas, Avisos, Me (solo en pantallas raíz) */}
      {isMobileRootTab && (
        <nav
          aria-label="Navegación móvil"
          className="border-border bg-surface/95 fixed right-0 bottom-0 left-0 z-30 grid grid-cols-4 border-t px-1.5 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
        >
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-semibold transition-colors",
              pathname === "/"
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground",
            )}
          >
            <Home className="h-5 w-5" />
            <span>Inicio</span>
          </Link>

          <Link
            href="/alarmas"
            aria-current={pathname.startsWith("/alarmas") ? "page" : undefined}
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-semibold transition-colors",
              pathname.startsWith("/alarmas")
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground",
            )}
          >
            <AlarmClock className="h-5 w-5" />
            <span>Alarmas</span>
            {activeAlarmsCount > 0 && (
              <span className="bg-primary text-primary-foreground absolute top-1.5 right-4 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums">
                {activeAlarmsCount}
              </span>
            )}
          </Link>

          <Link
            href="/notificaciones"
            aria-current={
              pathname.startsWith("/notificaciones") ? "page" : undefined
            }
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-semibold transition-colors",
              pathname.startsWith("/notificaciones")
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground",
            )}
          >
            <Bell className="h-5 w-5" />
            <span>Avisos</span>
            {unreadNotificationsCount > 0 && (
              <span className="bg-primary text-primary-foreground absolute top-1.5 right-4 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums">
                {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
              </span>
            )}
          </Link>

          <Link
            href="/me"
            aria-current={pathname.startsWith("/me") ? "page" : undefined}
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-semibold transition-colors",
              pathname.startsWith("/me")
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground",
            )}
          >
            <User className="h-5 w-5" />
            <span>Me</span>
          </Link>
        </nav>
      )}

      <QuickAddModal />
      <RingingAlarmBanner />
      <ActiveReminderToast />
    </div>
  );
}
