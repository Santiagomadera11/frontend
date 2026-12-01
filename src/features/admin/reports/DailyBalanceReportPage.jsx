import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarCheck, Download, FileText, Receipt, RotateCcw, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { apiClient } from "../../../shared/utils/apiClient";
import { Pagination } from "../../../shared/ui/Pagination";
import { nowColombia, parseDate, toISODate, todayISO } from "/src/shared/utils/dateUtils";
import { exportExcelReport } from "/src/shared/reports/excelReport";
import { exportPdfReport } from "/src/shared/reports/pdfReport";
import { buildDailyBalanceReport, getBalanceTotals, getDailyBalance } from "./utils/dailyBalance";

const ITEMS_PER_PAGE = 10;

const fmt = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v || 0);

const daysAgo = (days) => {
  const d = nowColombia();
  d.setDate(d.getDate() - days);
  return toISODate(d);
};

const QUICK_RANGES = [
  { label: "Hoy", get: () => ({ start: todayISO(), end: todayISO() }) },
  { label: "Ayer", get: () => ({ start: daysAgo(1), end: daysAgo(1) }) },
  { label: "Últimos 7 días", get: () => ({ start: daysAgo(6), end: todayISO() }) },
  { label: "Este mes", get: () => ({ start: `${todayISO().slice(0, 7)}-01`, end: todayISO() }) },
  { label: "Todo", get: () => ({ start: "", end: "" }) },
];

const formatDay = (iso) =>
  parseDate(iso).toLocaleDateString("es-CO", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });

export const DailyBalanceReportPage = () => {
  const [data, setData] = useState({ ventas: [], gastos: [], devoluciones: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [range, setRange] = useState(() => QUICK_RANGES[3].get());
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setError("");
    try {
      const [ventas, gastos, devoluciones] = await Promise.all([
        apiClient.get("Venta"),
        apiClient.get("Gasto"),
        apiClient.get("Devolucion"),
      ]);
      setData({ ventas: ventas.data || [], gastos: gastos.data || [], devoluciones: devoluciones.data || [] });
    } catch {
      // Con un dato faltante el balance sería falso, así que no se muestra nada.
      setData({ ventas: [], gastos: [], devoluciones: [] });
      setLoadFailed(true);
      setError("No se pudieron cargar todos los datos, por eso no se muestra el balance.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const days = useMemo(
    () => getDailyBalance({ ...data, startDate: range.start, endDate: range.end }),
    [data, range]
  );
  const totals = useMemo(() => getBalanceTotals(days), [days]);

  const totalPages = Math.ceil(days.length / ITEMS_PER_PAGE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const pageDays = days.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const changeRange = (next) => { setRange(next); setPage(1); };

  const handleExport = async (type) => {
    setExporting(type);
    setError("");
    try {
      const report = buildDailyBalanceReport({ days, startDate: range.start, endDate: range.end });
      await (type === "pdf" ? exportPdfReport : exportExcelReport)(report);
    } catch (err) {
      console.error("Error exportando balance:", err);
      setError(`No se pudo generar el ${type === "pdf" ? "PDF" : "Excel"}`);
    } finally {
      setExporting(null);
    }
  };

  const cards = [
    { label: "Ventas", value: totals.ventas, hint: `${totals.cantidad} ${totals.cantidad === 1 ? "venta" : "ventas"}`, icon: TrendingUp, style: "bg-emerald-50 text-emerald-600", bar: "before:bg-emerald-500", text: "text-gray-900" },
    { label: "Devoluciones", value: totals.devoluciones, hint: "Se restan", icon: RotateCcw, style: "bg-amber-50 text-amber-600", bar: "before:bg-amber-500", text: "text-gray-900" },
    { label: "Gastos", value: totals.gastos, hint: "Se restan", icon: TrendingDown, style: "bg-red-50 text-red-600", bar: "before:bg-red-500", text: "text-gray-900" },
    { label: "Balance", value: totals.balance, hint: "Ventas − devoluciones − gastos", icon: Scale, style: "bg-blue-50 text-blue-600", bar: "before:bg-blue-500", text: totals.balance < 0 ? "text-red-600" : "text-emerald-600" },
    { label: "Citas (aparte)", value: totals.citas, hint: "No entra en el balance", icon: CalendarCheck, style: "bg-violet-50 text-violet-600", bar: "before:bg-violet-500", text: "text-gray-900" },
  ];

  const canExport = !exporting && !loading && days.length > 0;
  const dateClass = "px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400";

  return (
    <div className="min-h-full flex flex-col gap-4 font-sans text-gray-800 p-4 bg-[#f8fafc]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-50 text-emerald-600 p-2.5 rounded-xl"><Receipt size={20} /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Balance Diario</h1>
            <p className="text-xs text-gray-500 mt-0.5">Cuánto se vendió, cuánto se gastó y cómo nos fue cada día</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => handleExport("excel")} disabled={!canExport}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-sm font-medium shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            <Download size={15} /> {exporting === "excel" ? "Generando..." : "Exportar Excel"}
          </button>
          <button onClick={() => handleExport("pdf")} disabled={!canExport}
            className="flex items-center gap-1.5 bg-white border text-emerald-700 border-emerald-600 hover:bg-emerald-50 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            <FileText size={15} /> {exporting === "pdf" ? "Generando..." : "Exportar PDF"}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-3 py-2 rounded-lg">
          <AlertCircle size={14} /> {error}
          {loadFailed && <button onClick={loadData} className="ml-auto font-bold underline">Reintentar</button>}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
        <label className="text-xs font-semibold text-gray-600">
          <span className="block mb-1">Desde</span>
          <input type="date" value={range.start} onChange={(e) => changeRange({ ...range, start: e.target.value })} className={dateClass} />
        </label>
        <label className="text-xs font-semibold text-gray-600">
          <span className="block mb-1">Hasta</span>
          <input type="date" value={range.end} onChange={(e) => changeRange({ ...range, end: e.target.value })} className={dateClass} />
        </label>
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          {QUICK_RANGES.map(({ label, get }) => {
            const r = get();
            const active = r.start === range.start && r.end === range.end;
            return (
              <button key={label} type="button" aria-pressed={active} onClick={() => changeRange(r)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${active ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"}`}>
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {!loadFailed && <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {cards.map(({ label, value, hint, icon: Icon, style, bar, text }) => (
          <div key={label} className={`relative overflow-hidden bg-white p-4 rounded-xl border border-gray-100 shadow-sm before:absolute before:inset-x-0 before:top-0 before:h-1 ${bar}`}>
            <div className="flex items-center gap-2">
              <span className={`p-1.5 rounded-lg ${style}`}><Icon size={15} aria-hidden="true" /></span>
              <span className="text-xs text-gray-500">{label}</span>
            </div>
            <p className={`text-lg font-bold tabular-nums mt-2 truncate ${text}`} title={fmt(value)}>{fmt(value)}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">{hint}</p>
          </div>
        ))}
      </div>

      <div className="flex-shrink-0 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-emerald-600 text-white">
              <tr>
                {["Día", "N.º de ventas", "Ventas", "Devoluciones", "Gastos", "Balance", "Citas (aparte)"].map((h, i) => (
                  <th key={h} className={`py-3 px-3 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${i === 0 ? "" : i === 1 ? "text-center" : "text-right"}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-gray-400 text-sm">Cargando...</td></tr>
              ) : pageDays.length === 0 ? (
                <tr><td colSpan={7} className="py-8 text-center text-gray-400 text-sm">No hay movimientos en estas fechas</td></tr>
              ) : (
                pageDays.map((d) => (
                  <tr key={d.fecha} className="hover:bg-gray-50 transition-colors text-xs tabular-nums whitespace-nowrap">
                    <td className="py-3 px-3 font-semibold text-gray-700">{formatDay(d.fecha)}</td>
                    <td className="py-3 px-3 text-center text-gray-600">{d.cantidad}</td>
                    <td className="py-3 px-3 text-right font-semibold text-gray-800">{fmt(d.ventas)}</td>
                    <td className="py-3 px-3 text-right text-amber-600">{d.devoluciones ? `− ${fmt(d.devoluciones)}` : "-"}</td>
                    <td className="py-3 px-3 text-right text-red-600">{d.gastos ? `− ${fmt(d.gastos)}` : "-"}</td>
                    <td className={`py-3 px-3 text-right font-bold ${d.balance < 0 ? "text-red-600" : "text-emerald-600"}`}>{fmt(d.balance)}</td>
                    <td className="py-3 px-3 text-right text-violet-600">{d.citas ? fmt(d.citas) : "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage}
          totalItems={days.length} itemsPerPage={ITEMS_PER_PAGE} />
      </div>
      </>}
    </div>
  );
};

export default DailyBalanceReportPage;
