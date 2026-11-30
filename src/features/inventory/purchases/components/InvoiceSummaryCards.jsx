import React from "react";
import { AlertTriangle, CheckCircle2, Clock, FileText, X } from "lucide-react";
import { getInvoiceSummary } from "../utils/invoiceStatus";

const TONES = {
  blue: { bar: "before:bg-blue-500", icon: "bg-blue-50 text-blue-600", value: "text-gray-900", chip: "bg-blue-50 text-blue-700", active: "border-blue-400 ring-2 ring-blue-100" },
  red: { bar: "before:bg-red-500", icon: "bg-red-50 text-red-600", value: "text-red-600", chip: "bg-red-50 text-red-700", active: "border-red-400 ring-2 ring-red-100" },
  amber: { bar: "before:bg-amber-500", icon: "bg-amber-50 text-amber-600", value: "text-amber-600", chip: "bg-amber-50 text-amber-700", active: "border-amber-400 ring-2 ring-amber-100" },
  green: { bar: "before:bg-emerald-500", icon: "bg-emerald-50 text-emerald-600", value: "text-gray-900", chip: "bg-emerald-50 text-emerald-700", active: "border-emerald-400 ring-2 ring-emerald-100" },
};

const CARDS = [
  { key: "porPagar", label: "Facturas por pagar", icon: FileText, tone: "blue" },
  { key: "vencidas", label: "Facturas vencidas", icon: AlertTriangle, tone: "red" },
  { key: "porVencer", label: "Vencen en 7 días", icon: Clock, tone: "amber" },
];

const fmt = (v) => `$${Number(v || 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;

export const InvoiceSummaryCards = ({ compras, activeFilter = null, onSelect }) => {
  const summary = getInvoiceSummary(compras);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {CARDS.map(({ key, label, icon, tone }) => {
        const { total, cantidad } = summary[key];
        const isEmpty = cantidad === 0;
        const isActive = activeFilter === key;
        const style = TONES[isEmpty ? "green" : tone];
        const Icon = isEmpty ? CheckCircle2 : icon;
        const countLabel = `${cantidad} ${cantidad === 1 ? "factura" : "facturas"}`;
        const base = `relative overflow-hidden flex items-center gap-3 w-full min-w-0 bg-white rounded-xl border pl-5 pr-4 py-3 text-left before:absolute before:inset-y-0 before:left-0 before:w-1.5 ${style.bar}`;

        const content = (
          <>
            <span className={`flex-shrink-0 p-2 rounded-lg ${style.icon}`}><Icon size={20} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-gray-500 truncate">{label}</span>
              <span className={`block text-xl font-bold leading-tight tabular-nums truncate ${style.value}`} title={fmt(total)}>{fmt(total)}</span>
            </span>
            <span className={`flex-shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${style.chip}`} title={countLabel}>
              <span aria-hidden="true">{cantidad}</span>
              <span className="sr-only">{countLabel}</span>
              {isActive && <X size={13} aria-label="Quitar filtro" />}
            </span>
          </>
        );

        return onSelect ? (
          <button key={key} type="button" aria-pressed={isActive}
            onClick={() => onSelect(isActive ? null : key)}
            className={`${base} hover:shadow-md transition-shadow duration-200 ${isActive ? style.active : "border-gray-200 shadow-sm"}`}>
            {content}
          </button>
        ) : (
          <div key={key} className={`${base} border-gray-200 shadow-sm`}>{content}</div>
        );
      })}
    </div>
  );
};
