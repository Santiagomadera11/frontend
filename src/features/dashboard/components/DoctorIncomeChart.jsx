import React, { useMemo, useState } from "react";
import { Stethoscope } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getDoctorIncome, getDoctors } from "../utils/doctorIncome";

const fmt = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v || 0);
const fmtCompact = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", notation: "compact", maximumFractionDigits: 1 }).format(v || 0);
const consultas = (n) => `${n} ${n === 1 ? "consulta" : "consultas"}`;

const IncomeTooltip = ({ active, payload }) => {
  const bar = payload?.[0]?.payload;
  if (!active || !bar) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-md px-3 py-2 text-xs">
      <p className="font-semibold text-gray-800 first-letter:uppercase">{bar.title}</p>
      <p className="text-gray-600 mt-1 tabular-nums">Ingresos: <strong className="text-gray-900">{fmt(bar.total)}</strong></p>
      <p className="text-gray-600">{consultas(bar.count)}</p>
    </div>
  );
};

export const DoctorIncomeChart = ({ citas, today }) => {
  const [doctorId, setDoctorId] = useState("");
  const [periodId, setPeriodId] = useState("semana");

  const doctors = useMemo(() => getDoctors(citas), [citas]);
  const periods = useMemo(
    () => getDoctorIncome(doctorId ? citas.filter((c) => String(c.medicoId) === doctorId) : citas, today),
    [citas, doctorId, today]
  );
  const period = periods.find((p) => p.id === periodId);

  return (
    <div className="bg-white p-5 rounded-xl border border-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-md bg-primary-50 text-primary-600"><Stethoscope size={14} /></div>
          <div>
            <h3 className="font-medium text-gray-800 text-sm">Ingresos por consultas</h3>
            <p className="text-[11px] text-gray-400">Solo consultas pagadas</p>
          </div>
        </div>
        {doctors.length > 0 && (
          <select
            aria-label="Médico"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            className="max-w-[180px] text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-primary-500"
          >
            <option value="">Todos los médicos</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
        {periods.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === periodId}
            onClick={() => setPeriodId(p.id)}
            className={`min-w-0 text-left px-3 py-2 rounded-lg border transition-colors ${
              p.id === periodId ? "border-primary-500 bg-primary-50" : "border-gray-100 bg-white hover:bg-gray-50"
            }`}
          >
            <span className="block text-[11px] text-gray-500">{p.label}</span>
            <span className="block text-sm 2xl:text-base font-semibold text-gray-900 truncate" title={fmt(p.total)}>{fmt(p.total)}</span>
            <span className="block text-[11px] text-gray-500">{consultas(p.count)}</span>
          </button>
        ))}
      </div>

      <div aria-hidden="true" className="relative">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={period.bars} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#64748b" }} interval="preserveStartEnd" minTickGap={4} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={fmtCompact} width={56} hide={period.total === 0} />
            <Tooltip content={<IncomeTooltip />} cursor={{ fill: "#f1f5f9" }} />
            <Bar dataKey="total" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
        {period.total === 0 && (
          <p className="absolute inset-0 flex items-center justify-center text-xs text-gray-400">No hay consultas pagadas en este periodo.</p>
        )}
      </div>

      {period.unpaidCount > 0 && (
        <p className="text-[11px] text-amber-700 mt-2">
          {period.unpaidCount === 1 ? "1 consulta completada" : `${period.unpaidCount} consultas completadas`} sin cobrar: {fmt(period.unpaidTotal)} (no incluido)
        </p>
      )}

      <table className="sr-only">
        <caption>Ingresos por consultas: {period.label}</caption>
        <thead><tr><th>Periodo</th><th>Ingresos</th><th>Consultas</th></tr></thead>
        <tbody>
          {period.bars.map((b) => (
            <tr key={b.key}><td>{b.title}</td><td>{fmt(b.total)}</td><td>{b.count}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
