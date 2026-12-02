"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  GripVertical,
  LayoutGrid,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { NotificationPopover } from "@/components/shared/layout/NotificationPopover";
import { useCalendarData } from "@/components/shared/providers/CalendarDataProvider";
import { Button } from "@/components/shared/ui/Button";
import { Modal } from "@/components/shared/ui/Modal";
import { ProfileIcon } from "@/components/shared/ui/ProfileIcon";
import { useClock } from "@/hooks/useClock";
import { cn } from "@/lib/cn";
import {
  addMonths,
  clampDayOfMonth,
  daysInMonth,
  formatCurrency,
  formatMonthYear,
  pad2,
  parseDateKey,
  toMonthKey,
} from "@/lib/dates";
import { getBillOccurrenceKey, getBillStatus } from "@/lib/recurrence";
import { readStorage, writeStorage } from "@/lib/storage";
import { getProfileSlotClasses } from "@/lib/themes";
import type {
  BillFrequency,
  BillKind,
  BillStatus,
  RecurringBill,
} from "@/types/bills";
import {
  BillCard,
  BillMobileBankRow,
  BillStatementRow,
  DEFAULT_STATEMENT_COLUMNS,
  type StatementColumnKey,
} from "./BillCard";
import { BillFormModal } from "./BillFormModal";

type BillViewMode = "statement" | "cards";
type StatementKindFilter = "all" | "income" | "expense";
type StatementStatusFilter = "all" | "pending" | "overdue" | "paid";
type StatementSortField = "dueDate" | "amount" | "name";

const STATEMENT_PAGE_SIZE = 8;
const STATEMENT_COLS_STORAGE_KEY = "calendario_statement_cols_v2";

const FREQ_LOWER_LABELS: Record<BillFrequency, string> = {
  monthly: "mensual",
  biweekly: "quincenal",
  weekly: "semanal",
  quarterly: "trimestral",
  yearly: "anual",
  once: "única",
};

function getPrevMonthEndKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m <= 0) {
    m = 12;
    y -= 1;
  }
  const lastDay = daysInMonth(y, m - 1);
  return `${y}-${pad2(m)}-${pad2(lastDay)}`;
}

function normalizeStatementColumns(raw: unknown): StatementColumnKey[] {
  if (!Array.isArray(raw)) return DEFAULT_STATEMENT_COLUMNS;
  const valid = raw.filter((item): item is StatementColumnKey =>
    DEFAULT_STATEMENT_COLUMNS.includes(item as StatementColumnKey),
  );
  const unique = Array.from(new Set(valid));
  for (const col of DEFAULT_STATEMENT_COLUMNS) {
    if (!unique.includes(col)) unique.push(col);
  }
  return unique;
}

function doesBillApplyToMonth(
  bill: RecurringBill,
  year: number,
  monthIndex0: number,
): boolean {
  const targetMonthKey = `${year}-${String(monthIndex0 + 1).padStart(2, "0")}`;
  if (bill.excludedMonths?.includes(targetMonthKey)) {
    return false;
  }
  if (bill.endDate && targetMonthKey > bill.endDate.slice(0, 7)) {
    return false;
  }
  if (!bill.startDate) return true;
  const start = parseDateKey(bill.startDate);
  const startYear = start.getFullYear();
  const startMonth = start.getMonth();
  const delta = year * 12 + monthIndex0 - (startYear * 12 + startMonth);

  if (delta < 0) return false;

  if (bill.frequency === "once") {
    return delta === 0;
  }
  if (bill.frequency === "yearly") {
    return delta % 12 === 0;
  }
  if (bill.frequency === "quarterly") {
    return delta % 3 === 0;
  }
  return true;
}

export function BillsDashboard() {
  const clock = useClock();
  const { profiles, bills, toggleBillPaid, updateBill, deleteBill } =
    useCalendarData();

  const primaryProfile = useMemo(
    () => profiles.find((p) => p.isPrimary) ?? profiles[0],
    [profiles],
  );

  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const activeProfileId = useMemo(() => {
    if (selectedProfileId === "all") return "all";
    if (
      selectedProfileId &&
      profiles.some((p) => p.id === selectedProfileId)
    ) {
      return selectedProfileId;
    }
    return primaryProfile?.id ?? "all";
  }, [selectedProfileId, profiles, primaryProfile]);

  const activeProfile = useMemo(
    () =>
      activeProfileId === "all"
        ? undefined
        : profiles.find((p) => p.id === activeProfileId),
    [profiles, activeProfileId],
  );
  const activeProfileSlot = activeProfile
    ? getProfileSlotClasses(activeProfile.colorSlot)
    : null;
  const activeCurrency =
    activeProfile?.currency ?? primaryProfile?.currency ?? "PEN";

  const [monthOffset, setMonthOffset] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<BillViewMode>("statement");
  const [kindFilter, setKindFilter] = useState<StatementKindFilter>("all");
  const [statusFilter, setStatusFilter] =
    useState<StatementStatusFilter>("all");
  const [sortField, setSortField] = useState<StatementSortField>("dueDate");
  const [sortAsc, setSortAsc] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [columnOrder, setColumnOrder] = useState<StatementColumnKey[]>(
    DEFAULT_STATEMENT_COLUMNS,
  );
  const [draggedCol, setDraggedCol] = useState<StatementColumnKey | null>(null);
  const [dragOverCol, setDragOverCol] = useState<StatementColumnKey | null>(
    null,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [deletingBill, setDeletingBill] = useState<RecurringBill | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const saved = readStorage<StatementColumnKey[] | null>(
        STATEMENT_COLS_STORAGE_KEY,
        null,
      );
      if (saved) {
        setColumnOrder(normalizeStatementColumns(saved));
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const handleColumnDrop = (targetCol: StatementColumnKey) => {
    if (!draggedCol || draggedCol === targetCol) {
      setDraggedCol(null);
      setDragOverCol(null);
      return;
    }
    setColumnOrder((prev) => {
      const fromIdx = prev.indexOf(draggedCol);
      const toIdx = prev.indexOf(targetCol);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      next.splice(fromIdx, 1);
      next.splice(toIdx, 0, draggedCol);
      writeStorage(STATEMENT_COLS_STORAGE_KEY, next);
      return next;
    });
    setDraggedCol(null);
    setDragOverCol(null);
  };
  const [modalDefaultKind, setModalDefaultKind] = useState<BillKind>("expense");
  const [editingBill, setEditingBill] = useState<RecurringBill | null>(null);

  const viewDate = useMemo(
    () => addMonths(clock.now, monthOffset),
    [clock.now, monthOffset],
  );
  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();
  const viewMonthKey = toMonthKey(viewDate);

  const openNewModal = (kind: BillKind) => {
    setEditingBill(null);
    setModalDefaultKind(kind);
    setModalOpen(true);
  };

  const handleEditBill = (bill: RecurringBill) => {
    setEditingBill(bill);
    setModalDefaultKind(bill.kind ?? "expense");
    setModalOpen(true);
  };

  const handleRequestDeleteBill = (bill: RecurringBill) => {
    if (bill.frequency === "once") {
      deleteBill(bill.id);
      return;
    }
    setDeletingBill(bill);
  };

  const handleDeleteOnlyThisMonth = () => {
    if (!deletingBill) return;
    const prevExcluded = deletingBill.excludedMonths ?? [];
    if (!prevExcluded.includes(viewMonthKey)) {
      updateBill(deletingBill.id, {
        excludedMonths: [...prevExcluded, viewMonthKey],
      });
    }
    setDeletingBill(null);
  };

  const handleDeleteFromThisMonthForward = () => {
    if (!deletingBill) return;
    if (viewMonthKey <= deletingBill.startDate.slice(0, 7)) {
      deleteBill(deletingBill.id);
    } else {
      updateBill(deletingBill.id, {
        endDate: getPrevMonthEndKey(viewMonthKey),
      });
    }
    setDeletingBill(null);
  };

  const handleDeleteAllMonths = () => {
    if (!deletingBill) return;
    deleteBill(deletingBill.id);
    setDeletingBill(null);
  };

  const profileFilteredBills = useMemo(() => {
    if (activeProfileId === "all") return bills;
    return bills.filter((bill) => {
      const ownerId = bill.profileId ?? primaryProfile?.id;
      return ownerId === activeProfileId;
    });
  }, [bills, activeProfileId, primaryProfile]);

  const enrichedBills = useMemo(() => {
    return profileFilteredBills
      .filter((bill) => doesBillApplyToMonth(bill, viewYear, viewMonth))
      .map((bill) => {
        const dueDate =
          bill.frequency === "once"
            ? bill.startDate
            : clampDayOfMonth(viewYear, viewMonth, bill.dueDay);
        const occKey = getBillOccurrenceKey(bill, dueDate);
        const isPaid = bill.paidOccurrences.includes(occKey);
        const status: BillStatus = getBillStatus(
          isPaid,
          dueDate,
          clock.todayKey,
          bill.reminderDaysBefore,
        );
        const effectiveAmount =
          bill.amountOverrides?.[viewMonthKey] ?? bill.amount;
        return {
          bill:
            effectiveAmount !== bill.amount
              ? { ...bill, amount: effectiveAmount }
              : bill,
          originalBill: bill,
          isIncome: bill.kind === "income",
          dueDate,
          occKey,
          status,
        };
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [profileFilteredBills, viewYear, viewMonth, viewMonthKey, clock.todayKey]);

  const searchedBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enrichedBills;
    return enrichedBills.filter(
      (entry) =>
        entry.bill.name.toLowerCase().includes(q) ||
        (entry.bill.provider?.toLowerCase().includes(q) ?? false) ||
        (entry.bill.notes?.toLowerCase().includes(q) ?? false),
    );
  }, [enrichedBills, searchQuery]);

  /** Contadores para las píldoras de filtro sobre los resultados buscados */
  const filterCounts = useMemo(() => {
    let incomes = 0;
    let expenses = 0;
    let pending = 0;
    let overdue = 0;
    let paid = 0;

    for (const entry of searchedBills) {
      if (entry.isIncome) {
        incomes += 1;
        paid += 1;
      } else {
        expenses += 1;
        if (entry.status === "paid") {
          paid += 1;
        } else {
          pending += 1;
          if (entry.status === "overdue") {
            overdue += 1;
          }
        }
      }
    }

    return {
      all: searchedBills.length,
      incomes,
      expenses,
      pending,
      overdue,
      paid,
    };
  }, [searchedBills]);

  /** Lista filtrada y ordenada para la tabla de Estado Financiero */
  const filteredStatementBills = useMemo(() => {
    const filtered = searchedBills.filter((entry) => {
      if (kindFilter === "income" && !entry.isIncome) return false;
      if (kindFilter === "expense" && entry.isIncome) return false;

      if (statusFilter === "pending") {
        return !entry.isIncome && entry.status !== "paid";
      }
      if (statusFilter === "overdue") {
        return !entry.isIncome && entry.status === "overdue";
      }
      if (statusFilter === "paid") {
        return entry.isIncome || entry.status === "paid";
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === "dueDate") {
        // Ingresos primero si tienen misma fecha, o por fecha de vencimiento
        cmp = a.dueDate.localeCompare(b.dueDate);
        if (cmp === 0 && a.isIncome !== b.isIncome) {
          cmp = a.isIncome ? -1 : 1;
        }
      } else if (sortField === "amount") {
        cmp = a.bill.amount - b.bill.amount;
      } else {
        cmp = a.bill.name.localeCompare(b.bill.name, "es");
      }
      return sortAsc ? cmp : -cmp;
    });

    return sorted;
  }, [searchedBills, kindFilter, statusFilter, sortField, sortAsc]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStatementBills.length / STATEMENT_PAGE_SIZE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStatementBills = useMemo(() => {
    const start = (safePage - 1) * STATEMENT_PAGE_SIZE;
    return filteredStatementBills.slice(start, start + STATEMENT_PAGE_SIZE);
  }, [filteredStatementBills, safePage]);

  const toggleStatusFilter = (target: Exclude<StatementStatusFilter, "all">) => {
    setStatusFilter((prev) => (prev === target ? "all" : target));
    setCurrentPage(1);
  };

  const totals = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let paidExpense = 0;
    let pendingExpense = 0;
    let expenseCount = 0;
    let paidCount = 0;

    for (const item of enrichedBills) {
      if (item.isIncome) {
        totalIncome += item.bill.amount;
      } else {
        expenseCount += 1;
        totalExpense += item.bill.amount;
        if (item.status === "paid") {
          paidExpense += item.bill.amount;
          paidCount += 1;
        } else {
          pendingExpense += item.bill.amount;
        }
      }
    }

    const paidPct =
      totalExpense > 0 ? Math.round((paidExpense / totalExpense) * 100) : 0;
    const balance = totalIncome - totalExpense;

    return {
      totalIncome,
      totalExpense,
      paidExpense,
      pendingExpense,
      expenseCount,
      paidCount,
      paidPct,
      balance,
    };
  }, [enrichedBills]);

  const renderProfileSelector = (compact: boolean) => {
    if (profiles.length === 0) return null;
    return (
      <div className="relative inline-flex shrink-0 items-center">
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute left-1.5 flex items-center justify-center overflow-hidden rounded-full",
            compact ? "h-5 w-5" : "h-6 w-6",
            activeProfileSlot
              ? activeProfileSlot.iconBg
              : "bg-primary-soft text-primary",
          )}
        >
          {activeProfile?.customImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeProfile.customImage}
              alt={activeProfile.name}
              className="h-full w-full object-cover"
            />
          ) : activeProfile ? (
            <ProfileIcon
              name={activeProfile.icon}
              className={compact ? "h-3 w-3" : "h-3.5 w-3.5"}
            />
          ) : (
            <Users className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
          )}
        </span>

        <select
          aria-label="Filtrar finanzas por perfil"
          value={activeProfileId}
          onChange={(e) => {
            setSelectedProfileId(e.target.value);
            setCurrentPage(1);
          }}
          className={cn(
            "cursor-pointer appearance-none rounded-full border font-extrabold shadow-2xs transition-colors focus:ring-2 focus:outline-none",
            compact
              ? "h-8 max-w-[125px] truncate pr-6 pl-7 text-xs"
              : "h-9 pr-8 pl-9 text-xs sm:text-sm",
            activeProfileSlot
              ? activeProfileSlot.activeChip
              : "border-border bg-card text-foreground hover:bg-muted focus:border-primary focus:ring-primary/25",
          )}
        >
          {profiles.map((p) => (
            <option
              key={p.id}
              value={p.id}
              className="bg-card text-foreground"
            >
              {p.name}
            </option>
          ))}
          {profiles.length > 1 && (
            <option value="all" className="bg-card text-foreground">
              Todos los perfiles
            </option>
          )}
        </select>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute opacity-75",
            compact ? "right-2 h-3 w-3" : "right-2.5 h-3.5 w-3.5",
          )}
        />
      </div>
    );
  };

  const renderMonthSelector = (compact: boolean) => (
    <div
      className={cn(
        "border-border bg-card flex items-center gap-1 rounded-2xl border p-1 shadow-2xs",
        compact ? "min-w-0 flex-1 justify-between px-1.5" : "w-fit",
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setMonthOffset((m) => m - 1)}
        aria-label="Mes anterior"
        className={compact ? "h-8 w-8 shrink-0" : "h-7 w-7"}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <button
        type="button"
        onClick={() => setMonthOffset(0)}
        title={monthOffset !== 0 ? "Volver al mes actual" : undefined}
        className={cn(
          "text-center font-extrabold whitespace-nowrap tabular-nums transition-colors",
          compact ? "min-w-0 flex-1 truncate px-2 text-sm" : "min-w-32 text-xs sm:text-sm",
          monthOffset !== 0
            ? "text-primary cursor-pointer hover:underline"
            : "text-foreground cursor-default",
        )}
      >
        {formatMonthYear(viewDate)}
      </button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setMonthOffset((m) => m + 1)}
        aria-label="Mes siguiente"
        className={compact ? "h-8 w-8 shrink-0" : "h-7 w-7"}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Cabecera móvil compacta (< md): Volver + Pagos y Finanzas + Perfil + Campana */}
      <header className="border-border bg-card/95 sticky top-0 z-30 -mx-4 -mt-5 flex items-center justify-between gap-2 border-b px-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5 backdrop-blur-md sm:-mx-6 md:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Link
            href="/"
            aria-label="Volver"
            className="text-foreground hover:bg-muted flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-foreground truncate text-sm font-extrabold tracking-tight">
            Pagos y Finanzas
          </h1>
          {renderProfileSelector(true)}
        </div>
        <NotificationPopover />
      </header>

      {/* Fila móvil de selección de mes y botón Nuevo Pago (< md) */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        {renderMonthSelector(true)}
        <Button
          variant="primary"
          size="sm"
          onClick={() => openNewModal("expense")}
          className="shrink-0 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Nuevo Pago
        </Button>
      </div>

      {/* Encabezado principal escritorio (>= md): Título + Perfil | Mes centrado | Acciones */}
      <div className="hidden md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-3">
        <div className="flex flex-wrap items-center gap-2.5 justify-self-start sm:gap-3">
          <h1 className="text-foreground text-xl font-extrabold tracking-tight whitespace-nowrap sm:text-2xl">
            Pagos y Finanzas de:
          </h1>
          {renderProfileSelector(false)}
        </div>

        <div className="justify-self-center">{renderMonthSelector(false)}</div>

        <div className="flex flex-wrap items-center gap-2 justify-self-end">
          <Button
            variant="primary"
            size="md"
            onClick={() => openNewModal("expense")}
          >
            <Plus className="h-4 w-4" />
            Agregar pago
          </Button>
          <NotificationPopover />
        </div>
      </div>

      {/* 3 Tarjetas KPI: Ingresos, Egresos y Saldo Disponible */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {/* Tarjeta 1: Ingresos */}
        <section
          aria-label="Ingresos del mes"
          className="border-border bg-card hover:border-primary/30 flex min-w-0 flex-col justify-between gap-1 rounded-2xl border px-2.5 py-2.5 shadow-2xs transition-colors sm:gap-1.5 sm:px-4 sm:py-3"
        >
          <h2 className="text-muted-foreground truncate text-[13px] font-semibold sm:text-sm">
            Ingresos
          </h2>

          <p
            title={formatCurrency(totals.totalIncome, activeCurrency)}
            className="text-success truncate text-base leading-tight font-extrabold tracking-tight tabular-nums sm:text-2xl"
          >
            {formatCurrency(totals.totalIncome, activeCurrency)}
          </p>
        </section>

        {/* Tarjeta 2: Egresos */}
        <section
          aria-label="Egresos del mes"
          className="border-border bg-card hover:border-primary/30 flex min-w-0 flex-col justify-between gap-1 rounded-2xl border px-2.5 py-2.5 shadow-2xs transition-colors sm:gap-1.5 sm:px-4 sm:py-3"
        >
          <h2 className="text-muted-foreground truncate text-[13px] font-semibold sm:text-sm">
            Egresos
          </h2>

          <p
            title={formatCurrency(totals.totalExpense, activeCurrency)}
            className="text-primary truncate text-base leading-tight font-extrabold tracking-tight tabular-nums sm:text-2xl"
          >
            {formatCurrency(totals.totalExpense, activeCurrency)}
          </p>
        </section>

        {/* Tarjeta 3: Saldo Disponible */}
        <section
          aria-label="Saldo Disponible"
          className="border-border bg-card hover:border-primary/30 flex min-w-0 flex-col justify-between gap-1 rounded-2xl border px-2.5 py-2.5 shadow-2xs transition-colors sm:gap-1.5 sm:px-4 sm:py-3"
        >
          <h2 className="text-muted-foreground truncate text-[13px] font-semibold sm:text-sm">
            <span className="sm:hidden">Disponible</span>
            <span className="hidden sm:inline">Saldo Disponible</span>
          </h2>

          <p
            title={formatCurrency(totals.balance, activeCurrency)}
            className={cn(
              "truncate text-base leading-tight font-extrabold tracking-tight tabular-nums sm:text-2xl",
              totals.balance > 0
                ? "text-success"
                : totals.balance < 0
                  ? "text-danger"
                  : "text-foreground",
            )}
          >
            {formatCurrency(totals.balance, activeCurrency)}
          </p>
        </section>
      </div>

      {/* Progreso compacto de pagos del mes */}
      <section
        aria-label="Mi deuda pagada"
        className="border-border bg-card flex flex-col gap-2 rounded-2xl border px-4 py-2.5 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-secondary-soft text-secondary flex h-6 w-6 shrink-0 items-center justify-center rounded-lg">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-foreground text-sm leading-tight font-extrabold sm:text-base">
              Mi deuda pagada es:
            </h2>
            <span className="text-primary text-sm font-extrabold tabular-nums sm:text-base">
              {formatCurrency(totals.paidExpense, activeCurrency)}
            </span>
          </div>

          <span className="text-foreground text-sm font-bold tabular-nums sm:text-base">
            {formatCurrency(totals.totalExpense, activeCurrency)}
          </span>
        </div>

        <div
          className="border-border/70 bg-muted h-2.5 w-full overflow-hidden rounded-full border p-0.5"
          role="progressbar"
          aria-valuenow={totals.paidPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso de pagos sobre la deuda total"
        >
          {totals.paidPct > 0 && (
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                totals.paidPct === 100 ? "bg-success" : "bg-primary",
              )}
              style={{ width: `${totals.paidPct}%` }}
            />
          )}
        </div>
      </section>

      {/* Barra de buscador y selector de vista (solo >= sm) */}
      <div className="hidden flex-wrap items-center justify-end gap-2 sm:flex">
        <div className="flex w-full flex-wrap items-center justify-end gap-2 md:w-auto">
          <div className="relative w-full md:w-auto">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Buscar ingreso o gasto..."
              aria-label="Buscar ingreso o gasto"
              className="border-border bg-card text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/25 h-9 w-full rounded-full border pr-8 pl-8 text-xs font-medium shadow-2xs transition-all focus:ring-2 focus:outline-none md:w-56"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
                aria-label="Limpiar búsqueda"
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Cambiar vista de movimientos"
            className="border-border bg-card hidden items-center gap-1 rounded-full border p-1 shadow-2xs md:inline-flex"
          >
            <button
              type="button"
              onClick={() => setViewMode("statement")}
              aria-pressed={viewMode === "statement"}
              className={cn(
                "inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all",
                viewMode === "statement"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Estado de cuenta</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-pressed={viewMode === "cards"}
              className={cn(
                "inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all",
                viewMode === "cards"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Tarjetas</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === "statement" ? (
        <section
          aria-label="Tabla de Estado Financiero"
          className="border-border bg-card flex flex-col overflow-hidden rounded-3xl border shadow-xs"
        >
          {/* Barra superior de filtros por Tipo, Estado y Ordenamiento */}
          <div className="border-border flex flex-col gap-2.5 border-b px-3.5 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-5">
            {/* Móvil: Tipo + Orden + Buscar en una sola fila */}
            <div className="grid w-full grid-cols-[minmax(0,0.9fr)_minmax(0,1.05fr)_minmax(0,1.05fr)] items-center gap-1.5 sm:hidden">
              <div className="relative min-w-0">
                <select
                  aria-label="Filtrar por tipo de movimiento"
                  value={kindFilter}
                  onChange={(e) => {
                    setKindFilter(e.target.value as StatementKindFilter);
                    setCurrentPage(1);
                  }}
                  className="border-border bg-card text-foreground focus:border-primary focus:ring-primary/25 h-8 w-full cursor-pointer appearance-none truncate rounded-full border pr-6 pl-2.5 text-[11px] font-bold tabular-nums transition-colors focus:ring-2 focus:outline-none"
                >
                  <option value="all">Todos ({filterCounts.all})</option>
                  <option value="income">
                    Ingresos ({filterCounts.incomes})
                  </option>
                  <option value="expense">
                    Egresos ({filterCounts.expenses})
                  </option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="text-muted-foreground pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2"
                />
              </div>

              <div className="relative min-w-0">
                <select
                  aria-label="Ordenar movimientos por"
                  value={sortField}
                  onChange={(e) => {
                    const nextField = e.target.value as StatementSortField;
                    setSortField(nextField);
                    setSortAsc(nextField !== "amount");
                    setCurrentPage(1);
                  }}
                  className="border-border bg-card text-foreground focus:border-primary focus:ring-primary/25 h-8 w-full cursor-pointer appearance-none truncate rounded-full border pr-6 pl-2.5 text-[11px] font-semibold transition-colors focus:ring-2 focus:outline-none"
                >
                  <option value="dueDate">Vencimiento</option>
                  <option value="amount">Monto</option>
                  <option value="name">Descripción</option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="text-muted-foreground pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2"
                />
              </div>

              <div className="relative min-w-0">
                <Search
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-3 w-3 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Buscar..."
                  aria-label="Buscar ingreso o gasto"
                  className="border-border bg-card text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/25 h-8 w-full rounded-full border pr-6 pl-7 text-[11px] font-medium transition-all focus:ring-2 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentPage(1);
                    }}
                    aria-label="Limpiar búsqueda"
                    className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Escritorio: Grupo izquierdo píldoras Todos / Ingresos / Egresos */}
            <div
              role="group"
              aria-label="Filtrar por tipo de movimiento"
              className="hidden flex-wrap items-center gap-2 sm:flex"
            >
              <button
                type="button"
                onClick={() => {
                  setKindFilter("all");
                  setCurrentPage(1);
                }}
                aria-pressed={kindFilter === "all"}
                className={cn(
                  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums transition-all",
                  kindFilter === "all"
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "border-border bg-card text-foreground hover:bg-muted border",
                )}
              >
                <span>Todos ({filterCounts.all})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setKindFilter("income");
                  setCurrentPage(1);
                }}
                aria-pressed={kindFilter === "income"}
                className={cn(
                  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums transition-all",
                  kindFilter === "income"
                    ? "bg-success text-primary-foreground shadow-2xs"
                    : "border-border bg-card text-foreground hover:bg-muted border",
                )}
              >
                <ArrowDownLeft
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    kindFilter === "income"
                      ? "text-primary-foreground"
                      : "text-success",
                  )}
                />
                <span>Ingresos ({filterCounts.incomes})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setKindFilter("expense");
                  setCurrentPage(1);
                }}
                aria-pressed={kindFilter === "expense"}
                className={cn(
                  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums transition-all",
                  kindFilter === "expense"
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "border-border bg-card text-foreground hover:bg-muted border",
                )}
              >
                <ArrowUpRight
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    kindFilter === "expense"
                      ? "text-primary-foreground"
                      : "text-primary",
                  )}
                />
                <span>Egresos ({filterCounts.expenses})</span>
              </button>
            </div>

            {/* Grupo derecho: Estados (Pendientes / Vencidos / Pagados) + Ordenar por (escritorio) */}
            <div className="hidden flex-wrap items-center gap-2.5 sm:flex">
              <span
                aria-hidden="true"
                className="bg-border mr-1 hidden h-6 w-px xl:block"
              />

              <div
                role="group"
                aria-label="Filtrar por estado"
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => toggleStatusFilter("pending")}
                  aria-pressed={statusFilter === "pending"}
                  className={cn(
                    "inline-flex cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums transition-all sm:px-3",
                    statusFilter === "pending"
                      ? "bg-warning-soft text-warning ring-warning/50 ring-2"
                      : "border-border bg-card text-foreground hover:bg-muted border",
                  )}
                >
                  Pendientes ({filterCounts.pending})
                </button>

                <button
                  type="button"
                  onClick={() => toggleStatusFilter("overdue")}
                  aria-pressed={statusFilter === "overdue"}
                  className={cn(
                    "bg-danger-soft text-danger inline-flex cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums transition-all hover:opacity-90 sm:px-3",
                    statusFilter === "overdue" && "ring-danger/50 ring-2",
                  )}
                >
                  Vencidos ({filterCounts.overdue})
                </button>

                <button
                  type="button"
                  onClick={() => toggleStatusFilter("paid")}
                  aria-pressed={statusFilter === "paid"}
                  className={cn(
                    "bg-success-soft text-success inline-flex cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-xs font-bold whitespace-nowrap tabular-nums transition-all hover:opacity-90 sm:px-3",
                    statusFilter === "paid" && "ring-success/50 ring-2",
                  )}
                >
                  Pagados ({filterCounts.paid})
                </button>
              </div>

              <div className="relative hidden sm:block">
                <select
                  aria-label="Ordenar movimientos por"
                  value={sortField}
                  onChange={(e) => {
                    const nextField = e.target.value as StatementSortField;
                    setSortField(nextField);
                    setSortAsc(nextField !== "amount");
                    setCurrentPage(1);
                  }}
                  className="border-border bg-card text-foreground hover:bg-muted focus:border-primary focus:ring-primary/25 cursor-pointer appearance-none rounded-full border py-1.5 pr-8 pl-3.5 text-xs font-semibold transition-colors focus:ring-2 focus:outline-none"
                >
                  <option value="dueDate">Ordenar por: Vencimiento</option>
                  <option value="amount">Ordenar por: Monto</option>
                  <option value="name">Ordenar por: Descripción</option>
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2"
                />
              </div>
            </div>
          </div>

          {/* Tabla unificada de movimientos */}
          {filteredStatementBills.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <CreditCard className="text-muted-foreground/50 mx-auto h-9 w-9" />
              <p className="text-muted-foreground mt-2 text-sm font-semibold">
                No hay registros que coincidan con los filtros seleccionados
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {(kindFilter !== "all" ||
                  statusFilter !== "all" ||
                  searchQuery.trim() !== "") && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setKindFilter("all");
                        setStatusFilter("all");
                        setSearchQuery("");
                        setCurrentPage(1);
                      }}
                    >
                      Limpiar filtros
                    </Button>
                  )}
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() => openNewModal("expense")}
                >
                  <Plus className="h-4 w-4" />
                  Nuevo pago
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Móvil (< md): Lista limpia estilo app bancaria sin scroll horizontal */}
              <div className="divide-border divide-y md:hidden">
                {paginatedStatementBills.map(
                  ({ bill, originalBill, dueDate, occKey, status }) => (
                    <BillMobileBankRow
                      key={bill.id}
                      bill={bill}
                      dueDate={dueDate}
                      status={status}
                      onTogglePaid={() => toggleBillPaid(bill.id, occKey)}
                      onEdit={() => handleEditBill(originalBill)}
                      onDelete={() => handleRequestDeleteBill(originalBill)}
                    />
                  ),
                )}
              </div>

              {/* Escritorio (>= md): Tabla completa con columnas arrastrables */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead>
                    <tr className="border-border bg-surface/80 text-muted-foreground border-b text-xs font-bold">
                      {columnOrder.map((colKey) => {
                        const isDragging = draggedCol === colKey;
                        const isOver =
                          dragOverCol === colKey && draggedCol !== colKey;

                        const labelMap: Record<StatementColumnKey, string> = {
                          kind: "Tipo",
                          description: "Descripción",
                          dueDate: "F. Venc.",
                          frequency: "Frecuencia",
                          amount: "Monto",
                          status: "Estado",
                          quickPay: "Pago",
                        };

                        return (
                          <th
                            key={colKey}
                            scope="col"
                            draggable
                            title="Mantén presionado y arrastra para mover esta columna"
                            onDragStart={(e) => {
                              setDraggedCol(colKey);
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData("text/plain", colKey);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = "move";
                              if (dragOverCol !== colKey) {
                                setDragOverCol(colKey);
                              }
                            }}
                            onDragLeave={() => {
                              if (dragOverCol === colKey) {
                                setDragOverCol(null);
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleColumnDrop(colKey);
                            }}
                            onDragEnd={() => {
                              setDraggedCol(null);
                              setDragOverCol(null);
                            }}
                            className={cn(
                              "group cursor-grab py-2.5 whitespace-nowrap transition-all select-none active:cursor-grabbing",
                              colKey === "kind"
                                ? "px-4"
                                : colKey === "quickPay" ||
                                  colKey === "dueDate" ||
                                  colKey === "frequency" ||
                                  colKey === "status"
                                  ? "px-3 text-center"
                                  : colKey === "amount"
                                    ? "px-3 text-right"
                                    : "px-3",
                              isDragging && "opacity-40",
                              isOver &&
                              "bg-primary-soft/75 text-primary ring-primary/50 ring-2 ring-inset",
                            )}
                          >
                            <div
                              className={cn(
                                "inline-flex items-center gap-1",
                                colKey === "amount" && "justify-end",
                                (colKey === "quickPay" ||
                                  colKey === "dueDate" ||
                                  colKey === "frequency" ||
                                  colKey === "status") &&
                                "justify-center",
                              )}
                            >
                              <GripVertical
                                aria-hidden="true"
                                className="text-muted-foreground/40 group-hover:text-muted-foreground h-3.5 w-3.5 shrink-0 transition-colors"
                              />
                              {colKey === "dueDate" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (sortField === "dueDate") {
                                      setSortAsc((prev) => !prev);
                                    } else {
                                      setSortField("dueDate");
                                      setSortAsc(true);
                                    }
                                    setCurrentPage(1);
                                  }}
                                  className="hover:text-foreground inline-flex cursor-pointer items-center gap-1 font-bold transition-colors"
                                >
                                  <span>
                                    Fecha /{" "}
                                    <span className="decoration-muted-foreground/60 underline underline-offset-2">
                                      Vencimiento
                                    </span>
                                  </span>
                                  <ArrowUpDown className="h-3.5 w-3.5" />
                                </button>
                              ) : colKey === "quickPay" ? (
                                <span className="text-muted-foreground/75">
                                  {labelMap[colKey]}
                                </span>
                              ) : (
                                <span>{labelMap[colKey]}</span>
                              )}
                            </div>
                          </th>
                        );
                      })}
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-right whitespace-nowrap"
                      >
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {paginatedStatementBills.map(
                      ({ bill, originalBill, dueDate, occKey, status }) => (
                        <BillStatementRow
                          key={bill.id}
                          bill={bill}
                          dueDate={dueDate}
                          status={status}
                          columns={columnOrder}
                          onTogglePaid={() => toggleBillPaid(bill.id, occKey)}
                          onEdit={() => handleEditBill(originalBill)}
                          onDelete={() => handleRequestDeleteBill(originalBill)}
                        />
                      ),
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pie de tabla: Contador de registros + Paginación */}
              <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 sm:px-5">
                <p className="text-muted-foreground text-xs font-medium tabular-nums">
                  {totalPages > 1
                    ? `Mostrando ${(safePage - 1) * STATEMENT_PAGE_SIZE + 1}–${Math.min(
                      safePage * STATEMENT_PAGE_SIZE,
                      filteredStatementBills.length,
                    )} de ${filteredStatementBills.length} registros`
                    : `Mostrando ${filteredStatementBills.length} ${filteredStatementBills.length === 1
                      ? "registro"
                      : "registros"
                    }`}
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Página anterior"
                    className="border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                    (pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
                        aria-current={pageNum === safePage ? "page" : undefined}
                        className={cn(
                          "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-xs font-extrabold tabular-nums transition-all",
                          pageNum === safePage
                            ? "bg-primary text-primary-foreground shadow-2xs"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        {pageNum}
                      </button>
                    ),
                  )}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    aria-label="Página siguiente"
                    className="border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {searchedBills.map(
            ({ bill, originalBill, dueDate, occKey, status }) => (
              <BillCard
                key={bill.id}
                bill={bill}
                dueDate={dueDate}
                status={status}
                onTogglePaid={() => toggleBillPaid(bill.id, occKey)}
                onEdit={() => handleEditBill(originalBill)}
                onDelete={() => handleRequestDeleteBill(originalBill)}
              />
            ),
          )}
        </div>
      )}

      <BillFormModal
        open={modalOpen}
        editingBill={editingBill}
        defaultKind={modalDefaultKind}
        defaultProfileId={
          activeProfileId !== "all" ? activeProfileId : primaryProfile?.id
        }
        contextMonthKey={viewMonthKey}
        onClose={() => {
          setModalOpen(false);
          setEditingBill(null);
        }}
      />

      {/* Modal de alerta para omitir/eliminar un pago o ingreso recurrente */}
      <Modal
        open={Boolean(deletingBill)}
        onClose={() => setDeletingBill(null)}
        title="¿Cómo deseas eliminar este registro?"
        maxWidthClass="max-w-md"
        footer={
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setDeletingBill(null)}
            >
              Cancelar
            </Button>
          </div>
        }
      >
        <div className="space-y-2.5">
          <div className="bg-warning-soft border-warning/35 flex items-start gap-2.5 rounded-2xl border p-3.5">
            <AlertCircle className="text-warning mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-foreground text-xs leading-relaxed font-medium">
              Este registro se repite de forma{" "}
              <strong className="font-extrabold">
                {FREQ_LOWER_LABELS[deletingBill?.frequency ?? "monthly"]}
              </strong>
              . ¿Estás seguro de cómo deseas eliminarlo u omitirlo?
            </p>
          </div>

          <button
            type="button"
            onClick={handleDeleteOnlyThisMonth}
            className="border-border bg-card hover:border-primary/40 hover:bg-card-hover flex w-full cursor-pointer items-center rounded-2xl border px-4 py-3 text-left transition-all"
          >
            <span className="text-foreground text-sm font-extrabold">
              Solo este mes ({formatMonthYear(viewDate)})
            </span>
          </button>

          <button
            type="button"
            onClick={handleDeleteFromThisMonthForward}
            className="border-border bg-card hover:border-primary/40 hover:bg-card-hover flex w-full cursor-pointer items-center rounded-2xl border px-4 py-3 text-left transition-all"
          >
            <span className="text-foreground text-sm font-extrabold">
              Desde este mes en adelante
            </span>
          </button>

          <button
            type="button"
            onClick={handleDeleteAllMonths}
            className="border-danger/35 bg-danger-soft/45 hover:bg-danger-soft flex w-full cursor-pointer items-center rounded-2xl border px-4 py-3 text-left transition-all"
          >
            <span className="text-danger text-sm font-extrabold">
              Todos los meses
            </span>
          </button>
        </div>
      </Modal>
    </div>
  );
}
