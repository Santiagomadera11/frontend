import React from "react";
import { PiggyBank } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { parseDate } from "/src/shared/utils/dateUtils";

const POSITIVE = "#059669";
const NEGATIVE = "#dc2626";

const fmt = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v || 0);
const fmtCompact = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", notation: "compact", maximumFractionDigits: 1 }).format(v || 0);
const formatDay = (iso) => parseDate(iso).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });

const ProfitTooltip = ({ active, payload }) => {
  const day = payload?.[0]?.payload;
  if (!active || !day || day.ganancia === null) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-md px-3 py-2 text-xs">
      <p className="font-semibold text-gray-800 first-letter:uppercase">{formatDay(day.fecha)}</p>
      <p className="text-gray-600 mt-1 tabular-nums">Ganancia: <strong className="text-gray-900">{fmt(day.ganancia)}</strong></p>
      <p className="text-gray-600 tabular-nums">Acumulado del mes: <strong className="text-gray-900">{fmt(day.acumulado)}</strong></p>
    </div>
  );
};

export const MonthProfitChart = ({ days }) => {
  const elapsed = days.filter((d) => d.ganancia !== null);
  const total = elapsed.at(-1)?.acumulado || 0;
  const best = elapsed.reduce((max, d) => (d.ganancia > (max?.ganancia || 0) ? d : max), null);
  const monthName = days.length ? parseDate(days[0].fecha).toLocaleDateString("es-CO", { month: "long", year: "numeric" }) : "";
  const hasNegative = elapsed.some((d) => d.ganancia < 0);

  return (
    <div className="bg-white p-5 rounded-xl border border-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-md bg-primary-50 text-primary-600"><PiggyBank size={14} /></div>
          <div>
            <h3 className="font-medium text-gray-800 text-sm">Ganancias de {monthName}</h3>
            <p className="text-[11px] text-gray-400">Por día: precio de venta sin IVA menos costo, descontando devoluciones</p>
          </div>
        </div>
        <div className="text-right">
          <p className={`text-2xl font-semibold ${total < 0 ? "text-red-600" : "text-gray-900"}`}>{fmt(total)}</p>
          <p className="text-[11px] text-gray-400">
            {best ? `Mejor día: ${parseDate(best.fecha).getDate()} (${fmt(best.ganancia)})` : "Sin ganancias registradas este mes"}
          </p>
        </div>
      </div>

      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={days} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="dia" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#64748b" }} interval="preserveStartEnd" minTickGap={6} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={fmtCompact} width={56} />
            <Tooltip content={<ProfitTooltip />} cursor={{ fill: "#f1f5f9" }} />
            {hasNegative && <ReferenceLine y={0} stroke="#94a3b8" />}
            <Bar dataKey="ganancia" radius={[4, 4, 0, 0]} maxBarSize={24}>
              {days.map((d) => <Cell key={d.fecha} fill={d.ganancia < 0 ? NEGATIVE : POSITIVE} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <table className="sr-only">
        <caption>Ganancias por día de {monthName}</caption>
        <thead><tr><th>Día</th><th>Ganancia</th><th>Acumulado</th></tr></thead>
        <tbody>
          {elapsed.map((d) => (
            <tr key={d.fecha}><td>{formatDay(d.fecha)}</td><td>{fmt(d.ganancia)}</td><td>{fmt(d.acumulado)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
