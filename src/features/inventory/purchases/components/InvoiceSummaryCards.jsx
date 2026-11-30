import React from "react";
import { AlertTriangle, CheckCircle2, Clock, FileText } from "lucide-react";
import { getInvoiceSummary } from "../utils/invoiceStatus";

const TONES = {
  blue: { bar: "before:bg-blue-500", icon: "bg-blue-50 text-blue-600", value: "text-gray-900", chip: "bg-blue-50 text-blue-700", active: "border-blue-400 ring-2 ring-blue-100" },
  red: { bar: "before:bg-red-500", icon: "bg-red-50 text-red-600", value: "text-red-600", chip: "bg-red-50 text-red-700", active: "border-red-400 ring-2 ring-red-100" },
  amber: { bar: "before:bg-amber-500", icon: "bg-amber-50 text-amber-600", value: "text-amber-600", chip: "bg-amber-50 text-amber-700", active: "border-amber-400 ring-2 ring-amber-100" },
  green: { bar: "before:bg-emerald-500", icon: "bg-emerald-50 text-emerald-600", value: "text-gray-900", chip: "bg-emerald-50 text-emerald-700", active: "border-emerald-400 ring-2 ring-emerald-100" },
};

const CARDS = [
  { key: "porPagar", label: "Facturas por pagar", icon: FileText, tone: "blue", empty: "Sin deudas" },
  { key: "vencidas", label: "Facturas vencidas", icon: AlertTriangle, tone: "red", empty: "Ninguna vencida" },
  { key: "porVencer", label: "Vencen en 7 días", icon: Clock, tone: "amber", empty: "Nada por vencer" },
];

const fmt = (v) => `$${Number(v || 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;

export const InvoiceSummaryCards = ({ compras, activeFilter = null, onSelect }) => {
  const summary = getInvoiceSummary(compras);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {CARDS.map(({ key, label, icon, tone, empty }) => {
        const { total, cantidad } = summary[key];
        const isEmpty = cantidad === 0;
        const isActive = activeFilter === key;
        const style = TONES[isEmpty ? "green" : tone];
        const Icon = isEmpty ? CheckCircle2 : icon;
        const base = `group relative overflow-hidden flex items-center gap-3 w-full bg-white rounded-xl border px-4 pt-4 pb-3 text-left before:absolute before:inset-x-0 before:top-0 before:h-1 ${style.bar}`;

        const content = (
          <>
            <span className={`flex-shrink-0 p-2.5 rounded-lg ${style.icon} ${onSelect ? "group-hover:scale-110 transition-transform duration-200" : ""}`}>
              <Icon size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-gray-500">{label}</span>
              <span className={`block text-xl lg:text-2xl font-bold leading-tight tabular-nums truncate ${style.value}`} title={fmt(total)}>{fmt(total)}</span>
              <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${style.chip}`}>
                {isEmpty ? empty : `${cantidad} ${cantidad === 1 ? "factura" : "facturas"}`}
              </span>
              {isActive && <span className="ml-2 text-[10px] text-gray-500 whitespace-nowrap">Quitar filtro</span>}
            </span>
          </>
        );

        return onSelect ? (
          <button key={key} type="button" aria-pressed={isActive}
            onClick={() => onSelect(isActive ? null : key)}
            className={`${base} hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 ${isActive ? style.active : "border-gray-200 shadow-sm"}`}>
            {content}
          </button>
        ) : (
          <div key={key} className={`${base} border-gray-200 shadow-sm`}>{content}</div>
        );
      })}
    </div>
  );
};
