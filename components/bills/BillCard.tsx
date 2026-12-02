"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  MoreVertical,
  Repeat,
  Trash2,
  Zap,
} from "lucide-react";
import { Button } from "@/components/shared/ui/Button";
import { VisualThumb } from "@/components/shared/ui/VisualThumb";
import { cn } from "@/lib/cn";
import { formatCurrency, formatShortDate } from "@/lib/dates";
import { inferVisualIcon } from "@/lib/visualIcons";
import type { BillFrequency, BillStatus, RecurringBill } from "@/types/bills";

const FREQ_LABELS: Record<BillFrequency, string> = {
  monthly: "Mensual",
  biweekly: "Quincenal",
  weekly: "Semanal",
  quarterly: "Trimestral",
  yearly: "Anual",
  once: "Pago único",
};

const STATUS_STYLES: Record<
  BillStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  paid: {
    label: "Pagado",
    className: "bg-danger-soft text-danger border border-danger/30",
    icon: CheckCircle2,
  },
  overdue: {
    label: "Vencido",
    className:
      "bg-warning-soft text-warning border border-warning/30 animate-pulse",
    icon: AlertTriangle,
  },
  "due-soon": {
    label: "Vence pronto",
    className: "bg-warning-soft text-warning border border-warning/30",
    icon: Clock,
  },
  upcoming: {
    label: "Próximo",
    className: "bg-muted text-muted-foreground border border-border",
    icon: Calendar,
  },
};

function normalizePaymentUrl(url?: string): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

interface BillCardProps {
  bill: RecurringBill;
  dueDate: string;
  status: BillStatus;
  onTogglePaid: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function BillCard({
  bill,
  dueDate,
  status,
  onTogglePaid,
  onEdit,
  onDelete,
}: BillCardProps) {
  const isIncome = bill.kind === "income";
  const isPaid = status === "paid";
  const st = isIncome
    ? isPaid
      ? {
          label: "Recibido",
          className: "bg-success-soft text-success border border-success/30",
          icon: CheckCircle2,
        }
      : {
          label: "Ingreso",
          className:
            "bg-secondary-soft text-secondary border border-secondary/30",
          icon: ArrowDownLeft,
        }
    : STATUS_STYLES[status];
  const StatusIcon = st.icon;

  return (
    <article
      className={cn(
        "bg-card flex flex-col justify-between rounded-2xl border p-3.5 shadow-xs transition-all",
        isIncome
          ? "border-success/35 bg-success-soft/10"
          : status === "overdue"
            ? "border-warning/45"
            : isPaid
              ? "border-danger/35 bg-danger-soft/10"
              : "border-border hover:border-primary/30",
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                st.className,
              )}
            >
              <StatusIcon className="h-3 w-3" />
              {st.label}
            </span>
            {!isIncome && bill.autoPay && (
              <span className="bg-secondary-soft text-secondary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold">
                <Zap className="h-3 w-3" />
                Auto-pago
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={onEdit}
              aria-label={`Editar ${bill.name}`}
              className="h-7 w-7"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onDelete}
              aria-label={`Eliminar ${bill.name}`}
              className="hover:text-danger h-7 w-7"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border",
              isIncome
                ? "border-success/30 bg-success-soft"
                : "bg-surface border-border",
            )}
          >
            <VisualThumb
              value={
                bill.visualIcon ||
                (isIncome ? "💰" : inferVisualIcon(bill.name, "bill"))
              }
              alt={bill.name}
              sizeClass="h-8 w-8"
              textClass="text-base"
              roundedClass="rounded-xl"
            />
          </span>
          <div className="min-w-0">
            <h3 className="text-foreground truncate text-sm font-extrabold">
              {bill.name}
            </h3>
            {bill.provider && (
              <p className="text-muted-foreground truncate text-[11px] font-medium">
                {bill.provider}
              </p>
            )}
          </div>
        </div>

        <div className="bg-surface/70 mt-2.5 flex items-baseline justify-between gap-2 rounded-xl px-3 py-2">
          <div>
            <p className="text-muted-foreground text-[10px] font-semibold tracking-wide uppercase">
              {isIncome ? "Ingreso" : "Monto"}
            </p>
            <p
              className={cn(
                "text-lg font-extrabold tabular-nums",
                isIncome ? "text-success" : "text-foreground",
              )}
            >
              {isIncome ? "+" : ""}
              {formatCurrency(bill.amount, bill.currency)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-muted-foreground text-[10px] font-semibold tracking-wide uppercase">
              {isIncome ? "Fecha" : "Vencimiento"}
            </p>
            <p className="text-foreground text-xs font-bold tabular-nums">
              {formatShortDate(dueDate)}
            </p>
            <p className="text-muted-foreground inline-flex items-center gap-1 text-[10px]">
              <Repeat className="h-2.5 w-2.5" />
              {FREQ_LABELS[bill.frequency]}
            </p>
          </div>
        </div>

        {bill.notes && (
          <p className="text-muted-foreground mt-2 text-xs">{bill.notes}</p>
        )}

        {!isIncome && normalizePaymentUrl(bill.paymentUrl) && (
          <a
            href={normalizePaymentUrl(bill.paymentUrl)!}
            target="_blank"
            rel="noopener noreferrer"
            className="border-cat-1/30 bg-cat-1-soft text-cat-1 hover:bg-cat-1 hover:text-primary-foreground mt-2 inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            Abrir link de pago
          </a>
        )}
      </div>

      {!isIncome && (
        <div className="mt-3">
          <Button
            variant={isPaid ? "secondary" : "primary"}
            size="sm"
            onClick={onTogglePaid}
            className={cn(
              "w-full",
              isPaid &&
                "bg-muted text-muted-foreground border-border/70 hover:bg-muted opacity-60 shadow-none hover:opacity-85",
            )}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isPaid ? "Pagado (desmarcar)" : "Marcar como pagado"}
          </Button>
        </div>
      )}
    </article>
  );
}

/**
 * Plantilla de columnas compartida:
 * Nombre de Servicio | Monto | Vencimiento | Estado | Link | Acciones (alineadas a la derecha)
 */
export const BILL_LIST_GRID_COLS =
  "lg:grid-cols-[minmax(175px,245px)_minmax(112px,132px)_minmax(150px,178px)_minmax(118px,162px)_minmax(108px,128px)_minmax(148px,1fr)] lg:gap-4";

/** Vista compacta en línea (lista de detalles) */
export function BillRow({
  bill,
  dueDate,
  status,
  onTogglePaid,
  onEdit,
  onDelete,
}: BillCardProps) {
  const isIncome = bill.kind === "income";
  const isPaid = status === "paid";
  const st = isIncome
    ? isPaid
      ? {
          label: "Recibido",
          className: "bg-success-soft text-success border border-success/30",
          icon: CheckCircle2,
        }
      : {
          label: "Ingreso",
          className:
            "bg-secondary-soft text-secondary border border-secondary/30",
          icon: ArrowDownLeft,
        }
    : STATUS_STYLES[status];
  const StatusIcon = st.icon;

  return (
    <div
      className={cn(
        "hover:bg-card-hover/60 flex flex-col gap-2.5 border-l-3 px-4 py-2.5 transition-colors sm:px-5 lg:grid lg:items-center",
        BILL_LIST_GRID_COLS,
        isIncome
          ? "border-l-success bg-success-soft/10"
          : status === "overdue"
            ? "border-l-warning"
            : status === "due-soon"
              ? "border-l-warning"
              : isPaid
                ? "border-l-danger bg-danger-soft/10"
                : "border-l-transparent",
      )}
    >
      {/* Nombre de Servicio / Ingreso + Proveedor */}
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border",
            isIncome
              ? "border-success/30 bg-success-soft"
              : "bg-surface border-border",
          )}
        >
          <VisualThumb
            value={
              bill.visualIcon ||
              (isIncome ? "💰" : inferVisualIcon(bill.name, "bill"))
            }
            alt={bill.name}
            sizeClass="h-9 w-9"
            textClass="text-lg"
            roundedClass="rounded-xl"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-foreground truncate text-sm leading-snug font-extrabold">
            {bill.name}
          </p>
          {(bill.provider || bill.notes) && (
            <p className="text-muted-foreground truncate text-xs leading-snug font-medium">
              {bill.provider}
              {bill.provider && bill.notes ? ` · ${bill.notes}` : bill.notes}
            </p>
          )}
        </div>
      </div>

      {/* Monto (verde con + para ingresos) */}
      <div
        className={cn(
          "text-sm font-extrabold whitespace-nowrap tabular-nums sm:text-base lg:pr-5 lg:text-right",
          isIncome ? "text-success" : "text-foreground",
        )}
      >
        {isIncome ? "+" : ""}
        {formatCurrency(bill.amount, bill.currency)}
      </div>

      {/* Fecha / Vencimiento + Frecuencia */}
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
        <span className="text-foreground font-bold whitespace-nowrap tabular-nums">
          {formatShortDate(dueDate)}
        </span>
        <span className="text-muted-foreground inline-flex items-center gap-1 text-[11px] whitespace-nowrap">
          <Repeat className="h-3 w-3 shrink-0" />
          {FREQ_LABELS[bill.frequency]}
        </span>
      </div>

      {/* Estado */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap",
            st.className,
          )}
        >
          <StatusIcon className="h-3.5 w-3.5 shrink-0" />
          {st.label}
        </span>
        {!isIncome && bill.autoPay && (
          <span className="bg-secondary-soft text-secondary inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
            <Zap className="h-3 w-3 shrink-0" />
            Auto
          </span>
        )}
      </div>

      {/* Link de pago */}
      <div className="flex items-center">
        {!isIncome && normalizePaymentUrl(bill.paymentUrl) ? (
          <a
            href={normalizePaymentUrl(bill.paymentUrl)!}
            target="_blank"
            rel="noopener noreferrer"
            title={bill.paymentUrl}
            className="border-cat-1/30 bg-cat-1-soft text-cat-1 hover:bg-cat-1 hover:text-primary-foreground inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap transition-colors"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            Link de Pago
          </a>
        ) : (
          <span className="text-muted-foreground/50 text-xs">—</span>
        )}
      </div>

      {/* Acciones */}
      <div className="flex items-center justify-end gap-1">
        <Button
          variant={isPaid ? "secondary" : "primary"}
          size="sm"
          onClick={onTogglePaid}
          className={cn(
            "min-h-8 px-3 text-xs",
            isPaid &&
              "bg-muted text-muted-foreground border-border/70 hover:bg-muted opacity-60 shadow-none hover:opacity-85",
          )}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {isIncome
            ? isPaid
              ? "Recibido"
              : "Recibir"
            : isPaid
              ? "Pagado"
              : "Pagar"}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          aria-label={`Editar ${bill.name}`}
          className="h-8 w-8"
        >
          <Edit3 className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDelete}
          aria-label={`Eliminar ${bill.name}`}
          className="hover:text-danger h-8 w-8"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export type StatementColumnKey =
  | "kind"
  | "description"
  | "dueDate"
  | "frequency"
  | "amount"
  | "status"
  | "quickPay";

export const DEFAULT_STATEMENT_COLUMNS: StatementColumnKey[] = [
  "kind",
  "description",
  "dueDate",
  "frequency",
  "amount",
  "status",
  "quickPay",
];

interface BillStatementRowProps extends BillCardProps {
  columns?: StatementColumnKey[];
}

/** Fila unificada tipo Estado Financiero con soporte de orden dinámico de columnas */
export function BillStatementRow({
  bill,
  dueDate,
  status,
  columns = DEFAULT_STATEMENT_COLUMNS,
  onTogglePaid,
  onEdit,
  onDelete,
}: BillStatementRowProps) {
  const isIncome = bill.kind === "income";
  const isPaid = status === "paid";
  const payUrl = !isIncome ? normalizePaymentUrl(bill.paymentUrl) : null;

  const freqLabel =
    isIncome && bill.frequency === "once"
      ? "Ingreso único"
      : FREQ_LABELS[bill.frequency];

  const statusBadge = isIncome
    ? { label: "Recibido", className: "bg-success-soft text-success" }
    : isPaid
      ? { label: "Pagado", className: "bg-success-soft text-success" }
      : status === "overdue"
        ? { label: "Vencido", className: "bg-danger-soft text-danger" }
        : { label: "Pendiente", className: "bg-warning-soft text-warning" };

  const renderCell = (colKey: StatementColumnKey) => {
    switch (colKey) {
      case "kind":
        return (
          <td key="kind" className="px-3 py-2.5 whitespace-nowrap sm:px-4">
            {isIncome ? (
              <div className="inline-flex items-center gap-1.5">
                <span className="bg-success-soft text-success hidden h-6 w-6 shrink-0 items-center justify-center rounded-full sm:inline-flex">
                  <ArrowDownLeft className="h-3.5 w-3.5" />
                </span>
                <span className="bg-success-soft/65 text-success rounded-full px-2.5 py-0.5 text-xs font-bold">
                  Ingreso
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5">
                <span className="bg-primary-soft text-primary hidden h-6 w-6 shrink-0 items-center justify-center rounded-full sm:inline-flex">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
                <span className="bg-primary-soft/65 text-primary rounded-full px-2.5 py-0.5 text-xs font-bold">
                  Egreso
                </span>
              </div>
            )}
          </td>
        );

      case "description":
        return (
          <td key="description" className="px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border",
                  isIncome
                    ? "border-success/30 bg-success-soft"
                    : isPaid
                      ? "border-border/70 bg-muted"
                      : "border-border bg-surface",
                )}
              >
                <VisualThumb
                  value={
                    bill.visualIcon ||
                    (isIncome ? "💰" : inferVisualIcon(bill.name, "bill"))
                  }
                  alt={bill.name}
                  sizeClass="h-8 w-8"
                  textClass="text-base"
                  roundedClass="rounded-xl"
                />
              </span>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p
                    className={cn(
                      "truncate text-sm font-extrabold",
                      isPaid && !isIncome
                        ? "text-muted-foreground"
                        : "text-foreground",
                    )}
                  >
                    {bill.name}
                  </p>
                  {!isIncome && bill.autoPay && (
                    <span className="bg-secondary-soft text-secondary inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold">
                      <Zap className="h-2.5 w-2.5" />
                      Auto
                    </span>
                  )}
                  {payUrl && (
                    <a
                      href={payUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={bill.paymentUrl}
                      className="text-cat-1 inline-flex items-center gap-0.5 text-[11px] font-bold hover:underline"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  )}
                </div>
                {bill.provider && (
                  <p className="text-muted-foreground truncate text-[11px] font-medium">
                    {bill.provider}
                  </p>
                )}
              </div>
            </div>
          </td>
        );

      case "dueDate":
        return (
          <td
            key="dueDate"
            className="px-3 py-2.5 text-center text-xs whitespace-nowrap tabular-nums sm:text-sm"
          >
            <span
              className={cn(
                !isIncome && !isPaid && status === "overdue"
                  ? "text-danger font-extrabold"
                  : !isIncome && !isPaid && status === "due-soon"
                    ? "text-warning font-bold"
                    : "text-muted-foreground font-semibold",
              )}
            >
              {formatShortDate(dueDate)}
            </span>
          </td>
        );

      case "frequency":
        return (
          <td
            key="frequency"
            className="text-muted-foreground px-3 py-2.5 text-center text-xs font-medium whitespace-nowrap sm:text-sm"
          >
            {freqLabel}
          </td>
        );

      case "amount":
        return (
          <td
            key="amount"
            className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums"
          >
            <span
              className={cn(
                "text-sm font-extrabold",
                isIncome
                  ? "text-success"
                  : isPaid
                    ? "text-muted-foreground"
                    : "text-foreground",
              )}
            >
              {isIncome ? "+" : ""}
              {formatCurrency(bill.amount, bill.currency)}
            </span>
          </td>
        );

      case "status":
        return (
          <td key="status" className="px-3 py-2.5 text-center whitespace-nowrap">
            <span
              className={cn(
                "inline-flex items-center rounded-full px-3 py-0.5 text-xs font-bold",
                statusBadge.className,
              )}
            >
              {statusBadge.label}
            </span>
          </td>
        );

      case "quickPay":
        return (
          <td key="quickPay" className="px-2 py-2.5 text-center whitespace-nowrap">
            {!isIncome &&
              (isPaid ? (
                <button
                  type="button"
                  onClick={onTogglePaid}
                  title="Desmarcar pago"
                  className="border-border bg-muted text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                >
                  <CheckCircle2 className="text-success h-3.5 w-3.5" />
                  <span>Pagado</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onTogglePaid}
                  className="bg-primary hover:bg-primary-hover text-primary-foreground inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold shadow-2xs transition-all active:scale-[0.98]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Pagar</span>
                </button>
              ))}
          </td>
        );
    }
  };

  return (
    <tr
      className={cn(
        "hover:bg-card-hover/65 transition-colors",
        !isIncome && isPaid && "bg-muted/25",
      )}
    >
      {columns.map((colKey) => renderCell(colKey))}

      {/* Acciones fijas al extremo derecho */}
      <td className="px-4 py-2.5 text-right whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={onEdit}
            aria-label={`Editar ${bill.name}`}
            className="h-7 w-7 sm:h-8 sm:w-8"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            aria-label={`Eliminar ${bill.name}`}
            className="hover:text-danger h-7 w-7 sm:h-8 sm:w-8"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

/**
 * Vista móvil estilo app bancaria (cero scroll horizontal):
 * Izquierda: ícono + nombre + tipo · fecha · estado
 * Derecha: monto + botón rápido Pagar/Pagado + menú ⋮ (Editar, Link, Eliminar)
 */
export function BillMobileBankRow({
  bill,
  dueDate,
  status,
  onTogglePaid,
  onEdit,
  onDelete,
}: BillCardProps) {
  const isIncome = bill.kind === "income";
  const isPaid = status === "paid";
  const payUrl = !isIncome ? normalizePaymentUrl(bill.paymentUrl) : null;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const statusMeta = isIncome
    ? { label: "Recibido", className: "bg-success-soft text-success" }
    : isPaid
      ? { label: "Pagado", className: "bg-success-soft text-success" }
      : status === "overdue"
        ? { label: "Vencido", className: "bg-danger-soft text-danger" }
        : { label: "Pendiente", className: "bg-warning-soft text-warning" };

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2.5 px-3.5 py-3 transition-colors",
        !isIncome && isPaid && "bg-muted/25",
      )}
    >
      {/* Izquierda: Ícono + Nombre + Meta */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border",
            isIncome
              ? "border-success/30 bg-success-soft"
              : isPaid
                ? "border-border/70 bg-muted"
                : "border-border bg-surface",
          )}
        >
          <VisualThumb
            value={
              bill.visualIcon ||
              (isIncome ? "💰" : inferVisualIcon(bill.name, "bill"))
            }
            alt={bill.name}
            sizeClass="h-10 w-10"
            textClass="text-lg"
            roundedClass="rounded-xl"
          />
        </span>

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "truncate text-sm leading-snug font-extrabold",
              isPaid && !isIncome
                ? "text-muted-foreground line-through decoration-1"
                : "text-foreground",
            )}
          >
            {bill.name}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span className={isIncome ? "text-success" : "text-primary"}>
              {isIncome ? "Ingreso" : "Egreso"}
            </span>
            <span className="text-muted-foreground/50">·</span>
            <span
              className={cn(
                "tabular-nums",
                !isIncome && !isPaid && status === "overdue"
                  ? "text-danger font-bold"
                  : "text-muted-foreground",
              )}
            >
              {formatShortDate(dueDate)}
            </span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.2 text-[10px] font-bold",
                statusMeta.className,
              )}
            >
              {statusMeta.label}
            </span>
          </div>
        </div>
      </div>

      {/* Derecha: Monto + Acción rápida + Menú ⋮ */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="flex flex-col items-end gap-1">
          <span
            className={cn(
              "text-sm leading-tight font-extrabold whitespace-nowrap tabular-nums",
              isIncome
                ? "text-success"
                : isPaid
                  ? "text-muted-foreground"
                  : "text-foreground",
            )}
          >
            {isIncome ? "+" : ""}
            {formatCurrency(bill.amount, bill.currency)}
          </span>

          {!isIncome && (
            <button
              type="button"
              onClick={onTogglePaid}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-all active:scale-95",
                isPaid
                  ? "bg-success-soft text-success hover:opacity-85"
                  : "bg-primary text-primary-foreground shadow-2xs hover:brightness-105",
              )}
            >
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span>{isPaid ? "Pagado" : "Pagar"}</span>
            </button>
          )}
        </div>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`Más opciones para ${bill.name}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="text-muted-foreground hover:bg-muted hover:text-foreground flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="border-border bg-card absolute right-0 z-30 mt-1 min-w-40 rounded-2xl border p-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit();
                }}
                className="text-foreground hover:bg-card-hover flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors"
              >
                <Edit3 className="text-muted-foreground h-3.5 w-3.5" />
                Editar
              </button>

              {payUrl && (
                <a
                  href={payUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="text-foreground hover:bg-card-hover flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="text-primary h-3.5 w-3.5" />
                  Abrir link
                </a>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
                className="text-danger hover:bg-danger-soft/60 flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
