import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, Download, Edit, FileText, Filter, Plus, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { parseDate, todayISO } from "/src/shared/utils/dateUtils";
import { exportExcelReport } from "/src/shared/reports/excelReport";
import { exportPdfReport } from "/src/shared/reports/pdfReport";
import { ConfirmDialog } from "/src/shared/ui/ConfirmDialog";
import { Pagination } from "/src/shared/ui/Pagination";
import { StatusNotification } from "/src/shared/ui/StatusNotification";
import { OfficeExpenseModal } from "./OfficeExpenseModal";
import { buildOfficeCashReport, getOfficeCash } from "./officeCash";
import { getErrorMessage, officeExpenseService } from "./officeExpenseService";

const ITEMS_PER_PAGE = 10;
const VIEWS = [
  { id: "todos", label: "Todos los movimientos" },
  { id: "Ingreso", label: "Ingresos por citas" },
  { id: "Egreso", label: "Egresos" },
];

const fmt = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v || 0);
const startOfMonth = () => `${todayISO().slice(0, 7)}-01`;

const ACCENTS = {
  emerald: {
    button: "bg-emerald-600 hover:bg-emerald-700", outline: "text-emerald-700 border-emerald-600 hover:bg-emerald-50",
    soft: "bg-emerald-50 text-emerald-600", link: "text-emerald-600", tab: "bg-emerald-600 text-white",
  },
  blue: {
    button: "bg-blue-600 hover:bg-blue-700", outline: "text-blue-700 border-blue-600 hover:bg-blue-50",
    soft: "bg-blue-50 text-blue-600", link: "text-blue-600", tab: "bg-blue-600 text-white",
  },
};

const Card = ({ icon: Icon, label, value, hint, style, valueStyle = "text-gray-900" }) => (
  <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex items-center gap-2.5">
    <div className={`p-2 rounded-lg ${style}`}><Icon size={16} /></div>
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase text-gray-400 tracking-wide">{label}</p>
      <p className={`text-base font-bold ${valueStyle}`}>{value}</p>
      <p className="text-[10px] text-gray-400">{hint}</p>
    </div>
  </div>
);

export const OfficeCashPanel = ({ appointments, doctors, accentColor = "emerald" }) => {
  const accent = ACCENTS[accentColor];
  const [expenses, setExpenses] = useState([]);
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [range, setRange] = useState(() => ({ start: startOfMonth(), end: todayISO() }));
  const [view, setView] = useState("todos");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [exporting, setExporting] = useState(null);
  const [notification, setNotification] = useState(null);

  const loadExpenses = useCallback(async () => {
    try {
      setExpenses(await officeExpenseService.getAll());
      setStatus("ready");
    } catch (err) {
      setLoadError(getErrorMessage(err, "No se pudieron cargar los egresos del consultorio."));
      setStatus("error");
    }
  }, []);

  useEffect(() => { loadExpenses(); }, [loadExpenses]);

  const summary = useMemo(
    () => getOfficeCash({ citas: appointments, egresos: expenses, ...range }),
    [appointments, expenses, range]
  );
  const ready = status === "ready";
  const rows = view === "todos" ? summary.movements : summary.movements.filter((m) => m.tipo === view);
  const totalPages = Math.ceil(rows.length / ITEMS_PER_PAGE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const pageRows = rows.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const changeRange = (next) => { setRange((r) => ({ ...r, ...next })); setPage(1); };
  const changeView = (id) => { setView(id); setPage(1); };

  const handleSaved = (message) => {
    setModal(null);
    setNotification({ message, type: "success" });
    loadExpenses();
  };

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await officeExpenseService.cancel(toCancel.id, reason.trim());
      setNotification({ message: "Egreso anulado", type: "success" });
      setToCancel(null);
      loadExpenses();
    } catch (err) {
      setNotification({ message: getErrorMessage(err, "No se pudo anular el egreso"), type: "error" });
    } finally {
      setCancelling(false);
    }
  };

  const handleExport = async (type) => {
    setExporting(type);
    try {
      await (type === "pdf" ? exportPdfReport : exportExcelReport)(buildOfficeCashReport({ summary, ...range }));
    } catch (err) {
      console.error("Error exportando caja del consultorio:", err);
      setNotification({ message: `No se pudo generar el ${type === "pdf" ? "PDF" : "Excel"}`, type: "error" });
    } finally {
      setExporting(null);
    }
  };

  const { citas } = summary;
  const money = (value) => (ready ? fmt(value) : "—");
  const balanceStyle = (value) => (ready && value < 0 ? "text-red-600" : "text-gray-900");
  const exportDisabled = !!exporting || !ready || summary.movements.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className={`${accent.soft} p-2 rounded-lg`}><Filter size={16} /></div>
          <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-lg border">
            <input type="date" aria-label="Desde" value={range.start} onChange={(e) => changeRange({ start: e.target.value })} className="bg-transparent text-xs font-medium outline-none p-1" />
            <div className="h-4 w-px bg-gray-300"></div>
            <input type="date" aria-label="Hasta" value={range.end} onChange={(e) => changeRange({ end: e.target.value })} className="bg-transparent text-xs font-medium outline-none p-1" />
          </div>
          {[
            ["Hoy", { start: todayISO(), end: todayISO() }],
            ["Este mes", { start: startOfMonth(), end: todayISO() }],
            ["Todo", { start: "", end: "" }],
          ].map(([label, next]) => (
            <button key={label} onClick={() => changeRange(next)}
              className="text-[10px] font-semibold text-gray-500 hover:text-gray-700 px-2 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => handleExport("excel")} disabled={exportDisabled}
            className={`${accent.button} text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}>
            <Download size={14} /> {exporting === "excel" ? "Generando..." : "Exportar Excel"}
          </button>
          <button onClick={() => handleExport("pdf")} disabled={exportDisabled}
            className={`bg-white ${accent.outline} px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}>
            <FileText size={14} /> {exporting === "pdf" ? "Generando..." : "Exportar PDF"}
          </button>
          <button onClick={() => setModal({})} disabled={!ready}
            className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            <Plus size={14} /> Registrar egreso
          </button>
        </div>
      </div>

      {status === "error" && (
        <div role="alert" className="bg-red-50 border border-red-100 text-red-700 text-xs rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
          <span>{loadError} Por eso no se muestran el saldo ni los egresos.</span>
          <button onClick={() => { setStatus("loading"); loadExpenses(); }} className="font-bold underline">Reintentar</button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card icon={TrendingUp} label="Ingresos por citas" value={fmt(summary.ingresos)} style="bg-emerald-50 text-emerald-600"
          hint={`${citas.pagadas} ${citas.pagadas === 1 ? "cita pagada" : "citas pagadas"}`} />
        <Card icon={TrendingDown} label="Egresos" value={money(summary.egresos)} style="bg-red-50 text-red-600" hint="Dinero que salió del consultorio" />
        <Card icon={Wallet} label="Saldo del periodo" value={money(summary.saldo)} valueStyle={balanceStyle(summary.saldo)} style="bg-blue-50 text-blue-600" hint="Ingresos menos egresos" />
        <Card icon={Wallet} label="Saldo total" value={money(summary.saldoTotal)} valueStyle={balanceStyle(summary.saldoTotal)} style="bg-violet-50 text-violet-600" hint="Todo el historial del consultorio" />
      </div>

      <div className="bg-white px-3 py-2.5 rounded-xl border border-gray-100 shadow-sm flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-gray-500">
        <span>Citas del periodo: <strong className="text-gray-900">{citas.total}</strong></span>
        <span>Pagadas: <strong className="text-emerald-700">{citas.pagadas}</strong></span>
        <span>Atendidas sin cobrar: <strong className="text-amber-700">{citas.sinCobrar}</strong>{citas.sinCobrar > 0 && ` (${fmt(citas.sinCobrarValor)})`}</span>
        <span>Pendientes: <strong className="text-blue-700">{citas.pendientes}</strong></span>
        <span>Canceladas o no asistió: <strong className="text-red-700">{citas.canceladas}</strong></span>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-3 border-b border-gray-100 flex flex-wrap gap-2">
          {VIEWS.map((v) => (
            <button key={v.id} aria-pressed={view === v.id} onClick={() => changeView(v.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${view === v.id ? accent.tab : "text-gray-500 hover:bg-gray-100"}`}>
              {v.label}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-gray-50 text-gray-400">
              <tr className="text-[10px] font-bold uppercase">
                <th className="p-2.5">Fecha</th>
                <th className="p-2.5">Tipo</th>
                <th className="p-2.5">Paciente / Concepto</th>
                <th className="p-2.5">Servicio / Categoría</th>
                <th className="p-2.5">Médico</th>
                <th className="p-2.5 text-right">Valor</th>
                <th className="p-2.5 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pageRows.length === 0 ? (
                <tr><td colSpan="7" className="p-8 text-center text-gray-400 text-sm">
                  {status === "loading" ? "Cargando..." : "No hay movimientos en este periodo."}
                </td></tr>
              ) : pageRows.map((m) => (
                <tr key={m.key} className={`hover:bg-gray-50 transition-colors text-xs ${m.anulado ? "text-gray-400" : "text-gray-700"}`}>
                  <td className="p-2.5 whitespace-nowrap">{parseDate(m.fecha).toLocaleDateString("es-CO")}</td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                      m.anulado ? "bg-gray-100 text-gray-500" : m.tipo === "Ingreso" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                    }`}>{m.anulado ? "Anulado" : m.tipo}</span>
                  </td>
                  <td className="p-2.5 max-w-[260px]">
                    <p className={`font-semibold break-words ${m.anulado ? "line-through" : "text-gray-900"}`}>{m.concepto}</p>
                    {m.expense?.observaciones && <p className="text-[10px] text-gray-400 break-words">{m.expense.observaciones}</p>}
                    {m.expense && (
                      <p className="text-[10px] text-gray-400 break-words">
                        {m.anulado ? `Anuló ${m.expense.usuarioAnulacionNombre || "-"}: ${m.expense.motivoAnulacion}` : `Registró ${m.expense.usuarioNombre}`}
                      </p>
                    )}
                  </td>
                  <td className="p-2.5">{m.categoria}</td>
                  <td className="p-2.5">{m.detalle}</td>
                  <td className={`p-2.5 text-right font-bold whitespace-nowrap tabular-nums ${
                    m.anulado ? "line-through" : m.tipo === "Ingreso" ? "text-emerald-700" : "text-red-700"
                  }`}>{m.tipo === "Ingreso" ? `+ ${fmt(m.ingreso)}` : `− ${fmt(m.monto)}`}</td>
                  <td className="p-2.5">
                    {m.expense && !m.anulado && (
                      <div className="flex justify-center gap-1">
                        <button onClick={() => setModal({ expense: m.expense })} title="Editar egreso" aria-label="Editar egreso" className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded-lg"><Edit size={15} /></button>
                        <button onClick={() => { setReason(""); setToCancel(m.expense); }} title="Anular egreso" aria-label="Anular egreso" className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Ban size={15} /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage}
          totalItems={rows.length} itemsPerPage={ITEMS_PER_PAGE} accentColor={accentColor} />
      </div>

      {modal && <OfficeExpenseModal expense={modal.expense} doctors={doctors} onClose={() => setModal(null)} onSaved={handleSaved} />}

      <ConfirmDialog
        open={!!toCancel}
        title="Anular egreso"
        message={toCancel ? `¿Anular "${toCancel.concepto}" por ${fmt(toCancel.monto)}?` : ""}
        subMessage="El egreso queda en el historial, pero deja de restar del saldo."
        confirmText={cancelling ? "Anulando..." : "Anular egreso"}
        confirmDisabled={cancelling || !reason.trim()}
        danger
        onCancel={() => setToCancel(null)}
        onConfirm={handleCancel}
      >
        <label htmlFor="cancelReason" className="block text-xs font-semibold text-gray-700 mt-3 mb-1">Motivo</label>
        <input id="cancelReason" type="text" maxLength={250} value={reason} onChange={(e) => setReason(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:border-red-500" />
      </ConfirmDialog>

      {notification && <StatusNotification message={notification.message} type={notification.type} onClose={() => setNotification(null)} />}
    </div>
  );
};
